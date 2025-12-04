import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Database, Settings, AlertTriangle, CheckCircle, Clock, Trash2, Plus, Search, RefreshCw } from 'lucide-react';
import { telemetryService } from '../../services/telemetryService';
import Header from '../../components/ui/Header';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import DataSourceConfigPanel from './components/DataSourceConfigPanel';
import IngestionPipelineCard from './components/IngestionPipelineCard';
import RealTimeDataPreview from './components/RealTimeDataPreview';
import ConnectionTestModal from './components/ConnectionTestModal';
import Icon from '../../components/AppIcon';


const TelemetryDataIngestion = () => {
  const navigate = useNavigate();
  const [dataSources, setDataSources] = useState([]);
  const [pipelines, setPipelines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('sources');
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [selectedDataSource, setSelectedDataSource] = useState(null);
  const [showConnectionTest, setShowConnectionTest] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [sourcesData, pipelinesData] = await Promise.all([
        telemetryService?.getDataSources(),
        telemetryService?.getIngestionPipelines()
      ]);
      setDataSources(sourcesData || []);
      setPipelines(pipelinesData || []);
    } catch (error) {
      console.error('Error loading telemetry data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDataSource = () => {
    setSelectedDataSource(null);
    setShowConfigPanel(true);
  };

  const handleEditDataSource = (dataSource) => {
    setSelectedDataSource(dataSource);
    setShowConfigPanel(true);
  };

  const handleDeleteDataSource = async (id) => {
    if (window.confirm('Are you sure you want to delete this data source?')) {
      try {
        await telemetryService?.deleteDataSource(id);
        await loadData();
      } catch (error) {
        console.error('Error deleting data source:', error);
      }
    }
  };

  const handleTestConnection = (dataSource) => {
    setSelectedDataSource(dataSource);
    setShowConnectionTest(true);
  };

  const handleTogglePipeline = async (pipelineId, currentStatus) => {
    try {
      const newStatus = currentStatus === 'healthy' ? 'unknown' : 'healthy';
      await telemetryService?.updatePipelineStatus(pipelineId, newStatus);
      await loadData();
    } catch (error) {
      console.error('Error toggling pipeline:', error);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': case'healthy':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error': case'critical':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'pending': case'warning':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      default:
        return <Database className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': case'healthy':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'error': case'critical':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'pending': case'warning':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const filteredDataSources = dataSources?.filter(source => {
    const matchesSearch = source?.name?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
                         source?.description?.toLowerCase()?.includes(searchTerm?.toLowerCase());
    const matchesStatus = statusFilter === 'all' || source?.status === statusFilter;
    const matchesType = typeFilter === 'all' || source?.source_type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  }) || [];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Telemetry Data Ingestion" />
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-2" />
            <p className="text-gray-600">Loading telemetry data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Telemetry Data Ingestion" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Data Sources</p>
                <p className="text-2xl font-bold text-gray-900">{dataSources?.length || 0}</p>
              </div>
              <Database className="w-8 h-8 text-blue-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Pipelines</p>
                <p className="text-2xl font-bold text-green-600">
                  {pipelines?.filter(p => p?.status === 'healthy')?.length || 0}
                </p>
              </div>
              <Activity className="w-8 h-8 text-green-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Data Volume (24h)</p>
                <p className="text-2xl font-bold text-blue-600">2.4GB</p>
              </div>
              <Settings className="w-8 h-8 text-purple-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Processing Rate</p>
                <p className="text-2xl font-bold text-purple-600">1.2k/min</p>
              </div>
              <RefreshCw className="w-8 h-8 text-indigo-500" />
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8 px-6">
              {[
                { id: 'sources', label: 'Data Sources', icon: Database },
                { id: 'pipelines', label: 'Ingestion Pipelines', icon: Activity },
                { id: 'preview', label: 'Real-time Preview', icon: RefreshCw }
              ]?.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                    activeTab === id
                      ? 'border-blue-500 text-blue-600' :'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6">
            {activeTab === 'sources' && (
              <div>
                {/* Filters and Search */}
                <div className="flex flex-col sm:flex-row gap-4 mb-6">
                  <div className="flex-1">
                    <Input
                      type="text"
                      placeholder="Search data sources..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e?.target?.value)}
                      className="w-full"
                      icon={Search}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e?.target?.value)}
                      className="min-w-32"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="error">Error</option>
                      <option value="inactive">Inactive</option>
                    </Select>
                    <Select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e?.target?.value)}
                      className="min-w-32"
                    >
                      <option value="all">All Types</option>
                      <option value="metrics">Metrics</option>
                      <option value="logs">Logs</option>
                      <option value="events">Events</option>
                      <option value="traces">Traces</option>
                    </Select>
                    <Button
                      variant="outline"
                      onClick={handleCreateDataSource}
                      className="flex items-center space-x-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Source</span>
                    </Button>
                  </div>
                </div>

                {/* Data Sources Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredDataSources?.map((source) => (
                    <div key={source?.id} className="bg-gray-50 rounded-lg border border-gray-200 p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center space-x-3">
                          {getStatusIcon(source?.status)}
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900">{source?.name}</h3>
                            <p className="text-sm text-gray-600">{source?.source_type}</p>
                          </div>
                        </div>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(source?.status)}`}>
                          {source?.status}
                        </span>
                      </div>

                      <div className="space-y-2 mb-4">
                        <div className="text-sm">
                          <span className="font-medium text-gray-700">Endpoint:</span>
                          <span className="text-gray-600 ml-2">{source?.endpoint_url}</span>
                        </div>
                        <div className="text-sm">
                          <span className="font-medium text-gray-700">Protocol:</span>
                          <span className="text-gray-600 ml-2">{source?.protocol}</span>
                        </div>
                        <div className="text-sm">
                          <span className="font-medium text-gray-700">Sampling:</span>
                          <span className="text-gray-600 ml-2">{(source?.sampling_rate * 100)?.toFixed(1)}%</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                        <div className="text-xs text-gray-500">
                          {source?.ingestion_pipelines?.length || 0} pipelines
                        </div>
                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleTestConnection(source)}
                          >
                            Test
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditDataSource(source)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteDataSource(source?.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {filteredDataSources?.length === 0 && (
                  <div className="text-center py-12">
                    <Database className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No data sources found</h3>
                    <p className="text-gray-600 mb-4">
                      {searchTerm || statusFilter !== 'all' || typeFilter !== 'all' ?'Try adjusting your filters' :'Get started by adding your first telemetry data source'}
                    </p>
                    <Button onClick={handleCreateDataSource}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Data Source
                    </Button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'pipelines' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-semibold text-gray-900">Ingestion Pipelines</h2>
                  <Button onClick={() => navigate('/slo-metric-definition')}>
                    Configure Metrics
                  </Button>
                </div>

                <div className="space-y-4">
                  {pipelines?.map((pipeline) => (
                    <IngestionPipelineCard
                      key={pipeline?.id}
                      pipeline={pipeline}
                      onToggle={handleTogglePipeline}
                      onRefresh={loadData}
                    />
                  ))}
                </div>

                {pipelines?.length === 0 && (
                  <div className="text-center py-12">
                    <Activity className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No pipelines configured</h3>
                    <p className="text-gray-600 mb-4">
                      Pipelines are automatically created when you add data sources
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'preview' && (
              <RealTimeDataPreview dataSources={dataSources} />
            )}
          </div>
        </div>
      </div>
      {/* Modals */}
      {showConfigPanel && (
        <DataSourceConfigPanel
          dataSource={selectedDataSource}
          onClose={() => setShowConfigPanel(false)}
          onSave={loadData}
        />
      )}
      {showConnectionTest && (
        <ConnectionTestModal
          dataSource={selectedDataSource}
          onClose={() => setShowConnectionTest(false)}
        />
      )}
    </div>
  );
};

export default TelemetryDataIngestion;