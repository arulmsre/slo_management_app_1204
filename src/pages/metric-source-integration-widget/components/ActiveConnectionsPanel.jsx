import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, AlertCircle, CheckCircle, Settings, Trash2, Play, Download, Clock, TrendingUp } from 'lucide-react';
import Button from '../../../components/ui/Button';

const ActiveConnectionsPanel = ({ 
  sources, 
  connectionStatuses, 
  onTestConnection, 
  onUpdateSource, 
  onDeleteSource,
  onEditSource 
}) => {
  const [expandedSource, setExpandedSource] = useState(null);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-500" />;
      default:
        return <Activity className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      active: 'bg-green-100 text-green-800',
      error: 'bg-red-100 text-red-800',
      pending: 'bg-yellow-100 text-yellow-800',
      inactive: 'bg-gray-100 text-gray-800'
    };
    
    return `px-2 py-1 text-xs font-medium rounded-full ${badges?.[status] || badges?.inactive}`;
  };

  const formatDataRate = (rate) => {
    if (rate >= 1000) {
      return `${(rate / 1000)?.toFixed(1)}K`;
    }
    return rate?.toString() || '0';
  };

  const formatLastCheck = (timestamp) => {
    if (!timestamp) return 'Never';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date?.toLocaleDateString();
  };

  const toggleSourceExpansion = (sourceId) => {
    setExpandedSource(expandedSource === sourceId ? null : sourceId);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">Active Connections</h2>
        <p className="text-sm text-gray-600 mt-1">
          Real-time status of your telemetry data source connections
        </p>
      </div>
      <div className="divide-y divide-gray-200">
        {sources?.map((source) => {
          const status = connectionStatuses?.[source?.id] || {};
          const isExpanded = expandedSource === source?.id;
          
          return (
            <motion.div
              key={source?.id}
              layout
              className="p-6 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-4 flex-1">
                  <div className="flex-shrink-0">
                    {getStatusIcon(status?.status)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-sm font-medium text-gray-900 truncate">
                        {source?.name}
                      </h3>
                      <span className={getStatusBadge(status?.status)}>
                        {status?.status || 'Unknown'}
                      </span>
                      <span className="text-xs text-gray-500 uppercase">
                        {source?.provider}
                      </span>
                    </div>
                    
                    <p className="text-xs text-gray-500 mb-3 truncate">
                      {source?.endpointUrl}
                    </p>
                    
                    {/* Connection Metrics */}
                    <div className="grid grid-cols-3 gap-4 text-xs">
                      <div>
                        <div className="text-gray-500">Data Flow</div>
                        <div className="font-medium text-gray-900 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          {formatDataRate(status?.dataFlowRate)}/min
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-500">Last Check</div>
                        <div className="font-medium text-gray-900">
                          {formatLastCheck(status?.lastCheck)}
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-500">Health</div>
                        <div className="font-medium text-gray-900 capitalize">
                          {status?.health || 'Unknown'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center space-x-2 ml-4">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onTestConnection(source)}
                    className="flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    Test
                  </Button>
                  
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onEditSource(source)}
                    className="flex items-center gap-1"
                  >
                    <Settings className="w-3 h-3" />
                    Edit
                  </Button>
                  
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => toggleSourceExpansion(source?.id)}
                    className="flex items-center gap-1"
                  >
                    <Download className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    {isExpanded ? 'Less' : 'More'}
                  </Button>
                  
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onDeleteSource(source?.id)}
                    className="text-red-600 hover:text-red-700 flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete
                  </Button>
                </div>
              </div>
              {/* Expanded Details */}
              {isExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-6 pt-6 border-t border-gray-200"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Configuration Details */}
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-3">Configuration</h4>
                      <dl className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <dt className="text-gray-500">Protocol:</dt>
                          <dd className="text-gray-900 font-medium uppercase">{source?.protocol}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">Auth Method:</dt>
                          <dd className="text-gray-900 font-medium">{source?.authMethod || 'None'}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">Source Type:</dt>
                          <dd className="text-gray-900 font-medium capitalize">{source?.sourceType}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">Retention:</dt>
                          <dd className="text-gray-900 font-medium">{source?.retentionDays} days</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-gray-500">Sampling Rate:</dt>
                          <dd className="text-gray-900 font-medium">{(source?.samplingRate * 100)?.toFixed(0)}%</dd>
                        </div>
                      </dl>
                    </div>

                    {/* Connection Test Results */}
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-3">Last Test Result</h4>
                      {status?.testResult ? (
                        <div className="space-y-2">
                          <div className={`p-3 rounded-lg text-xs ${
                            status?.testResult?.success 
                              ? 'bg-green-50 text-green-700' :'bg-red-50 text-red-700'
                          }`}>
                            {status?.testResult?.message}
                          </div>
                          {status?.testResult?.latency && (
                            <div className="text-xs text-gray-500">
                              Response time: {status?.testResult?.latency}ms
                            </div>
                          )}
                          {status?.testResult?.data && status?.testResult?.data?.data && (
                            <div className="text-xs text-gray-500">
                              Data points: {status?.testResult?.data?.data?.result?.length || 0}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-gray-500 italic">
                          No test results available
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Advanced Configuration */}
                  {source?.configuration && Object.keys(source?.configuration)?.length > 0 && (
                    <div className="mt-6 pt-6 border-t border-gray-200">
                      <h4 className="text-sm font-medium text-gray-900 mb-3">Advanced Settings</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                        {source?.configuration?.timeout && (
                          <div>
                            <div className="text-gray-500">Timeout</div>
                            <div className="font-medium text-gray-900">{source?.configuration?.timeout}s</div>
                          </div>
                        )}
                        {source?.configuration?.retryAttempts && (
                          <div>
                            <div className="text-gray-500">Retries</div>
                            <div className="font-medium text-gray-900">{source?.configuration?.retryAttempts}</div>
                          </div>
                        )}
                        {source?.configuration?.rateLimit && (
                          <div>
                            <div className="text-gray-500">Rate Limit</div>
                            <div className="font-medium text-gray-900">{source?.configuration?.rateLimit}/min</div>
                          </div>
                        )}
                        {source?.configuration?.port && (
                          <div>
                            <div className="text-gray-500">Port</div>
                            <div className="font-medium text-gray-900">{source?.configuration?.port}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>
      {sources?.length === 0 && (
        <div className="p-12 text-center">
          <Activity className="w-8 h-8 text-gray-400 mx-auto mb-4" />
          <h3 className="text-sm font-medium text-gray-900 mb-2">No connections found</h3>
          <p className="text-xs text-gray-500">
            Connections matching your current filter will appear here
          </p>
        </div>
      )}
    </div>
  );
};

export default ActiveConnectionsPanel;