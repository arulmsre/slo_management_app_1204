import React from 'react';
import { CheckCircle, AlertCircle, AlertTriangle, Info, TrendingUp, Database } from 'lucide-react';

const MetricValidationResults = ({ results, className = '' }) => {
  if (!results) return null;

  const getStatusIcon = () => {
    if (results?.valid) {
      return <CheckCircle className="w-5 h-5 text-green-500" />;
    } else {
      return <AlertCircle className="w-5 h-5 text-red-500" />;
    }
  };

  const getStatusColor = () => {
    return results?.valid 
      ? 'bg-green-50 border-green-200' :'bg-red-50 border-red-200';
  };

  const getStatusTextColor = () => {
    return results?.valid 
      ? 'text-green-900' :'text-red-900';
  };

  const formatDataCoverage = (coverage) => {
    if (typeof coverage !== 'number') return 'N/A';
    return `${(coverage * 100)?.toFixed(1)}%`;
  };

  const formatResultCount = (count) => {
    if (typeof count !== 'number') return 'N/A';
    return count?.toLocaleString();
  };

  const getCoverageColor = (coverage) => {
    if (typeof coverage !== 'number') return 'text-gray-600';
    if (coverage >= 0.9) return 'text-green-600';
    if (coverage >= 0.7) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className={`rounded-lg border-2 p-4 ${getStatusColor()} ${className}`}>
      <div className="flex items-start space-x-3">
        {getStatusIcon()}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-3">
            <h4 className={`font-medium ${getStatusTextColor()}`}>
              Validation {results?.valid ? 'Passed' : 'Failed'}
            </h4>
            <div className="text-xs text-gray-500">
              {new Date()?.toLocaleTimeString()}
            </div>
          </div>

          {/* Validation Errors */}
          {results?.syntax_errors && results?.syntax_errors?.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center space-x-2 mb-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <h5 className="text-sm font-medium text-red-800">
                  Syntax Errors ({results?.syntax_errors?.length})
                </h5>
              </div>
              <ul className="space-y-1">
                {results?.syntax_errors?.map((error, index) => (
                  <li key={index} className="text-sm text-red-700 flex items-start space-x-2">
                    <span className="text-red-400 mt-1">•</span>
                    <span>{error}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Validation Warnings */}
          {results?.warnings && results?.warnings?.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center space-x-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-yellow-500" />
                <h5 className="text-sm font-medium text-yellow-800">
                  Warnings ({results?.warnings?.length})
                </h5>
              </div>
              <ul className="space-y-1">
                {results?.warnings?.map((warning, index) => (
                  <li key={index} className="text-sm text-yellow-700 flex items-start space-x-2">
                    <span className="text-yellow-400 mt-1">•</span>
                    <span>{warning}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Success Metrics */}
          {results?.valid && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center space-x-3">
                <div className="flex items-center justify-center w-8 h-8 bg-green-100 rounded-lg">
                  <TrendingUp className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <div className="text-sm font-medium text-green-900">
                    Estimated Results
                  </div>
                  <div className="text-lg font-bold text-green-800">
                    {formatResultCount(results?.estimated_result_count)}
                  </div>
                  <div className="text-xs text-green-700">
                    data points expected
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div className="flex items-center justify-center w-8 h-8 bg-blue-100 rounded-lg">
                  <Database className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium text-blue-900">
                    Data Coverage
                  </div>
                  <div className={`text-lg font-bold ${getCoverageColor(results?.data_coverage)}`}>
                    {formatDataCoverage(results?.data_coverage)}
                  </div>
                  <div className="text-xs text-blue-700">
                    of available data
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Additional Information */}
          {results?.info && results?.info?.length > 0 && (
            <div className="mt-3">
              <div className="flex items-center space-x-2 mb-2">
                <Info className="w-4 h-4 text-blue-500" />
                <h5 className="text-sm font-medium text-blue-800">
                  Additional Information
                </h5>
              </div>
              <ul className="space-y-1">
                {results?.info?.map((item, index) => (
                  <li key={index} className="text-sm text-blue-700 flex items-start space-x-2">
                    <span className="text-blue-400 mt-1">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Performance Metrics */}
          {results?.performance && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {results?.performance?.execution_time && (
                  <div>
                    <span className="font-medium text-gray-700">Execution Time:</span>
                    <span className="ml-1 text-gray-600">
                      {results?.performance?.execution_time}ms
                    </span>
                  </div>
                )}
                {results?.performance?.memory_usage && (
                  <div>
                    <span className="font-medium text-gray-700">Memory:</span>
                    <span className="ml-1 text-gray-600">
                      {results?.performance?.memory_usage}MB
                    </span>
                  </div>
                )}
                {results?.performance?.data_scanned && (
                  <div>
                    <span className="font-medium text-gray-700">Data Scanned:</span>
                    <span className="ml-1 text-gray-600">
                      {results?.performance?.data_scanned}
                    </span>
                  </div>
                )}
                {results?.performance?.query_complexity && (
                  <div>
                    <span className="font-medium text-gray-700">Complexity:</span>
                    <span className="ml-1 text-gray-600">
                      {results?.performance?.query_complexity}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {results?.recommendations && results?.recommendations?.length > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <div className="flex items-center space-x-2 mb-2">
                <Info className="w-4 h-4 text-indigo-500" />
                <h5 className="text-sm font-medium text-indigo-800">
                  Recommendations
                </h5>
              </div>
              <ul className="space-y-1">
                {results?.recommendations?.map((recommendation, index) => (
                  <li key={index} className="text-sm text-indigo-700 flex items-start space-x-2">
                    <span className="text-indigo-400 mt-1">•</span>
                    <span>{recommendation}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MetricValidationResults;