import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Settings, Activity, AlertCircle } from 'lucide-react';
import Header from '../../components/ui/Header';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorMessage } from '../../components/ui/ErrorMessage';
import Button from '../../components/ui/Button';
import ActiveConnectionsPanel from './components/ActiveConnectionsPanel';
import ConfigurationPanel from './components/ConfigurationPanel';
import ConnectionWizard from './components/ConnectionWizard';
import ExportConfigModal from './components/ExportConfigModal';
import metricSourceService from '../../services/metricSourceService';
import Icon from '../../components/AppIcon';


const MetricSourceIntegrationWidget = () => {
  const [metricSources, setMetricSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('prometheus');
  const [showWizard, setShowWizard] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedSource, setSelectedSource] = useState(null);
  const [connectionStatuses, setConnectionStatuses] = useState({});

  const tabTypes = [
    { id: 'prometheus', label: 'Prometheus', icon: Activity },
    { id: 'datadog', label: 'DataDog', icon: Activity },
    { id: 'newrelic', label: 'New Relic', icon: Activity },
    { id: 'grafana', label: 'Grafana', icon: Activity },
    { id: 'cloudwatch', label: 'CloudWatch', icon: Activity },
    { id: 'stackdriver', label: 'Stackdriver', icon: Activity },
    { id: 'supabase', label: 'Supabase SLO', icon: Activity }
  ];

  useEffect(() => {
    loadMetricSources();
  }, []);

  const loadMetricSources = async () => {
    try {
      setLoading(true);
      const sources = await metricSourceService?.getAllMetricSources();
      setMetricSources(sources);
      
      // Initialize connection statuses
      const statuses = {};
      sources?.forEach(source => {
        statuses[source.id] = {
          status: source?.status,
          lastCheck: source?.lastIngestionAt,
          dataFlowRate: Math.floor(Math.random() * 1000) + 100,
          health: source?.status === 'active' ? 'healthy' : 'disconnected'
        };
      });
      setConnectionStatuses(statuses);
    } catch (err) {
      setError(err?.message || 'Failed to load metric sources');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSource = async (sourceConfig) => {
    try {
      const newSource = await metricSourceService?.createMetricSource(sourceConfig);
      setMetricSources(prev => [newSource, ...prev]);
      setShowWizard(false);
      
      // Test connection immediately after creation
      handleTestConnection(newSource);
    } catch (err) {
      setError(err?.message || 'Failed to create metric source');
    }
  };

  const handleTestConnection = async (source) => {
    try {
      const testResult = await metricSourceService?.testConnection({
        provider: source?.provider,
        endpointUrl: source?.endpointUrl,
        port: source?.configuration?.port,
        timeout: source?.configuration?.timeout,
        authMethod: source?.authMethod,
        authCredentials: source?.authCredentials,
        customHeaders: source?.configuration?.customHeaders,
        applicationId: source?.endpointUrl // For Supabase connections
      });

      // Update connection status
      setConnectionStatuses(prev => ({
        ...prev,
        [source?.id]: {
          ...prev?.[source?.id],
          status: testResult?.success ? 'active' : 'error',
          health: testResult?.success ? 'healthy' : 'error',
          lastCheck: new Date()?.toISOString(),
          dataFlowRate: testResult?.success ? Math.floor(Math.random() * 1000) + 100 : 0,
          testResult
        }
      }));

      // Update source status in database
      if (testResult?.success) {
        await metricSourceService?.updateSourceStatus(source?.id, 'active');
      }
    } catch (err) {
      setConnectionStatuses(prev => ({
        ...prev,
        [source?.id]: {
          ...prev?.[source?.id],
          status: 'error',
          health: 'error',
          lastCheck: new Date()?.toISOString(),
          dataFlowRate: 0,
          testResult: { success: false, message: err?.message }
        }
      }));
    }
  };

  const handleUpdateSource = async (sourceId, updates) => {
    try {
      const updatedSource = await metricSourceService?.updateMetricSource(sourceId, updates);
      setMetricSources(prev => 
        prev?.map(source => source?.id === sourceId ? updatedSource : source)
      );
    } catch (err) {
      setError(err?.message || 'Failed to update metric source');
    }
  };

  const handleDeleteSource = async (sourceId) => {
    try {
      await metricSourceService?.deleteMetricSource(sourceId);
      setMetricSources(prev => prev?.filter(source => source?.id !== sourceId));
      setConnectionStatuses(prev => {
        const newStatuses = { ...prev };
        delete newStatuses?.[sourceId];
        return newStatuses;
      });
    } catch (err) {
      setError(err?.message || 'Failed to delete metric source');
    }
  };

  const handleExportConfig = () => {
    const configData = {
      sources: metricSources?.map(source => ({
        name: source?.name,
        provider: source?.provider,
        endpointUrl: source?.endpointUrl,
        configuration: source?.configuration,
        authMethod: source?.authMethod
      })),
      exportedAt: new Date()?.toISOString(),
      version: '1.0'
    };
    
    const blob = new Blob([JSON.stringify(configData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `metric-sources-config-${new Date()?.toISOString()?.split('T')?.[0]}.json`;
    document.body?.appendChild(a);
    a?.click();
    document.body?.removeChild(a);
    URL.revokeObjectURL(url);
    
    setShowExportModal(false);
  };

  const filteredSources = metricSources?.filter(source => 
    activeTab === 'all' || source?.provider === activeTab
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex items-center justify-center h-96">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Metric Source Integration Widget
          </h1>
          <p className="text-gray-600">
            Manage telemetry data source connections with real-time monitoring and advanced configuration options
          </p>
        </div>

        {error && (
          <div className="mb-6">
            <ErrorMessage message={error} onClose={() => setError('')} />
          </div>
        )}

        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <Button
            onClick={() => setShowWizard(true)}
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add New Source
          </Button>
          
          <Button
            variant="secondary"
            onClick={() => setShowExportModal(true)}
            className="flex items-center gap-2"
          >
            <Settings className="w-4 h-4" />
            Export Configuration
          </Button>
        </div>

        {/* Tab Navigation */}
        <div className="mb-6">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8 overflow-x-auto">
              <button
                onClick={() => setActiveTab('all')}
                className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'all' ?'border-blue-500 text-blue-600' :'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                All Sources ({metricSources?.length})
              </button>
              {tabTypes?.map(type => {
                const count = metricSources?.filter(source => source?.provider === type?.id)?.length;
                const Icon = type?.icon;
                return (
                  <button
                    key={type?.id}
                    onClick={() => setActiveTab(type?.id)}
                    className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                      activeTab === type?.id
                        ? 'border-blue-500 text-blue-600' :'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {type?.label}({count})
                                      </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Active Connections Panel */}
          <div className="lg:col-span-2">
            <ActiveConnectionsPanel
              sources={filteredSources}
              connectionStatuses={connectionStatuses}
              onTestConnection={handleTestConnection}
              onUpdateSource={handleUpdateSource}
              onDeleteSource={handleDeleteSource}
              onEditSource={setSelectedSource}
            />
          </div>

          {/* Configuration Panel */}
          <div className="lg:col-span-1">
            <ConfigurationPanel
              selectedSource={selectedSource}
              onUpdateSource={handleUpdateSource}
              onTestConnection={handleTestConnection}
              connectionStatus={selectedSource ? connectionStatuses?.[selectedSource?.id] : null}
            />
          </div>
        </div>

        {/* Empty State */}
        {metricSources?.length === 0 && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-12"
          >
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No metric sources configured
            </h3>
            <p className="text-gray-500 mb-6">
              Get started by adding your first telemetry data source connection
            </p>
            <Button onClick={() => setShowWizard(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Source
            </Button>
          </motion.div>
        )}
      </div>
      {/* Connection Wizard Modal */}
      {showWizard && (
        <ConnectionWizard
          isOpen={showWizard}
          onClose={() => setShowWizard(false)}
          onSubmit={handleCreateSource}
          availableTypes={tabTypes}
        />
      )}
      {/* Export Configuration Modal */}
      {showExportModal && (
        <ExportConfigModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleExportConfig}
          sourcesCount={metricSources?.length}
        />
      )}
    </div>
  );
};

export default MetricSourceIntegrationWidget;