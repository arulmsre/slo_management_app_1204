import React, { useState, useEffect } from 'react';
import { RefreshCw, Activity, Database, Download, AlertCircle, CheckCircle } from 'lucide-react';
import { telemetryService } from '../../../services/telemetryService';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';

const RealTimeDataPreview = ({ dataSources }) => {
  const [metrics, setMetrics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDataSource, setSelectedDataSource] = useState('all');
  const [selectedMetricType, setSelectedMetricType] = useState('all');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [validationStatus, setValidationStatus] = useState({});

  useEffect(() => {
    loadMetrics();
  }, [selectedDataSource, selectedMetricType]);

  useEffect(() => {
    let interval;
    if (autoRefresh) {
      interval = setInterval(() => {
        loadMetrics();
      }, 5000); // Refresh every 5 seconds
    }
    return () => clearInterval(interval);
  }, [autoRefresh, selectedDataSource, selectedMetricType]);

  const loadMetrics = async () => {
    try {
      setLoading(true);
      const filters = {};
      
      if (selectedDataSource !== 'all') {
        filters.dataSourceId = selectedDataSource;
      }
      
      if (selectedMetricType !== 'all') {
        filters.metricName = selectedMetricType;
      }

      // Get recent metrics (last hour)
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 60 * 60 * 1000);
      filters.timeRange = {
        start: startTime?.toISOString(),
        end: endTime?.toISOString()
      };

      const data = await telemetryService?.getTelemetryMetrics(filters);
      setMetrics(data || []);
      setLastUpdate(new Date());
      
      // Validate data quality
      validateMetrics(data || []);
    } catch (error) {
      console.error('Error loading metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateMetrics = (metricsData) => {
    const validation = {};
    
    metricsData?.forEach(metric => {
      const key = `${metric?.data_source_id}-${metric?.metric_name}`;
      
      if (!validation?.[key]) {
        validation[key] = {
          valid: true,
          issues: [],
          count: 0
        };
      }
      
      validation[key].count++;
      
      // Check for data quality issues
      if (metric?.value === null || metric?.value === undefined) {
        validation[key].valid = false;
        validation?.[key]?.issues?.push('Missing value');
      }
      
      if (!metric?.labels || Object.keys(metric?.labels)?.length === 0) {
        validation?.[key]?.issues?.push('No labels');
      }
    });
    
    setValidationStatus(validation);
  };

  const exportData = async () => {
    try {
      const exportData = await telemetryService?.exportTelemetryData({
        dataSourceId: selectedDataSource !== 'all' ? selectedDataSource : undefined
      });
      
      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json'
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `telemetry-data-${new Date()?.toISOString()?.split('T')?.[0]}.json`;
      document.body?.appendChild(a);
      a?.click();
      document.body?.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting data:', error);
    }
  };

  const formatValue = (value, metricType) => {
    if (value === null || value === undefined) return 'N/A';
    
    if (typeof value === 'number') {
      if (metricType === 'counter') {
        return value?.toLocaleString();
      } else if (metricType === 'gauge') {
        return value?.toFixed(2);
      } else if (metricType === 'histogram') {
        return `${value?.toFixed(3)}s`;
      }
      return value?.toFixed(2);
    }
    
    return String(value);
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp)?.toLocaleTimeString();
  };

  const getValidationIcon = (metric) => {
    const key = `${metric?.data_source_id}-${metric?.metric_name}`;
    const validation = validationStatus?.[key];
    
    if (!validation) return null;
    
    return validation?.valid ? (
      <CheckCircle className="w-4 h-4 text-green-500" />
    ) : (
      <AlertCircle className="w-4 h-4 text-red-500" />
    );
  };

  const uniqueMetricTypes = [...new Set(metrics?.map(m => m.metric_name))];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Data Source
            </label>
            <Select
              value={selectedDataSource}
              onChange={(e) => setSelectedDataSource(e?.target?.value)}
              className="min-w-48"
            >
              <option value="all">All Sources</option>
              {dataSources?.map((source) => (
                <option key={source?.id} value={source?.id}>
                  {source?.name}
                </option>
              ))}
            </Select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Metric Type
            </label>
            <Select
              value={selectedMetricType}
              onChange={(e) => setSelectedMetricType(e?.target?.value)}
              className="min-w-40"
            >
              <option value="all">All Metrics</option>
              {uniqueMetricTypes?.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="autoRefresh"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e?.target?.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="autoRefresh" className="text-sm text-gray-700">
              Auto-refresh
            </label>
          </div>
          
          <Button
            size="sm"
            variant="outline"
            onClick={loadMetrics}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          
          <Button
            size="sm"
            variant="outline"
            onClick={exportData}
          >
            <Download className="w-4 h-4 mr-1" />
            Export
          </Button>
        </div>
      </div>
      {/* Status Bar */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-2">
              <Activity className="w-5 h-5 text-blue-500" />
              <span className="text-sm font-medium">
                {metrics?.length || 0} data points
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <Database className="w-5 h-5 text-green-500" />
              <span className="text-sm">
                {dataSources?.filter(s => s?.status === 'active')?.length || 0} active sources
              </span>
            </div>
            <div className="text-sm text-gray-600">
              Last updated: {lastUpdate ? formatTimestamp(lastUpdate) : 'Never'}
            </div>
          </div>
          
          <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm ${
            autoRefresh 
              ? 'bg-green-100 text-green-800' :'bg-gray-100 text-gray-600'
          }`}>
            <div className={`w-2 h-2 rounded-full ${
              autoRefresh ? 'bg-green-500 animate-pulse' : 'bg-gray-400'
            }`} />
            <span>{autoRefresh ? 'Live' : 'Static'}</span>
          </div>
        </div>
      </div>
      {/* Data Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Validation
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Timestamp
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Source
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Metric Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Value
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Labels
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {metrics?.length > 0 ? (
                metrics?.map((metric, index) => (
                  <tr key={`${metric?.id}-${index}`} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getValidationIcon(metric)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatTimestamp(metric?.timestamp)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div>
                        <div className="font-medium">
                          {metric?.telemetry_data_sources?.name || 'Unknown'}
                        </div>
                        <div className="text-xs text-gray-500">
                          {metric?.telemetry_data_sources?.source_type}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                      {metric?.metric_name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                        {metric?.metric_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                      {formatValue(metric?.value, metric?.metric_type)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-xs">
                      {metric?.labels && Object.keys(metric?.labels)?.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(metric?.labels)?.map(([key, value]) => (
                            <span
                              key={key}
                              className="inline-flex items-center px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded"
                            >
                              <span className="font-medium">{key}:</span>
                              <span className="ml-1">{value}</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">No labels</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="text-gray-500">
                      {loading ? (
                        <div className="flex items-center justify-center">
                          <RefreshCw className="w-5 h-5 animate-spin mr-2" />
                          Loading metrics...
                        </div>
                      ) : (
                        <div>
                          <Database className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                          <h3 className="text-lg font-medium text-gray-900 mb-2">No data available</h3>
                          <p className="text-gray-600">
                            No metrics found for the selected filters. 
                            Try adjusting your data source or time range.
                          </p>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* Validation Summary */}
      {Object.keys(validationStatus)?.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Data Quality Summary</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(validationStatus)?.map(([key, validation]) => (
              <div key={key} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-2">
                  {validation?.valid ? (
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-500" />
                  )}
                  <span className="text-sm font-medium text-gray-900">
                    {validation?.count} data points
                  </span>
                </div>
                {validation?.issues?.length > 0 && (
                  <span className="text-xs text-red-600">
                    {validation?.issues?.join(', ')}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default RealTimeDataPreview;