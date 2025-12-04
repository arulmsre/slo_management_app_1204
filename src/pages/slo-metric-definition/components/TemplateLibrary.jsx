import React, { useState } from 'react';
import { X, Search, Database, Zap, TrendingUp, Activity, CheckCircle, Copy } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

const TemplateLibrary = ({ onClose, onSelectTemplate }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [complexityFilter, setComplexityFilter] = useState('all');

  const templates = [
    {
      id: 'api-availability',
      name: 'API Availability SLO',
      description: 'Measures the percentage of successful HTTP requests over time',
      category: 'availability',
      complexity: 'simple',
      metric_query: 'sum(rate(http_requests_total{status!~"5.."}[5m])) / sum(rate(http_requests_total[5m]))',
      data_sources: ['prometheus'],
      aggregation_function: 'avg',
      time_window_minutes: 60,
      threshold_value: 0.995,
      comparison_operator: 'gte',
      tags: ['http', 'availability', 'prometheus'],
      icon: CheckCircle
    },
    {
      id: 'response-time-p95',
      name: 'Response Time P95 SLO',
      description: '95th percentile response time for critical endpoints',
      category: 'latency',
      complexity: 'intermediate',
      metric_query: 'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))',
      data_sources: ['prometheus'],
      aggregation_function: 'p95',
      time_window_minutes: 30,
      threshold_value: 0.200,
      comparison_operator: 'lte',
      tags: ['latency', 'p95', 'histogram'],
      icon: TrendingUp
    },
    {
      id: 'error-rate',
      name: 'Error Rate SLO',
      description: 'Percentage of requests that result in errors (4xx, 5xx)',
      category: 'errors',
      complexity: 'simple',
      metric_query: 'sum(rate(http_requests_total{status=~"4..|5.."}[5m])) / sum(rate(http_requests_total[5m]))',
      data_sources: ['prometheus'],
      aggregation_function: 'avg',
      time_window_minutes: 60,
      threshold_value: 0.01,
      comparison_operator: 'lte',
      tags: ['errors', 'http', 'rate'],
      icon: Activity
    },
    {
      id: 'throughput',
      name: 'Throughput SLO',
      description: 'Minimum requests per second the service should handle',
      category: 'throughput',
      complexity: 'simple',
      metric_query: 'sum(rate(http_requests_total[5m]))',
      data_sources: ['prometheus'],
      aggregation_function: 'avg',
      time_window_minutes: 60,
      threshold_value: 100,
      comparison_operator: 'gte',
      tags: ['throughput', 'rate', 'capacity'],
      icon: Zap
    },
    {
      id: 'database-availability',
      name: 'Database Availability SLO',
      description: 'Database connection success rate and query response',
      category: 'availability',
      complexity: 'intermediate',
      metric_query: 'avg(up{job="database"}) * avg(rate(db_queries_success_total[5m])) / avg(rate(db_queries_total[5m]))',
      data_sources: ['prometheus'],
      aggregation_function: 'avg',
      time_window_minutes: 60,
      threshold_value: 0.999,
      comparison_operator: 'gte',
      tags: ['database', 'availability', 'composite'],
      icon: Database
    },
    {
      id: 'cpu-utilization',
      name: 'CPU Utilization SLO',
      description: 'Maximum CPU usage threshold for service health',
      category: 'resource',
      complexity: 'simple',
      metric_query: 'avg(100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100))',
      data_sources: ['prometheus'],
      aggregation_function: 'avg',
      time_window_minutes: 30,
      threshold_value: 80,
      comparison_operator: 'lte',
      tags: ['cpu', 'resource', 'infrastructure'],
      icon: TrendingUp
    },
    {
      id: 'memory-utilization',
      name: 'Memory Utilization SLO',
      description: 'Memory usage should stay below critical threshold',
      category: 'resource',
      complexity: 'simple',
      metric_query: '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100',
      data_sources: ['prometheus'],
      aggregation_function: 'avg',
      time_window_minutes: 30,
      threshold_value: 85,
      comparison_operator: 'lte',
      tags: ['memory', 'resource', 'infrastructure'],
      icon: Database
    },
    {
      id: 'custom-business-metric',
      name: 'Custom Business Metric SLO',
      description: 'Template for business-specific KPIs and metrics',
      category: 'business',
      complexity: 'advanced',
      metric_query: 'sum(rate(business_transactions_success_total[5m])) / sum(rate(business_transactions_total[5m]))',
      data_sources: ['prometheus', 'custom'],
      aggregation_function: 'avg',
      time_window_minutes: 120,
      threshold_value: 0.98,
      comparison_operator: 'gte',
      tags: ['business', 'kpi', 'custom'],
      icon: Activity
    }
  ];

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'availability', label: 'Availability' },
    { value: 'latency', label: 'Latency' },
    { value: 'errors', label: 'Errors' },
    { value: 'throughput', label: 'Throughput' },
    { value: 'resource', label: 'Resource Usage' },
    { value: 'business', label: 'Business Metrics' }
  ];

  const complexityLevels = [
    { value: 'all', label: 'All Levels' },
    { value: 'simple', label: 'Simple' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'advanced', label: 'Advanced' }
  ];

  const filteredTemplates = templates?.filter(template => {
    const matchesSearch = template?.name?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
                         template?.description?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
                         template?.tags?.some(tag => tag?.toLowerCase()?.includes(searchTerm?.toLowerCase()));
    const matchesCategory = categoryFilter === 'all' || template?.category === categoryFilter;
    const matchesComplexity = complexityFilter === 'all' || template?.complexity === complexityFilter;
    
    return matchesSearch && matchesCategory && matchesComplexity;
  });

  const getComplexityColor = (complexity) => {
    switch (complexity) {
      case 'simple':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'intermediate':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'advanced':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getCategoryColor = (category) => {
    const colors = {
      availability: 'bg-blue-100 text-blue-800',
      latency: 'bg-purple-100 text-purple-800',
      errors: 'bg-red-100 text-red-800',
      throughput: 'bg-green-100 text-green-800',
      resource: 'bg-orange-100 text-orange-800',
      business: 'bg-indigo-100 text-indigo-800'
    };
    return colors?.[category] || 'bg-gray-100 text-gray-800';
  };

  const handleUseTemplate = (template) => {
    onSelectTemplate({
      ...template,
      data_sources: JSON.stringify(template?.data_sources)
    });
  };

  const copyQuery = (query) => {
    navigator.clipboard?.writeText(query);
    // You could add a toast notification here
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <Database className="w-6 h-6 text-blue-500" />
            <h2 className="text-xl font-semibold text-gray-900">SLO Template Library</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                type="text"
                placeholder="Search templates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e?.target?.value)}
                icon={Search}
              />
            </div>
            <div className="flex gap-2">
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e?.target?.value)}
                className="min-w-40"
              >
                {categories?.map(category => (
                  <option key={category?.value} value={category?.value}>
                    {category?.label}
                  </option>
                ))}
              </Select>
              <Select
                value={complexityFilter}
                onChange={(e) => setComplexityFilter(e?.target?.value)}
                className="min-w-32"
              >
                {complexityLevels?.map(level => (
                  <option key={level?.value} value={level?.value}>
                    {level?.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {/* Templates Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredTemplates?.map((template) => {
              const IconComponent = template?.icon;
              return (
                <div key={template?.id} className="bg-gray-50 rounded-lg border border-gray-200 p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-white rounded-lg">
                        <IconComponent className="w-6 h-6 text-blue-500" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {template?.name}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                          {template?.description}
                        </p>
                      </div>
                    </div>
                  </div>
                  {/* Tags and Metadata */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded border ${getCategoryColor(template?.category)}`}>
                        {template?.category}
                      </span>
                      <span className={`px-2 py-1 text-xs font-medium rounded border ${getComplexityColor(template?.complexity)}`}>
                        {template?.complexity}
                      </span>
                    </div>
                  </div>
                  {/* Query Preview */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium text-gray-700">Query</h4>
                      <button
                        onClick={() => copyQuery(template?.metric_query)}
                        className="text-gray-400 hover:text-gray-600"
                        title="Copy query"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="bg-white rounded border border-gray-200 p-3 overflow-x-auto">
                      <code className="text-xs text-gray-700 font-mono">
                        {template?.metric_query}
                      </code>
                    </div>
                  </div>
                  {/* Configuration Details */}
                  <div className="grid grid-cols-2 gap-3 text-xs text-gray-600 mb-4">
                    <div>
                      <span className="font-medium">Aggregation:</span>
                      <span className="ml-1">{template?.aggregation_function}</span>
                    </div>
                    <div>
                      <span className="font-medium">Window:</span>
                      <span className="ml-1">{template?.time_window_minutes}m</span>
                    </div>
                    <div>
                      <span className="font-medium">Threshold:</span>
                      <span className="ml-1">
                        {template?.comparison_operator === 'gte' ? '≥' : 
                         template?.comparison_operator === 'lte' ? '≤' : 
                         template?.comparison_operator} {template?.threshold_value}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium">Sources:</span>
                      <span className="ml-1">{template?.data_sources?.join(', ')}</span>
                    </div>
                  </div>
                  {/* Tags */}
                  <div className="mb-4">
                    <div className="flex flex-wrap gap-1">
                      {template?.tags?.map(tag => (
                        <span
                          key={tag}
                          className="inline-flex items-center px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  {/* Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                    <div className="text-xs text-gray-500">
                      Ready to customize
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleUseTemplate(template)}
                    >
                      Use Template
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredTemplates?.length === 0 && (
            <div className="text-center py-12">
              <Database className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No templates found</h3>
              <p className="text-gray-600 mb-4">
                Try adjusting your search terms or filters
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm('');
                  setCategoryFilter('all');
                  setComplexityFilter('all');
                }}
              >
                Clear Filters
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-sm text-gray-600">
            {filteredTemplates?.length} templates available
          </div>
          <Button variant="outline" onClick={onClose}>
            Close Library
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TemplateLibrary;