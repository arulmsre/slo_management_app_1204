import React, { useState } from 'react';
import { Play, Pause, Settings, AlertTriangle, CheckCircle, Clock, TrendingUp, AlertCircle } from 'lucide-react';
import Button from '../../../components/ui/Button';

const IngestionPipelineCard = ({ pipeline, onToggle, onRefresh }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'critical':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'critical':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatLastRun = (timestamp) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMinutes = Math.floor((now - date) / (1000 * 60));
    
    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)}h ago`;
    return date?.toLocaleDateString();
  };

  const calculateSuccessRate = () => {
    const total = (pipeline?.success_count || 0) + (pipeline?.error_count || 0);
    if (total === 0) return 0;
    return ((pipeline?.success_count || 0) / total * 100)?.toFixed(1);
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3">
            {getStatusIcon(pipeline?.status)}
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {pipeline?.name || 'Unnamed Pipeline'}
              </h3>
              <p className="text-sm text-gray-600">
                {pipeline?.telemetry_data_sources?.name || 'Unknown Source'} • 
                {pipeline?.telemetry_data_sources?.source_type || 'Unknown Type'}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className={`px-3 py-1 text-sm font-medium rounded-full border ${getStatusColor(pipeline?.status)}`}>
              {pipeline?.status || 'unknown'}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onToggle?.(pipeline?.id, pipeline?.status)}
            >
              {pipeline?.status === 'healthy' ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Pipeline Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {pipeline?.success_count || 0}
            </div>
            <div className="text-xs text-gray-500">Successful Runs</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-600">
              {pipeline?.error_count || 0}
            </div>
            <div className="text-xs text-gray-500">Failed Runs</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {calculateSuccessRate()}%
            </div>
            <div className="text-xs text-gray-500">Success Rate</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {pipeline?.run_interval_minutes || 0}m
            </div>
            <div className="text-xs text-gray-500">Interval</div>
          </div>
        </div>

        {/* Pipeline Status Info */}
        <div className="flex items-center justify-between text-sm text-gray-600 mb-4">
          <div className="flex items-center space-x-4">
            <span>
              <strong>Last Run:</strong> {formatLastRun(pipeline?.last_run_at)}
            </span>
            <span>
              <strong>Endpoint:</strong> {pipeline?.telemetry_data_sources?.endpoint_url || 'N/A'}
            </span>
          </div>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            {isExpanded ? 'Show Less' : 'Show More'}
          </button>
        </div>

        {/* Expanded Details */}
        {isExpanded && (
          <div className="border-t border-gray-200 pt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Data Source Details</h4>
                <div className="space-y-1 text-sm text-gray-600">
                  <div><strong>Type:</strong> {pipeline?.telemetry_data_sources?.source_type}</div>
                  <div><strong>Protocol:</strong> {pipeline?.telemetry_data_sources?.protocol}</div>
                  <div><strong>Status:</strong> {pipeline?.telemetry_data_sources?.status}</div>
                </div>
              </div>
              
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Transformation Rules</h4>
                <div className="space-y-1 text-sm text-gray-600">
                  {pipeline?.data_transformation_rules?.length > 0 ? (
                    pipeline?.data_transformation_rules?.map((rule) => (
                      <div key={rule?.id} className="flex items-center space-x-2">
                        <div className={`w-2 h-2 rounded-full ${rule?.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
                        <span>{rule?.rule_name}</span>
                        <span className="text-xs text-gray-400">({rule?.rule_type})</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-gray-400">No transformation rules configured</div>
                  )}
                </div>
              </div>
            </div>

            {/* Transformation Rules Configuration */}
            {pipeline?.transformation_rules && (
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Pipeline Configuration</h4>
                <div className="bg-gray-50 rounded-lg p-3">
                  <pre className="text-xs text-gray-700 overflow-x-auto">
                    {JSON.stringify(pipeline?.transformation_rules, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-100">
              <div className="flex space-x-2">
                <Button size="sm" variant="outline">
                  <Settings className="w-4 h-4 mr-1" />
                  Configure
                </Button>
                <Button size="sm" variant="outline">
                  <TrendingUp className="w-4 h-4 mr-1" />
                  View Metrics
                </Button>
              </div>
              <div className="text-xs text-gray-500">
                Next run in {Math.max(0, pipeline?.run_interval_minutes || 5)} minutes
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default IngestionPipelineCard;