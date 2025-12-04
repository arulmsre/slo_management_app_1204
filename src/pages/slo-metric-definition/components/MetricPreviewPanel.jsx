import React, { useState, useEffect } from 'react';
import { X, TrendingUp, BarChart3, Activity, AlertCircle, CheckCircle } from 'lucide-react';

import Button from '../../../components/ui/Button';

const MetricPreviewPanel = ({ query, dataSources, onClose }) => {
  const [previewData, setPreviewData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statistics, setStatistics] = useState({});

  useEffect(() => {
    loadPreviewData();
  }, [query, dataSources]);

  const loadPreviewData = async () => {
    if (!query?.trim()) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Simulate metric calculation preview
      const mockData = generateMockPreviewData(query);
      setPreviewData(mockData);
      setStatistics(calculateStatistics(mockData));
    } catch (err) {
      setError(err?.message || 'Failed to load preview data');
    } finally {
      setLoading(false);
    }
  };

  const generateMockPreviewData = (query) => {
    // Generate realistic mock data based on query type
    const dataPoints = [];
    const now = new Date();
    
    for (let i = 23; i >= 0; i--) {
      const timestamp = new Date(now.getTime() - i * 60 * 60 * 1000);
      let value;
      
      if (query?.includes('availability') || query?.includes('up')) {
        // Availability metrics (0-1)
        value = 0.95 + Math.random() * 0.05;
      } else if (query?.includes('latency') || query?.includes('duration')) {
        // Latency metrics (milliseconds)
        value = 50 + Math.random() * 200;
      } else if (query?.includes('error') || query?.includes('fail')) {
        // Error rate metrics (0-1)
        value = Math.random() * 0.1;
      } else if (query?.includes('rate') || query?.includes('requests')) {
        // Request rate metrics
        value = 100 + Math.random() * 900;
      } else {
        // Generic metric
        value = Math.random() * 100;
      }
      
      dataPoints?.push({
        timestamp: timestamp?.toISOString(),
        value: parseFloat(value?.toFixed(3)),
        labels: {
          query: query?.split('(')?.[0], // Extract base metric name
          source: 'preview'
        }
      });
    }
    
    return dataPoints;
  };

  const calculateStatistics = (data) => {
    if (data?.length === 0) return {};
    
    const values = data?.map(d => d?.value);
    const sum = values?.reduce((a, b) => a + b, 0);
    const avg = sum / values?.length;
    const sortedValues = [...values]?.sort((a, b) => a - b);
    
    return {
      count: values?.length,
      min: Math.min(...values),
      max: Math.max(...values),
      average: avg,
      median: sortedValues?.[Math.floor(sortedValues?.length / 2)],
      p95: sortedValues?.[Math.floor(sortedValues?.length * 0.95)],
      p99: sortedValues?.[Math.floor(sortedValues?.length * 0.99)],
      latest: values?.[values?.length - 1],
      trend: values?.[values?.length - 1] > values?.[0] ? 'up' : 'down'
    };
  };

  const formatValue = (value, metric) => {
    if (value === null || value === undefined) return 'N/A';
    
    if (metric && metric?.includes('duration')) {
      return `${value?.toFixed(3)}s`;
    } else if (metric && (metric?.includes('rate') || metric?.includes('percent'))) {
      return `${(value * 100)?.toFixed(2)}%`;
    } else if (value < 1) {
      return value?.toFixed(4);
    } else if (value < 100) {
      return value?.toFixed(2);
    } else {
      return Math.round(value)?.toLocaleString();
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp)?.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTrendIcon = (trend) => {
    return trend === 'up' ? (
      <TrendingUp className="w-4 h-4 text-green-500" />
    ) : (
      <BarChart3 className="w-4 h-4 text-red-500" />
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <Activity className="w-6 h-6 text-blue-500" />
            <h2 className="text-xl font-semibold text-gray-900">Metric Preview</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Query Display */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">Query</h3>
            <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
              <code className="text-sm text-gray-800 font-mono">{query}</code>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <Activity className="w-8 h-8 text-blue-500 animate-pulse mx-auto mb-4" />
              <p className="text-gray-600">Loading preview data...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Preview Error</h3>
              <p className="text-red-600 mb-4">{error}</p>
              <Button onClick={loadPreviewData}>Retry</Button>
            </div>
          ) : (
            <>
              {/* Statistics Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-blue-700">Latest Value</p>
                      <p className="text-lg font-bold text-blue-900">
                        {formatValue(statistics?.latest, query)}
                      </p>
                    </div>
                    {getTrendIcon(statistics?.trend)}
                  </div>
                </div>

                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-green-700">Average</p>
                      <p className="text-lg font-bold text-green-900">
                        {formatValue(statistics?.average, query)}
                      </p>
                    </div>
                    <BarChart3 className="w-4 h-4 text-green-500" />
                  </div>
                </div>

                <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-yellow-700">95th Percentile</p>
                      <p className="text-lg font-bold text-yellow-900">
                        {formatValue(statistics?.p95, query)}
                      </p>
                    </div>
                    <TrendingUp className="w-4 h-4 text-yellow-500" />
                  </div>
                </div>

                <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-purple-700">Data Points</p>
                      <p className="text-lg font-bold text-purple-900">
                        {statistics?.count}
                      </p>
                    </div>
                    <CheckCircle className="w-4 h-4 text-purple-500" />
                  </div>
                </div>
              </div>

              {/* Detailed Statistics */}
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-700 mb-3">Statistical Summary</h3>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Minimum:</span>
                      <span className="font-mono">{formatValue(statistics?.min, query)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Maximum:</span>
                      <span className="font-mono">{formatValue(statistics?.max, query)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Median:</span>
                      <span className="font-mono">{formatValue(statistics?.median, query)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">99th Percentile:</span>
                      <span className="font-mono">{formatValue(statistics?.p99, query)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-700 mb-3">Data Quality</h3>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Coverage:</span>
                      <div className="flex items-center space-x-2">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <span className="font-mono">100%</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Missing Values:</span>
                      <span className="font-mono">0</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Time Range:</span>
                      <span className="font-mono">24h</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Frequency:</span>
                      <span className="font-mono">1h</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Data Table */}
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-3">Recent Data Points</h3>
                <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto max-h-64">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                            Timestamp
                          </th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                            Value
                          </th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                            Labels
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {previewData?.slice(-10)?.reverse()?.map((point, index) => (
                          <tr key={index} className="hover:bg-gray-50">
                            <td className="px-4 py-2 text-sm text-gray-900 font-mono">
                              {formatTimestamp(point?.timestamp)}
                            </td>
                            <td className="px-4 py-2 text-sm text-gray-900 font-mono">
                              {formatValue(point?.value, query)}
                            </td>
                            <td className="px-4 py-2 text-sm text-gray-600">
                              {Object.entries(point?.labels)?.map(([key, value]) => (
                                <span
                                  key={key}
                                  className="inline-flex items-center px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded mr-1"
                                >
                                  {key}={value}
                                </span>
                              ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Visual Chart Placeholder */}
              <div className="bg-gray-50 rounded-lg p-8 border border-gray-200">
                <div className="text-center">
                  <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Time Series Chart</h3>
                  <p className="text-gray-600">
                    Visual chart would display here showing the metric trend over time
                  </p>
                  <div className="mt-4 h-32 bg-gradient-to-r from-blue-100 to-blue-200 rounded-lg flex items-center justify-center">
                    <span className="text-blue-700 font-medium">Chart visualization placeholder</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200">
          <Button variant="outline" onClick={onClose}>
            Close Preview
          </Button>
          <Button onClick={loadPreviewData} disabled={loading}>
            <Activity className="w-4 h-4 mr-2" />
            Refresh Data
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MetricPreviewPanel;