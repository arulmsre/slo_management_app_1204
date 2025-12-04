import React, { useState, useEffect } from 'react';
import { X, Wifi, CheckCircle, AlertCircle, Clock, Zap } from 'lucide-react';
import { telemetryService } from '../../../services/telemetryService';
import Button from '../../../components/ui/Button';

const ConnectionTestModal = ({ dataSource, onClose }) => {
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);
  const [testHistory, setTestHistory] = useState([]);

  useEffect(() => {
    if (dataSource) {
      runConnectionTest();
    }
  }, [dataSource]);

  const runConnectionTest = async () => {
    if (!dataSource) return;

    setTesting(true);
    const startTime = Date.now();

    try {
      const result = await telemetryService?.testDataSourceConnection(dataSource);
      const endTime = Date.now();
      
      const testResult = {
        ...result,
        latency: endTime - startTime,
        timestamp: new Date()?.toISOString()
      };

      setTestResult(testResult);
      setTestHistory(prev => [testResult, ...prev?.slice(0, 4)]); // Keep last 5 results
    } catch (error) {
      const testResult = {
        success: false,
        status: 0,
        latency: Date.now() - startTime,
        message: error?.message || 'Connection test failed',
        timestamp: new Date()?.toISOString()
      };
      
      setTestResult(testResult);
      setTestHistory(prev => [testResult, ...prev?.slice(0, 4)]);
    } finally {
      setTesting(false);
    }
  };

  const getStatusIcon = (success) => {
    if (success) {
      return <CheckCircle className="w-8 h-8 text-green-500" />;
    } else {
      return <AlertCircle className="w-8 h-8 text-red-500" />;
    }
  };

  const getStatusColor = (success) => {
    return success 
      ? 'bg-green-50 border-green-200 text-green-800' :'bg-red-50 border-red-200 text-red-800';
  };

  const formatLatency = (latency) => {
    if (!latency) return 'N/A';
    return `${latency}ms`;
  };

  const getLatencyColor = (latency) => {
    if (!latency) return 'text-gray-600';
    if (latency < 100) return 'text-green-600';
    if (latency < 500) return 'text-yellow-600';
    return 'text-red-600';
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp)?.toLocaleTimeString();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <Wifi className="w-6 h-6 text-blue-500" />
            <h2 className="text-xl font-semibold text-gray-900">
              Connection Test - {dataSource?.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Data Source Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-medium text-gray-900 mb-3">Connection Details</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-700">Endpoint:</span>
                <span className="ml-2 text-gray-600">{dataSource?.endpoint_url}</span>
              </div>
              <div>
                <span className="font-medium text-gray-700">Protocol:</span>
                <span className="ml-2 text-gray-600">{dataSource?.protocol}</span>
              </div>
              <div>
                <span className="font-medium text-gray-700">Type:</span>
                <span className="ml-2 text-gray-600">{dataSource?.source_type}</span>
              </div>
              <div>
                <span className="font-medium text-gray-700">Auth Method:</span>
                <span className="ml-2 text-gray-600">{dataSource?.auth_method}</span>
              </div>
            </div>
          </div>

          {/* Current Test Result */}
          {testing ? (
            <div className="text-center py-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                <Wifi className="w-8 h-8 text-blue-500 animate-pulse" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Testing Connection...</h3>
              <p className="text-gray-600">
                Attempting to connect to {dataSource?.endpoint_url}
              </p>
            </div>
          ) : testResult ? (
            <div className={`rounded-lg border-2 p-6 ${getStatusColor(testResult?.success)}`}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  {getStatusIcon(testResult?.success)}
                  <div>
                    <h3 className="text-lg font-semibold">
                      {testResult?.success ? 'Connection Successful' : 'Connection Failed'}
                    </h3>
                    <p className="text-sm opacity-75">
                      {testResult?.message}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={runConnectionTest}
                  disabled={testing}
                >
                  Test Again
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold">
                    {testResult?.status || 'N/A'}
                  </div>
                  <div className="text-sm opacity-75">HTTP Status</div>
                </div>
                <div>
                  <div className={`text-2xl font-bold ${getLatencyColor(testResult?.latency)}`}>
                    {formatLatency(testResult?.latency)}
                  </div>
                  <div className="text-sm opacity-75">Response Time</div>
                </div>
                <div>
                  <div className="text-2xl font-bold">
                    {formatTimestamp(testResult?.timestamp)}
                  </div>
                  <div className="text-sm opacity-75">Test Time</div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Test History */}
          {testHistory?.length > 0 && (
            <div>
              <h3 className="font-medium text-gray-900 mb-3">Recent Test History</h3>
              <div className="space-y-2">
                {testHistory?.map((test, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      {test?.success ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-500" />
                      )}
                      <span className="text-sm text-gray-900">
                        {formatTimestamp(test?.timestamp)}
                      </span>
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span>Status: {test?.status}</span>
                      <span className={getLatencyColor(test?.latency)}>
                        {formatLatency(test?.latency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Connection Tips */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-medium text-blue-900 mb-2">Connection Tips</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Ensure the endpoint URL is accessible from your network</li>
              <li>• Verify authentication credentials are correct and have required permissions</li>
              <li>• Check if the service is running and accepting connections on the specified port</li>
              <li>• For Prometheus: ensure /metrics endpoint is available</li>
              <li>• For API endpoints: verify the API version and authentication method</li>
            </ul>
          </div>

          {/* Additional Diagnostics */}
          {testResult && !testResult?.success && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-medium text-yellow-900 mb-2">Troubleshooting</h3>
              <div className="text-sm text-yellow-800 space-y-2">
                {testResult?.status === 0 && (
                  <p>• Network error: Check if the URL is reachable and not blocked by firewall</p>
                )}
                {testResult?.status === 401 && (
                  <p>• Authentication failed: Verify your credentials and permissions</p>
                )}
                {testResult?.status === 403 && (
                  <p>• Access forbidden: Check if your account has access to this resource</p>
                )}
                {testResult?.status === 404 && (
                  <p>• Endpoint not found: Verify the URL path and API version</p>
                )}
                {testResult?.status >= 500 && (
                  <p>• Server error: The remote service is experiencing issues</p>
                )}
                {testResult?.latency > 5000 && (
                  <p>• High latency detected: Consider checking network connectivity</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200">
          <Button
            variant="outline"
            onClick={onClose}
          >
            Close
          </Button>
          <Button
            onClick={runConnectionTest}
            disabled={testing}
          >
            {testing ? (
              <>
                <Clock className="w-4 h-4 mr-2 animate-spin" />
                Testing...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                Run Test
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ConnectionTestModal;