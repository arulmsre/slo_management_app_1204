import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calculator, Database, Zap, Eye, Plus, Search, TrendingUp, CheckCircle } from 'lucide-react';
import { telemetryService } from '../../services/telemetryService';
import Header from '../../components/ui/Header';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import MetricQueryBuilder from './components/MetricQueryBuilder';

import TemplateLibrary from './components/TemplateLibrary';
import MetricValidationResults from './components/MetricValidationResults';

const SLOMetricDefinition = () => {
  const navigate = useNavigate();
  const [metricDefinitions, setMetricDefinitions] = useState([]);
  const [dataSources, setDataSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showQueryBuilder, setShowQueryBuilder] = useState(false);
  const [selectedDefinition, setSelectedDefinition] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showTemplates, setShowTemplates] = useState(false);
  const [validationResults, setValidationResults] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [definitions, sources] = await Promise.all([
        telemetryService?.getSLOMetricDefinitions(),
        telemetryService?.getDataSources()
      ]);
      setMetricDefinitions(definitions || []);
      setDataSources(sources || []);
    } catch (error) {
      console.error('Error loading SLO metric definitions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDefinition = () => {
    setSelectedDefinition(null);
    setShowQueryBuilder(true);
  };

  const handleEditDefinition = (definition) => {
    setSelectedDefinition(definition);
    setShowQueryBuilder(true);
  };

  const handleSaveDefinition = async (definitionData) => {
    try {
      if (selectedDefinition) {
        await telemetryService?.updateSLOMetricDefinition(selectedDefinition?.id, definitionData);
      } else {
        await telemetryService?.createSLOMetricDefinition(definitionData);
      }
      await loadData();
      setShowQueryBuilder(false);
    } catch (error) {
      console.error('Error saving metric definition:', error);
    }
  };

  const handleValidateMetric = async (query, dataSources) => {
    try {
      const result = await telemetryService?.validateMetricQuery(query, dataSources);
      setValidationResults(prev => ({
        ...prev,
        [query]: result
      }));
      return result;
    } catch (error) {
      console.error('Error validating metric:', error);
      return { valid: false, errors: [error?.message] };
    }
  };

  const filteredDefinitions = metricDefinitions?.filter(definition => {
    const matchesSearch = definition?.name?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
                         definition?.description?.toLowerCase()?.includes(searchTerm?.toLowerCase());
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'active' && definition?.is_active) ||
                         (statusFilter === 'inactive' && !definition?.is_active);
    return matchesSearch && matchesStatus;
  }) || [];

  const getAggregationFunctionLabel = (func) => {
    const labels = {
      'avg': 'Average',
      'sum': 'Sum',
      'min': 'Minimum',
      'max': 'Maximum',
      'count': 'Count',
      'p50': '50th Percentile',
      'p95': '95th Percentile',
      'p99': '99th Percentile'
    };
    return labels?.[func] || func;
  };

  const getComparisonOperatorLabel = (op) => {
    const labels = {
      'gte': '≥',
      'lte': '≤',
      'gt': '>',
      'lt': '<',
      'eq': '=',
      'ne': '≠'
    };
    return labels?.[op] || op;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="SLO Metric Definition" />
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Calculator className="w-8 h-8 text-blue-500 animate-pulse mx-auto mb-2" />
            <p className="text-gray-600">Loading metric definitions...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="SLO Metric Definition" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Metric Definitions</p>
                <p className="text-2xl font-bold text-gray-900">{metricDefinitions?.length || 0}</p>
              </div>
              <Calculator className="w-8 h-8 text-blue-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Metrics</p>
                <p className="text-2xl font-bold text-green-600">
                  {metricDefinitions?.filter(m => m?.is_active)?.length || 0}
                </p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Data Sources</p>
                <p className="text-2xl font-bold text-purple-600">{dataSources?.length || 0}</p>
              </div>
              <Database className="w-8 h-8 text-purple-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Time Window</p>
                <p className="text-2xl font-bold text-indigo-600">
                  {Math.round(
                    (metricDefinitions?.reduce((sum, m) => sum + (m?.time_window_minutes || 0), 0) || 0) / 
                    Math.max(metricDefinitions?.length || 1, 1)
                  )}m
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-indigo-500" />
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="p-6">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="flex flex-col sm:flex-row gap-4 flex-1">
                <div className="flex-1">
                  <Input
                    type="text"
                    placeholder="Search metric definitions..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e?.target?.value)}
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
                    <option value="inactive">Inactive</option>
                  </Select>
                </div>
              </div>
              
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowTemplates(true)}
                >
                  <Database className="w-4 h-4 mr-2" />
                  Templates
                </Button>
                <Button
                  onClick={handleCreateDefinition}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  New Metric
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Metric Definitions Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredDefinitions?.map((definition) => (
            <div key={definition?.id} className="bg-white rounded-lg border border-gray-200 shadow-sm">
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {definition?.name}
                      </h3>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        definition?.is_active 
                          ? 'bg-green-100 text-green-800 border border-green-200' :'bg-gray-100 text-gray-800 border border-gray-200'
                      }`}>
                        {definition?.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      {definition?.description || 'No description provided'}
                    </p>
                  </div>
                </div>

                {/* Metric Query */}
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Query</h4>
                  <div className="bg-gray-50 rounded-lg p-3 overflow-x-auto">
                    <code className="text-sm text-gray-800 font-mono">
                      {definition?.metric_query}
                    </code>
                  </div>
                </div>

                {/* Configuration Details */}
                <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Aggregation:</span>
                    <span className="ml-2 text-gray-600">
                      {getAggregationFunctionLabel(definition?.aggregation_function)}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Time Window:</span>
                    <span className="ml-2 text-gray-600">
                      {definition?.time_window_minutes}m
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Threshold:</span>
                    <span className="ml-2 text-gray-600">
                      {getComparisonOperatorLabel(definition?.comparison_operator)} {definition?.threshold_value}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Version:</span>
                    <span className="ml-2 text-gray-600">v{definition?.version}</span>
                  </div>
                </div>

                {/* Data Sources */}
                <div className="mb-4">
                  <span className="text-sm font-medium text-gray-700">Data Sources:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(() => {
                      try {
                        const sources = definition?.data_sources;
                        if (!sources) return [];
                        
                        // If it's already an array, use it
                        if (Array.isArray(sources)) {
                          return sources;
                        }
                        
                        // If it's a string that looks like JSON, try to parse it
                        if (typeof sources === 'string') {
                          // Handle single string values that aren't JSON
                          if (!sources?.startsWith('[') && !sources?.startsWith('{')) {
                            return [sources];
                          }
                          return JSON.parse(sources);
                        }
                        
                        return [];
                      } catch (error) {
                        console.warn('Invalid data_sources format:', definition?.data_sources);
                        // If parsing fails, treat as single string value
                        return definition?.data_sources ? [definition?.data_sources] : [];
                      }
                    })()?.map((source, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded"
                      >
                        {source}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <div className="text-xs text-gray-500">
                    Updated {new Date(definition.updated_at)?.toLocaleDateString()}
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleValidateMetric(definition?.metric_query, definition?.data_sources)}
                    >
                      <Zap className="w-4 h-4 mr-1" />
                      Validate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEditDefinition(definition)}
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                  </div>
                </div>

                {/* Validation Results */}
                {validationResults?.[definition?.metric_query] && (
                  <MetricValidationResults 
                    results={validationResults?.[definition?.metric_query]}
                    className="mt-4"
                  />
                )}
              </div>
            </div>
          ))}
        </div>

        {filteredDefinitions?.length === 0 && (
          <div className="text-center py-12">
            <Calculator className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No metric definitions found</h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || statusFilter !== 'all' ?'Try adjusting your filters' :'Create your first SLO metric definition to get started'}
            </p>
            <div className="flex justify-center space-x-3">
              <Button variant="outline" onClick={() => setShowTemplates(true)}>
                <Database className="w-4 h-4 mr-2" />
                Browse Templates
              </Button>
              <Button onClick={handleCreateDefinition}>
                <Plus className="w-4 h-4 mr-2" />
                Create Metric
              </Button>
            </div>
          </div>
        )}
      </div>
      {/* Modals */}
      {showQueryBuilder && (
        <MetricQueryBuilder
          definition={selectedDefinition}
          dataSources={dataSources}
          onSave={handleSaveDefinition}
          onClose={() => setShowQueryBuilder(false)}
          onValidate={handleValidateMetric}
        />
      )}
      {showTemplates && (
        <TemplateLibrary
          onClose={() => setShowTemplates(false)}
          onSelectTemplate={(template) => {
            setSelectedDefinition(template);
            setShowTemplates(false);
            setShowQueryBuilder(true);
          }}
        />
      )}
    </div>
  );
};

export default SLOMetricDefinition;