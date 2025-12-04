import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Building, Activity, AlertTriangle, Filter } from 'lucide-react';
import applicationLogsService from '../../services/applicationLogsService';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorMessage } from '../../components/ui/ErrorMessage';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';




const ApplicationMonitoring = () => {
  const { applicationId } = useParams();
  const selectedApplication = applicationId;
  const [logs, setLogs] = useState([]);
  const [sloMetrics, setSloMetrics] = useState(null);
  const [sloInsights, setSloInsights] = useState(null);
  const [sloTimeWindow, setSloTimeWindow] = useState('1h');
  const [loadingSLO, setLoadingSLO] = useState(false);
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    logLevel: '',
    category: '',
    timeWindow: '1 hour',
    limit: 100
  });

  useEffect(() => {
    if (selectedApplication) {
      loadLogs();
      loadLogStatistics();
      loadSLOMetrics(); // Add SLO metrics loading
      loadSLOInsights(); // Add SLO insights loading
    }
  }, [selectedApplication, filters]);

  const loadLogs = async () => {
    try {
      setLoading(true);
      setError('');

      const [logsData, metricsData, statisticsData] = await Promise.all([
        applicationLogsService?.getAll({
          applicationId,
          logLevel: filters?.logLevel || undefined,
          category: filters?.category || undefined,
          limit: filters?.limit
        }),
        applicationLogsService?.getSLOMetrics(applicationId, filters?.timeWindow),
        applicationLogsService?.getLogStatistics(applicationId, '24 hours')
      ]);

      setLogs(logsData);
      setSloMetrics(metricsData);
      setStatistics(statisticsData);
    } catch (err) {
      console.error('Error loading monitoring data:', err);
      setError(err?.message || 'Failed to load monitoring data');
    } finally {
      setLoading(false);
    }
  };

  const loadLogStatistics = async () => {
    try {
      const stats = await applicationLogsService?.getLogStatistics(applicationId, '24 hours');
      setStatistics(stats);
    } catch (err) {
      console.error('Error loading log statistics:', err);
      setError(err?.message || 'Failed to load log statistics');
    }
  };

  const loadSLOMetrics = async (appId = selectedApplication, timeWindow = sloTimeWindow) => {
    if (!appId) return;
    
    setLoadingSLO(true);
    try {
      const metrics = await applicationLogsService?.calculateAllSLOMetrics(appId, timeWindow);
      setSloMetrics(metrics);
    } catch (error) {
      console.error('Error loading SLO metrics:', error);
      setError(error?.message);
    } finally {
      setLoadingSLO(false);
    }
  };

  const loadSLOInsights = async (appId = selectedApplication, timeWindow = '24h') => {
    if (!appId) return;
    
    try {
      const insights = await applicationLogsService?.getSLOInsights(appId, timeWindow);
      setSloInsights(insights);
    } catch (error) {
      console.error('Error loading SLO insights:', error);
      setError(error?.message);
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSLOTimeWindowChange = (newTimeWindow) => {
    setSloTimeWindow(newTimeWindow);
    loadSLOMetrics(selectedApplication, newTimeWindow);
  };

  const getLogLevelColor = (level) => {
    const colors = {
      trace: 'text-gray-500 bg-gray-100',
      debug: 'text-blue-700 bg-blue-100',
      info: 'text-green-700 bg-green-100',
      warn: 'text-yellow-700 bg-yellow-100',
      error: 'text-red-700 bg-red-100',
      fatal: 'text-red-900 bg-red-200'
    };
    return colors?.[level] || 'text-gray-700 bg-gray-100';
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp)?.toLocaleString();
  };

  const SLOMetricsCard = ({ title, value, unit, target, status }) => (
    <div className="bg-card rounded-lg border border-border p-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm font-medium text-muted-foreground">{title}</h4>
        <span className={`text-xs px-2 py-1 rounded-full ${
          status === 'compliant' ? 'bg-green-100 text-green-700' :
          status === 'warning'? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
        }`}>
          {status === 'compliant' ? 'On Target' : status === 'warning' ? 'Warning' : 'Breach'}
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-bold text-foreground">
            {value?.toFixed(2) || '0.00'}
          </span>
          <span className="text-sm text-muted-foreground">{unit}</span>
        </div>
        {target && (
          <div className="text-xs text-muted-foreground">
            Target: {target}{unit}
          </div>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <ErrorMessage message={error} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-3">
        <Building className="h-8 w-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Application Monitoring</h1>
          <p className="text-gray-600">Monitor application logs and SLO metrics</p>
        </div>
      </div>
      {/* SLO Metrics Cards */}
      {selectedApplication && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-foreground">SLO Metrics</h3>
            <div className="flex items-center space-x-2">
              <Select
                options={[
                  { value: '1h', label: '1 Hour' },
                  { value: '6h', label: '6 Hours' },
                  { value: '24h', label: '24 Hours' },
                  { value: '7d', label: '7 Days' }
                ]}
                value={sloTimeWindow}
                onChange={handleSLOTimeWindowChange}
                className="w-32"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadSLOMetrics()}
                loading={loadingSLO}
                iconName="RefreshCw"
                iconPosition="left"
              >
                Refresh
              </Button>
            </div>
          </div>

          {loadingSLO ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3]?.map(i => (
                <div key={i} className="bg-card rounded-lg border border-border p-4">
                  <LoadingSpinner size="sm" />
                </div>
              ))}
            </div>
          ) : sloMetrics ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <SLOMetricsCard
                  title="Success Rate"
                  value={sloMetrics?.metrics?.successRate?.value}
                  unit="%"
                  target={95}
                  status={sloMetrics?.metrics?.successRate?.value >= 95 ? 'compliant' : 
                         sloMetrics?.metrics?.successRate?.value >= 90 ? 'warning' : 'breach'}
                />
                <SLOMetricsCard
                  title="Error Rate"
                  value={sloMetrics?.metrics?.errorRate?.value}
                  unit="%"
                  target={5}
                  status={sloMetrics?.metrics?.errorRate?.value <= 5 ? 'compliant' : 
                         sloMetrics?.metrics?.errorRate?.value <= 10 ? 'warning' : 'breach'}
                />
                <SLOMetricsCard
                  title="Avg Response Time"
                  value={sloMetrics?.metrics?.avgResponseTime?.value}
                  unit="ms"
                  target={1000}
                  status={sloMetrics?.metrics?.avgResponseTime?.value <= 1000 ? 'compliant' : 
                         sloMetrics?.metrics?.avgResponseTime?.value <= 2000 ? 'warning' : 'breach'}
                />
              </div>

              {/* SLO Summary */}
              <div className="bg-card rounded-lg border border-border p-4">
                <h4 className="font-medium text-foreground mb-3">SLO Summary</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Health Status:</span>
                    <span className={`ml-2 font-medium ${
                      sloMetrics?.summary?.healthStatus === 'excellent' ? 'text-green-600' :
                      sloMetrics?.summary?.healthStatus === 'good' ? 'text-blue-600' :
                      sloMetrics?.summary?.healthStatus === 'warning'? 'text-yellow-600' : 'text-red-600'
                    }`}>
                      {sloMetrics?.summary?.healthStatus?.charAt(0)?.toUpperCase() + 
                       sloMetrics?.summary?.healthStatus?.slice(1)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">SLO Compliance:</span>
                    <span className={`ml-2 font-medium ${
                      sloMetrics?.summary?.sloCompliance?.status === 'compliant' ?'text-green-600' : 'text-red-600'
                    }`}>
                      {sloMetrics?.summary?.sloCompliance?.percentage?.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <Icon name="AlertCircle" size={48} className="text-muted-foreground mx-auto mb-2" />
              <p className="text-muted-foreground">No SLO metrics available</p>
            </div>
          )}
        </div>
      )}
      {/* Add SLO Recommendations */}
      {sloInsights?.recommendations?.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-4">SLO Recommendations</h3>
          <div className="space-y-3">
            {sloInsights?.recommendations?.map((rec, index) => (
              <div key={index} className={`border rounded-lg p-4 ${
                rec?.severity === 'high' ? 'border-red-200 bg-red-50' :
                rec?.severity === 'medium'? 'border-yellow-200 bg-yellow-50' : 'border-blue-200 bg-blue-50'
              }`}>
                <div className="flex items-start space-x-3">
                  <Icon 
                    name={rec?.severity === 'high' ? 'AlertTriangle' : 'AlertCircle'} 
                    size={16} 
                    className={`mt-0.5 ${
                      rec?.severity === 'high' ? 'text-red-600' :
                      rec?.severity === 'medium'? 'text-yellow-600' : 'text-blue-600'
                    }`} 
                  />
                  <div className="flex-1">
                    <p className={`font-medium text-sm ${
                      rec?.severity === 'high' ? 'text-red-900' :
                      rec?.severity === 'medium'? 'text-yellow-900' : 'text-blue-900'
                    }`}>
                      {rec?.message}
                    </p>
                    <p className={`text-xs mt-1 ${
                      rec?.severity === 'high' ? 'text-red-700' :
                      rec?.severity === 'medium'? 'text-yellow-700' : 'text-blue-700'
                    }`}>
                      <strong>Action:</strong> {rec?.action}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Statistics */}
      {statistics && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Log Statistics (24h)</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{statistics?.total}</p>
              <p className="text-sm text-gray-600">Total Logs</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-600">{statistics?.byLevel?.error || 0}</p>
              <p className="text-sm text-gray-600">Errors</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-600">{statistics?.byLevel?.warn || 0}</p>
              <p className="text-sm text-gray-600">Warnings</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{statistics?.byLevel?.info || 0}</p>
              <p className="text-sm text-gray-600">Info</p>
            </div>
          </div>
        </div>
      )}
      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center space-x-2 mb-4">
          <Filter className="h-5 w-5 text-gray-600" />
          <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Log Level</label>
            <select
              value={filters?.logLevel}
              onChange={(e) => handleFilterChange('logLevel', e?.target?.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Levels</option>
              <option value="trace">Trace</option>
              <option value="debug">Debug</option>
              <option value="info">Info</option>
              <option value="warn">Warning</option>
              <option value="error">Error</option>
              <option value="fatal">Fatal</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
            <select
              value={filters?.category}
              onChange={(e) => handleFilterChange('category', e?.target?.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              <option value="application">Application</option>
              <option value="api">API</option>
              <option value="database">Database</option>
              <option value="security">Security</option>
              <option value="performance">Performance</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Time Window (SLO)</label>
            <select
              value={filters?.timeWindow}
              onChange={(e) => handleFilterChange('timeWindow', e?.target?.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="1 hour">1 Hour</option>
              <option value="6 hours">6 Hours</option>
              <option value="24 hours">24 Hours</option>
              <option value="7 days">7 Days</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Limit</label>
            <select
              value={filters?.limit}
              onChange={(e) => handleFilterChange('limit', parseInt(e?.target?.value))}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
              <option value={500}>500</option>
            </select>
          </div>
        </div>
      </div>
      {/* Logs Table */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Application Logs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Timestamp
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Level
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Category
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Message
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Service
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Response Time
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {logs?.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-gray-500">
                    <Activity className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    No logs found
                  </td>
                </tr>
              ) : (
                logs?.map((log) => (
                  <tr key={log?.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatTimestamp(log?.timestamp)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getLogLevelColor(log?.logLevel)}`}>
                        {log?.logLevel?.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {log?.category}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">
                      {log?.message}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {log?.serviceName || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {log?.statusCode ? (
                        <span className={`${log?.statusCode >= 400 ? 'text-red-600' : 'text-green-600'}`}>
                          {log?.statusCode}
                        </span>
                      ) : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {log?.responseTimeMs ? `${log?.responseTimeMs}ms` : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ApplicationMonitoring;