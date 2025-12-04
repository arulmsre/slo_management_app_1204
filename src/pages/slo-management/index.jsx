import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import QuickActionMenu from '../../components/ui/QuickActionMenu';
import Button from '../../components/ui/Button';
import { sloService } from '../../services/sloService';
import Icon from '../../components/ui/Icon';
import Select from '../../components/ui/Select';

import SLOTable from './components/SLOTable';
import FilterToolbar from './components/FilterToolbar';
import BulkActionsBar from './components/BulkActionsBar';
import ViewControls from './components/ViewControls';
import SLOStats from './components/SLOStats';

const SLOManagement = () => {
  const navigate = useNavigate();
  
  // Replace mock data with Supabase integration
  const [slos, setSlos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedApplication, setSelectedApplication] = useState('');

  // State management
  const [selectedSLOs, setSelectedSLOs] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    service: '',
    status: '',
    sloType: '',
    author: '',
    targetMin: '',
    targetMax: '',
    criticalOnly: false
  });
  const [sortConfig, setSortConfig] = useState({
    key: 'lastModified',
    direction: 'desc'
  });
  const [density, setDensity] = useState('default');
  const [viewMode, setViewMode] = useState('table');

  // Enhanced load SLOs from Supabase with actual percentage calculation
  useEffect(() => {
    loadSLOs();
    
    // Set up periodic updates for SLO status (every 5 minutes)
    const interval = setInterval(() => {
      updateAllSLOStatus();
    }, 5 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, []);

  const loadSLOs = async () => {
    try {
      setLoading(true);
      const data = await sloService?.getAll();
      setSlos(data || []);
    } catch (err) {
      setError(err?.message || 'Failed to load SLOs');
      console.error('Error loading SLOs:', err);
    } finally {
      setLoading(false);
    }
  };

  // ENHANCED: Extract only unique application names (no IDs, no descriptions - just names)
  const applicationOptions = useMemo(() => {
    // Filter out null/undefined application names and get unique values
    const uniqueApps = [...new Set(
      slos
        ?.map(slo => slo?.application)
        ?.filter(app => app && typeof app === 'string' && app.trim() !== '')
    )]?.sort(); // Sort alphabetically for better UX
    
    return [
      { value: '', label: 'All Applications' },
      ...uniqueApps?.map(appName => ({ 
        value: appName,  // Store application name as value
        label: appName   // Display application name as label (no extra data)
      }))
    ];
  }, [slos]);

  // NEW: Update all SLO status calculations
  const updateAllSLOStatus = async () => {
    try {
      await sloService?.updateAllSLOStatus();
      // Reload SLOs to get updated percentages
      const data = await sloService?.getAll();
      setSlos(data || []);
    } catch (err) {
      console.error('Error updating SLO status:', err);
      // Don't show error to user for background updates
    }
  };

  // Enhanced filtered and sorted SLOs with strict application name matching
  const filteredAndSortedSLOs = useMemo(() => {
    let filtered = slos?.filter(slo => {
      // ENHANCED: Strict application name matching (case-sensitive exact match)
      const matchesApplication = !selectedApplication || slo?.application === selectedApplication;
      
      const matchesSearch = !filters?.search || 
        slo?.name?.toLowerCase()?.includes(filters?.search?.toLowerCase()) ||
        slo?.description?.toLowerCase()?.includes(filters?.search?.toLowerCase()) ||
        slo?.application?.toLowerCase()?.includes(filters?.search?.toLowerCase());
      
      const matchesService = !filters?.service || slo?.application === filters?.service;
      const matchesStatus = !filters?.status || slo?.status?.toLowerCase() === filters?.status?.toLowerCase();
      const matchesSLOType = !filters?.sloType || slo?.sloType === filters?.sloType;
      const matchesAuthor = !filters?.author || slo?.author?.toLowerCase()?.replace(' ', '.') === filters?.author;
      
      const matchesTargetRange = (!filters?.targetMin || slo?.targetPercentage >= parseFloat(filters?.targetMin)) &&
                                (!filters?.targetMax || slo?.targetPercentage <= parseFloat(filters?.targetMax));
      
      const matchesCritical = !filters?.criticalOnly || slo?.criticalSlo;

      return matchesApplication && matchesSearch && matchesService && matchesStatus && matchesSLOType && 
             matchesAuthor && matchesTargetRange && matchesCritical;
    });

    // Enhanced sort with actual percentage support
    if (sortConfig?.key) {
      filtered?.sort((a, b) => {
        let aValue = a?.[sortConfig?.key];
        let bValue = b?.[sortConfig?.key];

        // Handle different sort keys
        if (sortConfig?.key === 'updatedAt' || sortConfig?.key === 'lastModified') {
          aValue = new Date(aValue || a?.updatedAt);
          bValue = new Date(bValue || b?.updatedAt);
        } else if (sortConfig?.key === 'actualPercentage') {
          aValue = a?.actualPercentage || 0;
          bValue = b?.actualPercentage || 0;
        } else if (sortConfig?.key === 'healthStatus') {
          // Sort by health status priority: critical, warning, healthy
          const statusPriority = { 'critical': 0, 'warning': 1, 'healthy': 2, 'unknown': 3 };
          aValue = statusPriority?.[a?.healthStatus] || 3;
          bValue = statusPriority?.[b?.healthStatus] || 3;
        } else if (sortConfig?.key === 'application') {
          aValue = (a?.application || '')?.toLowerCase();
          bValue = (b?.application || '')?.toLowerCase();
        }

        if (aValue < bValue) {
          return sortConfig?.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig?.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
          console.log('Loaded SLOs:', filtered);

    return filtered;
  }, [slos, selectedApplication, filters, sortConfig]);

  // Event handlers
  const handleSelectSLO = (sloId) => {
    setSelectedSLOs(prev => 
      prev?.includes(sloId) 
        ? prev?.filter(id => id !== sloId)
        : [...prev, sloId]
    );
  };

  const handleSelectAll = () => {
    setSelectedSLOs(
      selectedSLOs?.length === filteredAndSortedSLOs?.length 
        ? [] 
        : filteredAndSortedSLOs?.map(slo => slo?.id)
    );
  };

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev?.key === key && prev?.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleClearFilters = () => {
    setFilters({
      search: '',
      service: '',
      status: '',
      sloType: '',
      author: '',
      targetMin: '',
      targetMax: '',
      criticalOnly: false
    });
  };

  const handleBulkAction = async (action) => {
    try {
      setLoading(true);
      if (action === 'delete') {
        // Delete multiple SLOs
        await Promise.all(selectedSLOs?.map(id => sloService?.delete(id)));
        await loadSLOs(); // Reload the list
        setSelectedSLOs([]);
      } else if (action === 'archive') {
        // Update multiple SLOs to archived status
        await Promise.all(selectedSLOs?.map(id => 
          sloService?.update(id, { status: 'archived' })
        ));
        await loadSLOs(); // Reload the list
        setSelectedSLOs([]);
      }
    } catch (err) {
      setError(err?.message || `Failed to ${action} SLOs`);
      console.error(`Error during bulk ${action}:`, err);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (sloId) => {
    navigate(`/edit-slo/${sloId}`);
  };

  // Fixed delete handler to actually delete from Supabase
  const handleDelete = async (sloId) => {
    if (!window.confirm('Are you sure you want to delete this SLO? This action cannot be undone.')) {
      return;
    }
    
    try {
      setLoading(true);
      await sloService?.delete(sloId);
      await loadSLOs(); // Reload the list after deletion
    } catch (err) {
      setError(err?.message || 'Failed to delete SLO');
      console.error('Error deleting SLO:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDuplicate = async (sloId) => {
    try {
      setLoading(true);
      const originalSLO = await sloService?.getById(sloId);
      if (originalSLO) {
        // Create a copy with modified name
        const duplicatedSLO = {
          ...originalSLO,
          name: `${originalSLO?.name} (Copy)`,
          status: 'draft' // Set as draft for the copy
        };
        delete duplicatedSLO?.id; // Remove ID so a new one is generated
        delete duplicatedSLO?.createdAt; // Remove created timestamp
        delete duplicatedSLO?.updatedAt; // Remove updated timestamp
        
        await sloService?.create(duplicatedSLO);
        await loadSLOs(); // Reload the list
      }
    } catch (err) {
      setError(err?.message || 'Failed to duplicate SLO');
      console.error('Error duplicating SLO:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleView = (sloId) => {
    navigate(`/slo-details/${sloId}`);
  };

  // Enhanced refresh handler to update SLO calculations
  const handleRefresh = async () => {
    try {
      setLoading(true);
      await updateAllSLOStatus();
      await loadSLOs();
    } catch (err) {
      setError(err?.message || 'Failed to refresh SLO data');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !slos?.length) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading SLOs...</p>
              </div>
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
        {/* Enhanced desktop-optimized container with better max width and responsive padding */}
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-6 lg:py-8">
          {/* Breadcrumb */}
          <Breadcrumb />

          {/* Error Display */}
          {error && (
            <div className="mb-6 p-4 bg-error/10 border border-error/20 rounded-lg">
              <div className="flex items-center space-x-2">
                <span className="text-error font-medium">Error:</span>
                <span className="text-error">{error}</span>
                <button 
                  onClick={() => setError('')}
                  className="ml-auto text-error hover:text-error/80"
                >
                  ×
                </button>
              </div>
            </div>
          )}

          {/* Enhanced Desktop-Optimized Page Header */}
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between mb-8 space-y-6 xl:space-y-0">
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl sm:text-3xl xl:text-4xl font-bold text-foreground mb-2">
                SLO Management
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground max-w-2xl">
                Manage and monitor your Service Level Objectives with real-time performance tracking and comprehensive analytics
              </p>
            </div>

            {/* Enhanced Desktop Action Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-3 sm:space-y-0 sm:space-x-3 xl:space-x-4 xl:min-w-fit">
              <Button
                variant="outline"
                iconName="RefreshCw"
                iconPosition="left"
                onClick={handleRefresh}
                disabled={loading}
                className={`${loading ? 'animate-spin' : ''} xl:px-6`}
                title="Refresh SLO Status"
              >
                <span className="hidden sm:inline">Refresh</span>
              </Button>
              
              <ViewControls
                density={density}
                onDensityChange={setDensity}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
              />
              
              <Link to="/create-slo">
                <Button 
                  variant="default" 
                  iconName="Plus" 
                  iconPosition="left"
                  className="w-full sm:w-auto xl:px-8"
                  disabled={loading}
                >
                  <span className="hidden sm:inline">Create</span>
                  <span className="sm:hidden">New</span>
                  <span className="ml-1">SLO</span>
                </Button>
              </Link>
            </div>
          </div>

          {/* ENHANCED: Application Name Filter - Displays Only Application Names */}
          <div className="mb-6">
            <div className="bg-card border border-border rounded-lg p-4 lg:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0 sm:space-x-4">
                <label className="text-sm font-semibold text-foreground flex items-center space-x-2">
                  <Icon name="Filter" size={18} />
                  <span>Application Name:</span>
                </label>
                <Select
                  placeholder="All Applications"
                  options={applicationOptions}
                  value={selectedApplication}
                  onChange={(value) => setSelectedApplication(value)}
                  className="w-full sm:w-64 lg:w-80"
                  aria-label="Filter by Application Name"
                />
              </div>
              {selectedApplication && (
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    Showing SLOs for: <span className="font-semibold text-foreground">{selectedApplication}</span>
                  </span>
                  <button
                    onClick={() => setSelectedApplication('')}
                    className="text-xs text-primary hover:text-primary/80 font-medium flex items-center space-x-1"
                  >
                    <Icon name="X" size={12} />
                    <span>Clear Filter</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Enhanced Stats Overview with better desktop spacing */}
          <SLOStats selectedApplication={selectedApplication} className="mb-8" />

          {/* Enhanced Filter Section for Desktop */}
          <div className="space-y-6">
            <FilterToolbar
              filters={filters}
              onFiltersChange={setFilters}
              resultCount={filteredAndSortedSLOs?.length}
              onClearFilters={handleClearFilters}
              className="mb-6"
            />

            {/* Enhanced Bulk Actions with Desktop Optimization */}
            <BulkActionsBar
              selectedCount={selectedSLOs?.length}
              totalCount={filteredAndSortedSLOs?.length}
              onClearSelection={() => setSelectedSLOs([])}
              onBulkAction={handleBulkAction}
            />

            {/* Enhanced SLO Table with Desktop Optimization */}
            <div className="bg-card border border-border rounded-lg shadow-sm overflow-hidden">
              <SLOTable
                slos={filteredAndSortedSLOs}
                selectedSLOs={selectedSLOs}
                onSelectSLO={handleSelectSLO}
                onSelectAll={handleSelectAll}
                onSort={handleSort}
                sortConfig={sortConfig}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onDuplicate={handleDuplicate}
                onView={handleView}
                density={density}
                loading={loading}
              />
            </div>
          </div>
        </div>
      </main>
      {/* Quick Action Menu */}
      <QuickActionMenu />
    </div>
  );
};

export default SLOManagement;