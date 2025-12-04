import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Icon from '../../components/AppIcon';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorMessage } from '../../components/ui/ErrorMessage';

// Import services
import { 
  getMetricSources, 
  createMetricSource, 
  updateMetricSource, 
  deleteMetricSource, 
  testMetricSourceConnection,
  getMetricSourceStats,
  setDefaultMetricSource,
  bulkTestConnections
} from '../../services/metricSourceService';
import { useAuth } from '../../contexts/AuthContext';

const MetricSourceManagement = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  
  const [metricSources, setMetricSources] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedSources, setSelectedSources] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState(null);
  const [testingConnections, setTestingConnections] = useState(new Set());
  
  // Filter and search states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  // Form state for add/edit modal
  const [formData, setFormData] = useState({
    name: '',
    provider: '',
    sourceType: 'metrics',
    endpointUrl: '',
    authMethod: 'none',
    description: '',
    healthCheckUrl: '',
    healthCheckInterval: 300,
    connectionTimeout: 30,
    maxConcurrentQueries: 10,
    retentionDays: 30,
    samplingRate: 1.0,
    tags: [],
    configuration: {},
    authCredentials: {}
  });

  const providerOptions = [
    { value: 'prometheus', label: 'Prometheus', description: 'Open-source monitoring system with dimensional data model' },
    { value: 'datadog', label: 'Datadog', description: 'Cloud-based monitoring and analytics platform' },
    { value: 'newrelic', label: 'New Relic', description: 'Application performance monitoring and observability' },
    { value: 'cloudwatch', label: 'AWS CloudWatch', description: 'Amazon Web Services monitoring service' },
    { value: 'azure_monitor', label: 'Azure Monitor', description: 'Microsoft Azure monitoring and diagnostics service' },
    { value: 'google_cloud_monitor', label: 'Google Cloud Monitoring', description: 'Google Cloud Platform monitoring service' },
    { value: 'supabase', label: 'Supabase', description: 'Supabase built-in analytics and metrics' },
    { value: 'local', label: 'Local', description: 'Local development or custom metric source' }
  ];

  const authMethodOptions = [
    { value: 'none', label: 'None', description: 'No authentication required' },
    { value: 'basic_auth', label: 'Basic Auth', description: 'Username and password authentication' },
    { value: 'bearer_token', label: 'Bearer Token', description: 'Token-based authentication' },
    { value: 'api_key', label: 'API Key', description: 'API key authentication' },
    { value: 'oauth2', label: 'OAuth 2.0', description: 'OAuth 2.0 authentication flow' },
    { value: 'aws_iam', label: 'AWS IAM', description: 'AWS Identity and Access Management' },
    { value: 'service_account', label: 'Service Account', description: 'Service account key authentication' },
    { value: 'service_role', label: 'Service Role', description: 'Supabase service role key' }
  ];

  const sourceTypeOptions = [
    { value: 'metrics', label: 'Metrics', description: 'Time-series metrics data' },
    { value: 'logs', label: 'Logs', description: 'Log data and events' },
    { value: 'traces', label: 'Traces', description: 'Distributed tracing data' },
    { value: 'events', label: 'Events', description: 'Event-based data' }
  ];

  const statusFilterOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'error', label: 'Error' },
    { value: 'pending', label: 'Pending' }
  ];

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/signin');
      return;
    }

    if (user) {
      loadData();
    }
  }, [user, authLoading, navigate]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      
      const [sourcesData, statsData] = await Promise.all([
        getMetricSources(),
        getMetricSourceStats()
      ]);

      setMetricSources(sourcesData || []);
      setStats(statsData || {});
    } catch (err) {
      console.error('Error loading data:', err);
      setError(err?.message || 'Failed to load metric sources');
    } finally {
      setLoading(false);
    }
  };

  const handleAddSource = () => {
    setFormData({
      name: '',
      provider: '',
      sourceType: 'metrics',
      endpointUrl: '',
      authMethod: 'none',
      description: '',
      healthCheckUrl: '',
      healthCheckInterval: 300,
      connectionTimeout: 30,
      maxConcurrentQueries: 10,
      retentionDays: 30,
      samplingRate: 1.0,
      tags: [],
      configuration: {},
      authCredentials: {}
    });
    setEditingSource(null);
    setIsAddModalOpen(true);
  };

  const handleEditSource = (source) => {
    setFormData({
      name: source?.name || '',
      provider: source?.provider || '',
      sourceType: source?.sourceType || 'metrics',
      endpointUrl: source?.endpointUrl || '',
      authMethod: source?.authMethod || 'none',
      description: source?.description || '',
      healthCheckUrl: source?.healthCheckUrl || '',
      healthCheckInterval: source?.healthCheckInterval || 300,
      connectionTimeout: source?.connectionTimeout || 30,
      maxConcurrentQueries: source?.maxConcurrentQueries || 10,
      retentionDays: source?.retentionDays || 30,
      samplingRate: source?.samplingRate || 1.0,
      tags: source?.tags || [],
      configuration: source?.configuration || {},
      authCredentials: source?.authCredentials || {}
    });
    setEditingSource(source);
    setIsAddModalOpen(true);
  };

  const handleSaveSource = async () => {
    try {
      setLoading(true);
      setError('');

      if (editingSource) {
        await updateMetricSource(editingSource?.id, formData);
        setSuccessMessage(`Metric source "${formData?.name}" updated successfully`);
      } else {
        await createMetricSource(formData);
        setSuccessMessage(`Metric source "${formData?.name}" created successfully`);
      }

      setIsAddModalOpen(false);
      await loadData();
    } catch (err) {
      console.error('Error saving source:', err);
      setError(err?.message || 'Failed to save metric source');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSource = async (source) => {
    if (!window.confirm(`Are you sure you want to delete "${source?.name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      await deleteMetricSource(source?.id);
      setSuccessMessage(`Metric source "${source?.name}" deleted successfully`);
      await loadData();
    } catch (err) {
      console.error('Error deleting source:', err);
      setError(err?.message || 'Failed to delete metric source');
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async (source) => {
    try {
      setTestingConnections(prev => new Set([...prev, source?.id]));
      setError('');

      const result = await testMetricSourceConnection(source?.id);
      
      if (result?.success) {
        setSuccessMessage(`Connection to "${source?.name}" successful`);
      } else {
        setError(result?.message || 'Connection test failed');
      }

      await loadData(); // Refresh to get updated status
    } catch (err) {
      console.error('Error testing connection:', err);
      setError(err?.message || 'Failed to test connection');
    } finally {
      setTestingConnections(prev => {
        const newSet = new Set(prev);
        newSet?.delete(source?.id);
        return newSet;
      });
    }
  };

  const handleBulkTestConnections = async () => {
    if (selectedSources?.length === 0) {
      setError('Please select sources to test');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const results = await bulkTestConnections(selectedSources);
      const successCount = results?.filter(r => r?.success)?.length;
      const failCount = results?.length - successCount;

      if (failCount === 0) {
        setSuccessMessage(`All ${successCount} connections tested successfully`);
      } else {
        setError(`${successCount} successful, ${failCount} failed connections`);
      }

      await loadData();
      setSelectedSources([]);
    } catch (err) {
      console.error('Error bulk testing:', err);
      setError(err?.message || 'Failed to test connections');
    } finally {
      setLoading(false);
    }
  };

  const handleSetDefault = async (source) => {
    try {
      setLoading(true);
      setError('');

      await setDefaultMetricSource(source?.id);
      setSuccessMessage(`"${source?.name}" set as default metric source`);
      await loadData();
    } catch (err) {
      console.error('Error setting default:', err);
      setError(err?.message || 'Failed to set default source');
    } finally {
      setLoading(false);
    }
  };

  // Filter and sort logic
  const filteredAndSortedSources = React.useMemo(() => {
    let filtered = metricSources?.filter(source => {
      const matchesSearch = !searchTerm || 
        source?.name?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
        source?.description?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
        source?.provider?.toLowerCase()?.includes(searchTerm?.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || source?.status === statusFilter;
      const matchesProvider = providerFilter === 'all' || source?.provider === providerFilter;
      
      return matchesSearch && matchesStatus && matchesProvider;
    });

    // Sort results
    filtered?.sort((a, b) => {
      let aVal = a?.[sortBy];
      let bVal = b?.[sortBy];
      
      if (typeof aVal === 'string') {
        aVal = aVal?.toLowerCase();
        bVal = bVal?.toLowerCase();
      }

      if (sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      } else {
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
      }
    });

    return filtered || [];
  }, [metricSources, searchTerm, statusFilter, providerFilter, sortBy, sortOrder]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'text-green-600 bg-green-100';
      case 'inactive': return 'text-gray-600 bg-gray-100';
      case 'error': return 'text-red-600 bg-red-100';
      case 'pending': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getProviderIcon = (provider) => {
    switch (provider) {
      case 'prometheus': return 'BarChart3';
      case 'datadog': return 'PieChart';
      case 'newrelic': return 'TrendingUp';
      case 'cloudwatch': return 'Cloud';
      case 'azure_monitor': return 'CloudSnow';
      case 'google_cloud_monitor': return 'CloudRain';
      case 'supabase': return 'Database';
      case 'local': return 'HardDrive';
      default: return 'Activity';
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <LoadingSpinner />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
            <div className="mb-4 lg:mb-0">
              <h1 className="text-3xl font-bold text-foreground">Metric Source Management</h1>
              <p className="text-muted-foreground mt-2">
                Configure and manage telemetry data sources for SLO monitoring across platforms
              </p>
            </div>
            
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                iconName="ArrowLeft"
                iconPosition="left"
                onClick={() => navigate('/slo-dashboard')}
              >
                Back to Dashboard
              </Button>
              
              <Button
                variant="default"
                iconName="Plus"
                iconPosition="left"
                onClick={handleAddSource}
              >
                Add Metric Source
              </Button>
            </div>
          </div>

          {/* Success/Error Messages */}
          {successMessage && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center space-x-2">
                <Icon name="CheckCircle" size={16} className="text-green-600" />
                <span className="text-sm text-green-800 font-medium">{successMessage}</span>
              </div>
            </div>
          )}

          {error && (
            <ErrorMessage message={error} onClose={() => setError('')} />
          )}

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-card rounded-lg border border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Sources</p>
                  <p className="text-2xl font-bold text-foreground">{stats?.totalSources || 0}</p>
                </div>
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                  <Icon name="Database" size={24} className="text-primary" />
                </div>
              </div>
            </div>

            <div className="bg-card rounded-lg border border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Active Sources</p>
                  <p className="text-2xl font-bold text-green-600">{stats?.activeSources || 0}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <Icon name="CheckCircle" size={24} className="text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-card rounded-lg border border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Error Sources</p>
                  <p className="text-2xl font-bold text-red-600">{stats?.errorSources || 0}</p>
                </div>
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <Icon name="AlertCircle" size={24} className="text-red-600" />
                </div>
              </div>
            </div>

            <div className="bg-card rounded-lg border border-border p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Connected SLOs</p>
                  <p className="text-2xl font-bold text-primary">{stats?.totalSlos || 0}</p>
                </div>
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                  <Icon name="Target" size={24} className="text-primary" />
                </div>
              </div>
            </div>
          </div>

          {/* Filters and Controls */}
          <div className="bg-card rounded-lg border border-border p-6 mb-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex flex-col sm:flex-row gap-4 flex-1">
                <Input
                  type="text"
                  placeholder="Search sources by name, provider, or description..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e?.target?.value)}
                  className="sm:max-w-xs"
                  iconName="Search"
                />

                <Select
                  placeholder="Filter by status"
                  options={statusFilterOptions}
                  value={statusFilter}
                  onChange={setStatusFilter}
                  className="sm:max-w-xs"
                />

                <Select
                  placeholder="Filter by provider"
                  options={[
                    { value: 'all', label: 'All Providers' },
                    ...providerOptions
                  ]}
                  value={providerFilter}
                  onChange={setProviderFilter}
                  className="sm:max-w-xs"
                />
              </div>

              {selectedSources?.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {selectedSources?.length} selected
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    iconName="Zap"
                    iconPosition="left"
                    onClick={handleBulkTestConnections}
                    loading={loading}
                  >
                    Test Connections
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Metric Sources Table */}
          <div className="bg-card rounded-lg border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-6 py-4 text-left">
                      <input
                        type="checkbox"
                        className="rounded border border-border"
                        checked={selectedSources?.length === filteredAndSortedSources?.length && filteredAndSortedSources?.length > 0}
                        onChange={(e) => {
                          if (e?.target?.checked) {
                            setSelectedSources(filteredAndSortedSources?.map(s => s?.id));
                          } else {
                            setSelectedSources([]);
                          }
                        }}
                      />
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-foreground">
                      Source Details
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-foreground">
                      Provider & Type
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-foreground">
                      Status & Health
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-foreground">
                      SLOs & Usage
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAndSortedSources?.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center space-y-3">
                          <Icon name="Database" size={48} className="text-muted-foreground" />
                          <div className="text-center">
                            <h3 className="text-lg font-semibold text-foreground">No metric sources found</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              {searchTerm || statusFilter !== 'all' || providerFilter !== 'all' ?'Try adjusting your filters or search terms' :'Get started by adding your first metric source'
                              }
                            </p>
                          </div>
                          {(!searchTerm && statusFilter === 'all' && providerFilter === 'all') && (
                            <Button
                              variant="default"
                              iconName="Plus"
                              iconPosition="left"
                              onClick={handleAddSource}
                            >
                              Add First Metric Source
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedSources?.map((source) => (
                      <tr key={source?.id} className="hover:bg-muted/50 transition-colors">
                        <td className="px-6 py-4">
                          <input
                            type="checkbox"
                            className="rounded border border-border"
                            checked={selectedSources?.includes(source?.id)}
                            onChange={(e) => {
                              if (e?.target?.checked) {
                                setSelectedSources([...selectedSources, source?.id]);
                              } else {
                                setSelectedSources(selectedSources?.filter(id => id !== source?.id));
                              }
                            }}
                          />
                        </td>
                        
                        <td className="px-6 py-4">
                          <div className="flex items-start space-x-3">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                              source?.isDefault ? 'bg-primary/20' : 'bg-muted'
                            }`}>
                              <Icon 
                                name={getProviderIcon(source?.provider)} 
                                size={20} 
                                className={source?.isDefault ? 'text-primary' : 'text-muted-foreground'} 
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-2">
                                <h4 className="text-sm font-medium text-foreground truncate">
                                  {source?.name}
                                </h4>
                                {source?.isDefault && (
                                  <span className="px-2 py-1 text-xs font-medium bg-primary/20 text-primary rounded-full">
                                    Default
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground mt-1 truncate">
                                {source?.description || 'No description provided'}
                              </p>
                              <p className="text-xs text-muted-foreground mt-1 truncate">
                                {source?.endpointUrl}
                              </p>
                            </div>
                          </div>
                        </td>
                        
                        <td className="px-6 py-4">
                          <div className="space-y-1">
                            <div className="flex items-center space-x-2">
                              <span className="text-sm font-medium text-foreground capitalize">
                                {providerOptions?.find(p => p?.value === source?.provider)?.label || source?.provider}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs text-muted-foreground capitalize">
                                {source?.sourceType}
                              </span>
                              <span className="text-xs text-muted-foreground">•</span>
                              <span className="text-xs text-muted-foreground capitalize">
                                {source?.authMethod?.replace('_', ' ')}
                              </span>
                            </div>
                          </div>
                        </td>
                        
                        <td className="px-6 py-4">
                          <div className="space-y-2">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(source?.status)}`}>
                              {source?.status?.charAt(0)?.toUpperCase() + source?.status?.slice(1)}
                            </span>
                            {source?.lastHealthCheck && (
                              <div className="text-xs text-muted-foreground">
                                Last check: {new Date(source?.lastHealthCheck)?.toLocaleString()}
                              </div>
                            )}
                            {source?.errorMessage && (
                              <div className="text-xs text-red-600 truncate max-w-xs" title={source?.errorMessage}>
                                {source?.errorMessage}
                              </div>
                            )}
                          </div>
                        </td>
                        
                        <td className="px-6 py-4">
                          <div className="space-y-1">
                            <div className="text-sm font-medium text-foreground">
                              {source?.slosCount || 0} SLOs
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {source?.metricsCollectedCount ? 
                                `${source?.metricsCollectedCount?.toLocaleString()} metrics` : 
                                'No metrics'
                              }
                            </div>
                          </div>
                        </td>
                        
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              iconName="Zap"
                              onClick={() => handleTestConnection(source)}
                              loading={testingConnections?.has(source?.id)}
                              title="Test connection"
                            />
                            
                            {!source?.isDefault && (
                              <Button
                                variant="ghost"
                                size="sm"
                                iconName="Star"
                                onClick={() => handleSetDefault(source)}
                                title="Set as default"
                              />
                            )}
                            
                            <Button
                              variant="ghost"
                              size="sm"
                              iconName="Edit"
                              onClick={() => handleEditSource(source)}
                              title="Edit source"
                            />
                            
                            <Button
                              variant="ghost"
                              size="sm"
                              iconName="Trash2"
                              onClick={() => handleDeleteSource(source)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              title="Delete source"
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add/Edit Modal */}
          {isAddModalOpen && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-card rounded-lg border border-border w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-6 border-b border-border">
                  <h3 className="text-lg font-semibold text-foreground">
                    {editingSource ? 'Edit Metric Source' : 'Add New Metric Source'}
                  </h3>
                </div>
                
                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label="Source Name"
                      type="text"
                      placeholder="e.g., Production Prometheus"
                      value={formData?.name}
                      onChange={(e) => setFormData({...formData, name: e?.target?.value})}
                      required
                    />
                    
                    <Select
                      label="Provider"
                      placeholder="Select provider"
                      options={providerOptions}
                      value={formData?.provider}
                      onChange={(value) => setFormData({...formData, provider: value})}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Select
                      label="Source Type"
                      placeholder="Select type"
                      options={sourceTypeOptions}
                      value={formData?.sourceType}
                      onChange={(value) => setFormData({...formData, sourceType: value})}
                    />
                    
                    <Select
                      label="Authentication Method"
                      placeholder="Select auth method"
                      options={authMethodOptions}
                      value={formData?.authMethod}
                      onChange={(value) => setFormData({...formData, authMethod: value})}
                    />
                  </div>

                  <Input
                    label="Endpoint URL"
                    type="url"
                    placeholder="https://prometheus.example.com:9090"
                    value={formData?.endpointUrl}
                    onChange={(e) => setFormData({...formData, endpointUrl: e?.target?.value})}
                    required
                  />

                  <Input
                    label="Health Check URL"
                    type="url"
                    placeholder="https://prometheus.example.com:9090/-/healthy"
                    value={formData?.healthCheckUrl}
                    onChange={(e) => setFormData({...formData, healthCheckUrl: e?.target?.value})}
                    description="Optional URL for connection health checks"
                  />

                  <Input
                    label="Description"
                    type="textarea"
                    placeholder="Describe this metric source..."
                    value={formData?.description}
                    onChange={(e) => setFormData({...formData, description: e?.target?.value})}
                    rows={3}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Input
                      label="Health Check Interval (seconds)"
                      type="number"
                      placeholder="300"
                      value={formData?.healthCheckInterval}
                      onChange={(e) => setFormData({...formData, healthCheckInterval: parseInt(e?.target?.value) || 300})}
                      min="30"
                      max="3600"
                    />
                    
                    <Input
                      label="Connection Timeout (seconds)"
                      type="number"
                      placeholder="30"
                      value={formData?.connectionTimeout}
                      onChange={(e) => setFormData({...formData, connectionTimeout: parseInt(e?.target?.value) || 30})}
                      min="5"
                      max="300"
                    />
                    
                    <Input
                      label="Retention Days"
                      type="number"
                      placeholder="30"
                      value={formData?.retentionDays}
                      onChange={(e) => setFormData({...formData, retentionDays: parseInt(e?.target?.value) || 30})}
                      min="1"
                      max="365"
                    />
                  </div>
                </div>
                
                <div className="p-6 border-t border-border flex justify-end space-x-3">
                  <Button
                    variant="outline"
                    onClick={() => setIsAddModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  
                  <Button
                    variant="default"
                    onClick={handleSaveSource}
                    loading={loading}
                    iconName="Save"
                    iconPosition="left"
                  >
                    {editingSource ? 'Update Source' : 'Create Source'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default MetricSourceManagement;