import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import QuickActionMenu from '../../components/ui/QuickActionMenu';
import AlertTable from './components/AlertTable';
import AlertFilters from './components/AlertFilters';
import AlertStats from './components/AlertStats';
import BulkActionsBar from './components/BulkActionsBar';
import { alertService } from '../../services/alertService';
import Icon from '../../components/ui/Icon';

const AlertManagement = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [alerts, setAlerts] = useState([]);
  const [selectedAlerts, setSelectedAlerts] = useState([]);
  const [filters, setFilters] = useState({
    application: searchParams?.get('application') || 'all',
    status: 'all',
    priority: 'all',
    assignedTeam: 'all',
    search: '',
    dateFrom: '',
    dateTo: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [teams, setTeams] = useState([]);

  // Load alerts from Supabase
  const loadAlerts = async (appliedFilters = filters) => {
    try {
      setIsLoading(true);
      setError('');
      
      const [alertData, statsData] = await Promise.all([
        alertService?.getAll(appliedFilters),
        alertService?.getStats(appliedFilters)
      ]);
      
      setAlerts(alertData || []);
      setStats(statsData);
    } catch (err) {
      console.error('Failed to load alerts:', err);
      setError(err?.message || 'Failed to load alert data');
    } finally {
      setIsLoading(false);
    }
  };

  // Load teams for filter dropdown
  const loadTeams = async () => {
    try {
      const teamsData = await alertService?.getTeams();
      setTeams(teamsData);
    } catch (err) {
      console.error('Failed to load teams:', err);
    }
  };

  useEffect(() => {
    loadTeams();
    loadAlerts();
  }, []);

  const handleFilterChange = async (key, value) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    await loadAlerts(newFilters);
  };

  const handleSearch = async (searchTerm) => {
    const newFilters = { ...filters, search: searchTerm };
    setFilters(newFilters);
    await loadAlerts(newFilters);
  };

  const handleResetFilters = async () => {
    const resetFilters = {
      application: 'all',
      status: 'all',
      priority: 'all',
      assignedTeam: 'all',
      search: '',
      dateFrom: '',
      dateTo: ''
    };
    setFilters(resetFilters);
    await loadAlerts(resetFilters);
  };

  const handleAlertSelect = (alertId, isSelected) => {
    setSelectedAlerts(prev => 
      isSelected 
        ? [...prev, alertId]
        : prev?.filter(id => id !== alertId)
    );
  };

  const handleSelectAll = (isSelected) => {
    setSelectedAlerts(isSelected ? alerts?.map(alert => alert?.id) : []);
  };

  const handleBulkAction = async (action) => {
    if (selectedAlerts?.length === 0) return;
    
    try {
      setIsLoading(true);
      
      // Get current user for acknowledgment/resolution
      const { data: { user } } = await supabase?.auth?.getUser();
      if (!user) throw new Error('User not authenticated');
      
      switch (action) {
        case 'acknowledge':
          await alertService?.bulkAcknowledge(selectedAlerts, user?.id);
          break;
        case 'resolve':
          await alertService?.bulkResolve(selectedAlerts, user?.id);
          break;
        case 'delete':
          if (window.confirm(`Are you sure you want to delete ${selectedAlerts?.length} alerts? This action cannot be undone.`)) {
            await Promise.all(selectedAlerts?.map(id => alertService?.delete(id)));
          }
          break;
        default:
          console.log(`Bulk action: ${action} for alerts:`, selectedAlerts);
      }
      
      setSelectedAlerts([]);
      await loadAlerts();
    } catch (err) {
      console.error(`Failed to perform bulk action ${action}:`, err);
      setError(err?.message || `Failed to ${action} alerts`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAlertAction = async (alertId, action) => {
    try {
      setIsLoading(true);
      
      // Get current user for acknowledgment/resolution
      const { data: { user } } = await supabase?.auth?.getUser();
      
      switch (action) {
        case 'acknowledge':
          if (user) await alertService?.acknowledge(alertId, user?.id);
          break;
        case 'resolve':
          if (user) await alertService?.resolve(alertId, user?.id);
          break;
        case 'view':
          navigate(`/alert-details/${alertId}`);
          break;
        case 'delete':
          if (window.confirm('Are you sure you want to delete this alert? This action cannot be undone.')) {
            await alertService?.delete(alertId);
          }
          break;
        default:
          console.log(`Action ${action} for alert ${alertId}`);
      }
      
      await loadAlerts();
    } catch (err) {
      console.error(`Failed to perform action ${action} on alert ${alertId}:`, err);
      setError(err?.message || `Failed to ${action} alert`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    await Promise.all([loadTeams(), loadAlerts()]);
  };

  // Show error state
  if (error && !isLoading && alerts?.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="text-center">
              <div className="text-destructive mb-4">
                <h2 className="text-xl font-semibold">Failed to Load Alerts</h2>
                <p className="text-muted-foreground mt-2">{error}</p>
              </div>
              <button
                onClick={handleRefresh}
                className="bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90"
              >
                Try Again
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        {/* Desktop-optimized container with wider max-width */}
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <Breadcrumb className="mb-6" />
          
          {/* Enhanced desktop header section */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8 gap-4">
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">
                Alert Management
              </h1>
              <p className="text-muted-foreground mt-2 text-sm sm:text-base max-w-3xl">
                {filters?.application !== 'all' ? 
                  `Monitor and manage alerts for ${filters?.application}` :
                  'Comprehensive oversight and management of SLO-related alerts with detailed tracking and analysis'
                }
              </p>
            </div>
            <div className="flex-shrink-0">
              <QuickActionMenu />
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mb-6 p-4 bg-error/10 border border-error/20 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Icon name="AlertTriangle" size={16} className="text-error" />
                  <span className="text-error font-medium">Error:</span>
                  <span className="text-error">{error}</span>
                </div>
                <button 
                  onClick={() => setError('')}
                  className="text-error hover:text-error/80 p-1"
                >
                  <Icon name="X" size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Desktop-optimized stats section */}
          <AlertStats stats={stats} isLoading={isLoading} className="mb-8" />

          {/* Desktop layout with sidebar-style filters */}
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
            {/* Desktop filters sidebar */}
            <div className="xl:col-span-1">
              <div className="sticky top-24">
                <AlertFilters
                  filters={filters}
                  teams={teams}
                  onFilterChange={handleFilterChange}
                  onSearch={handleSearch}
                  onReset={handleResetFilters}
                  onRefresh={handleRefresh}
                  isLoading={isLoading}
                />
              </div>
            </div>

            {/* Main content area */}
            <div className="xl:col-span-3 space-y-6">
              {/* Bulk actions bar */}
              {selectedAlerts?.length > 0 && (
                <BulkActionsBar
                  selectedCount={selectedAlerts?.length}
                  onBulkAction={handleBulkAction}
                  isLoading={isLoading}
                />
              )}

              {/* Enhanced desktop table section */}
              <div className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-border bg-muted/25">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">
                        Alert Overview
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {alerts?.length || 0} alert{alerts?.length !== 1 ? 's' : ''} found
                        {selectedAlerts?.length > 0 && ` • ${selectedAlerts?.length} selected`}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={handleRefresh}
                        disabled={isLoading}
                        className="flex items-center space-x-2 px-3 py-2 text-sm border border-border rounded-md hover:bg-muted/50 disabled:opacity-50"
                      >
                        <Icon name="RefreshCw" size={14} className={isLoading ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                      </button>
                    </div>
                  </div>
                </div>

                <AlertTable
                  alerts={alerts}
                  selectedAlerts={selectedAlerts}
                  onAlertSelect={handleAlertSelect}
                  onSelectAll={handleSelectAll}
                  onAlertAction={handleAlertAction}
                  isLoading={isLoading}
                />
              </div>

              {/* Enhanced empty state */}
              {!isLoading && alerts?.length === 0 && !error && (
                <div className="text-center py-16 bg-card border border-border rounded-lg">
                  <div className="max-w-md mx-auto">
                    <div className="mb-6">
                      <Icon name="Bell" size={48} className="mx-auto text-muted-foreground/50" />
                    </div>
                    <h3 className="text-lg font-medium text-foreground mb-2">No Alerts Found</h3>
                    <p className="text-muted-foreground mb-6">
                      {filters?.search || filters?.application !== 'all' || filters?.status !== 'all' ? 'No alerts match your current filters. Try adjusting your search criteria or clearing filters.': 'No alerts have been triggered yet. Alerts will appear here when SLO thresholds are breached.'
                      }
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                      {(filters?.search || filters?.application !== 'all' || filters?.status !== 'all') && (
                        <button
                          onClick={handleResetFilters}
                          className="bg-secondary text-secondary-foreground px-6 py-2 rounded-md hover:bg-secondary/90"
                        >
                          Clear Filters
                        </button>
                      )}
                      <button
                        onClick={() => navigate('/slo-management')}
                        className="bg-primary text-primary-foreground px-6 py-2 rounded-md hover:bg-primary/90"
                      >
                        Manage SLOs
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AlertManagement;