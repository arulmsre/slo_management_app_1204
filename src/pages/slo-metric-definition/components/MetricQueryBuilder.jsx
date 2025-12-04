import React, { useState, useEffect } from 'react';
import { X, Save, Play, Database, Calculator, Settings, Eye } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import MetricPreviewPanel from './MetricPreviewPanel';
import Icon from '../../../components/AppIcon';


const MetricQueryBuilder = ({ definition, dataSources, onSave, onClose, onValidate }) => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    metric_query: '',
    data_sources: [],
    aggregation_function: 'avg',
    time_window_minutes: 60,
    threshold_value: null,
    comparison_operator: 'gte',
    baseline_calculation: {},
    is_active: true
  });
  
  const [activeTab, setActiveTab] = useState('basic');
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [queryComponents, setQueryComponents] = useState({
    metric: '',
    filters: [],
    aggregation: 'avg',
    timeRange: '5m'
  });
  
  // NEW: Supabase-specific query state
  const [supabaseQuery, setSupabaseQuery] = useState({
    metricType: 'availability',
    serviceFilter: '',
    applicationFilter: '',
    timeWindow: 60,
    useSafeFunctions: true
  });

  useEffect(() => {
    if (definition) {
      setFormData({
        name: definition?.name || '',
        description: definition?.description || '',
        metric_query: definition?.metric_query || '',
        data_sources: JSON.parse(definition?.data_sources || '[]'),
        aggregation_function: definition?.aggregation_function || 'avg',
        time_window_minutes: definition?.time_window_minutes || 60,
        threshold_value: definition?.threshold_value || null,
        comparison_operator: definition?.comparison_operator || 'gte',
        baseline_calculation: definition?.baseline_calculation || {},
        is_active: definition?.is_active !== undefined ? definition?.is_active : true
      });
    }
  }, [definition]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleDataSourceToggle = (sourceId) => {
    setFormData(prev => ({
      ...prev,
      data_sources: prev?.data_sources?.includes(sourceId)
        ? prev?.data_sources?.filter(id => id !== sourceId)
        : [...prev?.data_sources, sourceId]
    }));
  };

  // NEW: Generate Supabase-specific queries
  const generateSupabaseQuery = () => {
    const { metricType, serviceFilter, applicationFilter, timeWindow, useSafeFunctions } = supabaseQuery;
    
    if (useSafeFunctions) {
      // Use safe wrapper functions
      switch (metricType) {
        case 'availability':
          return `SELECT calculate_dummy_logs_success_rate(
  ${serviceFilter ? `'${serviceFilter}'` : 'NULL'},
  ${applicationFilter ? `'${applicationFilter}'` : 'NULL'},
  ${timeWindow}
) as availability_percentage;`;
          
        case 'error_rate':
          return `SELECT calculate_dummy_logs_error_rate(
  ${serviceFilter ? `'${serviceFilter}'` : 'NULL'},
  ${applicationFilter ? `'${applicationFilter}'` : 'NULL'},
  ${timeWindow}
) as error_rate_percentage;`;
          
        case 'latency':
          return `SELECT calculate_dummy_logs_avg_response_time(
  ${serviceFilter ? `'${serviceFilter}'` : 'NULL'},
  ${applicationFilter ? `'${applicationFilter}'` : 'NULL'},
  ${timeWindow}
) as avg_response_time_ms;`;
          
        case 'comprehensive':
          return `SELECT * FROM calculate_dummy_logs_metrics(
  ${serviceFilter ? `'${serviceFilter}'` : 'NULL'},
  ${applicationFilter ? `'${applicationFilter}'` : 'NULL'}
);`;
          
        default:
          return `SELECT * FROM calculate_dummy_logs_metrics(NULL, NULL);`;
      }
    } else {
      // Generate raw SQL queries
      const conditions = [];
      if (serviceFilter) {
        conditions?.push(`("ServiceName" ILIKE '%${serviceFilter}%' OR "ApplicationName" ILIKE '%${serviceFilter}%')`);
      }
      if (applicationFilter) {
        conditions?.push(`"ApplicationName" ILIKE '%${applicationFilter}%'`);
      }
      
      const whereClause = conditions?.length > 0 ? `WHERE ${conditions?.join(' AND ')}` : '';
      
      switch (metricType) {
        case 'availability':
          return `SELECT 
  ROUND(
    (COUNT(*) FILTER (WHERE "ResponseCode" < 500) * 100.0 / COUNT(*))::numeric, 
    2
  ) as availability_percentage
FROM dummy_application_logs
${whereClause};`;
          
        case 'error_rate':
          return `SELECT 
  ROUND(
    (COUNT(*) FILTER (WHERE "ResponseCode" >= 500) * 100.0 / COUNT(*))::numeric, 
    2
  ) as error_rate_percentage
FROM dummy_application_logs
${whereClause};`;
          
        case 'latency':
          return `SELECT 
  ROUND(AVG("DurationMs")::numeric, 2) as avg_response_time_ms,
  ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "DurationMs")::numeric, 2) as p95_response_time,
  ROUND(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY "DurationMs")::numeric, 2) as p99_response_time
FROM dummy_application_logs
${whereClause};`;
          
        default:
          return `SELECT 
  COUNT(*) as total_requests,
  ROUND((COUNT(*) FILTER (WHERE "ResponseCode" < 500) * 100.0 / COUNT(*))::numeric, 2) as success_rate,
  ROUND((COUNT(*) FILTER (WHERE "ResponseCode" >= 500) * 100.0 / COUNT(*))::numeric, 2) as error_rate,
  ROUND(AVG("DurationMs")::numeric, 2) as avg_response_time
FROM dummy_application_logs
${whereClause};`;
      }
    }
  };

  // NEW: Handle Supabase query component changes
  const handleSupabaseQueryChange = (field, value) => {
    setSupabaseQuery(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Auto-update the main query
    const newQuery = generateSupabaseQuery();
    setFormData(prev => ({
      ...prev,
      metric_query: newQuery
    }));
  };

  // NEW: Check if selected data sources include Supabase
  const hasSupabaseSource = () => {
    return dataSources?.some(source => 
      formData?.data_sources?.includes(source?.id) && 
      (source?.provider === 'supabase' || source?.source_type === 'logs')
    );
  };

  const buildQueryFromComponents = () => {
    const { metric, filters, aggregation, timeRange } = queryComponents;
    
    if (!metric) return '';
    
    let query = metric;
    
    // Add filters
    if (filters?.length > 0) {
      const filterString = filters?.map(f => `${f?.label}="${f?.value}"`)?.join(', ');
      query = `${metric}{${filterString}}`;
    }
    
    // Add time range
    if (timeRange) {
      query = `${query}[${timeRange}]`;
    }
    
    // Add aggregation
    if (aggregation && aggregation !== 'none') {
      if (aggregation?.startsWith('rate')) {
        query = `rate(${query})`;
      } else if (aggregation?.startsWith('histogram_quantile')) {
        const quantile = aggregation?.split('_')?.[2] || '0.95';
        query = `histogram_quantile(${quantile}, ${query})`;
      } else {
        query = `${aggregation}(${query})`;
      }
    }
    
    return query;
  };

  const handleQueryComponentChange = (component, value) => {
    setQueryComponents(prev => ({
      ...prev,
      [component]: value
    }));
    
    // Auto-update the query
    const newQuery = buildQueryFromComponents();
    if (newQuery) {
      setFormData(prev => ({
        ...prev,
        metric_query: newQuery
      }));
    }
  };

  const addFilter = () => {
    setQueryComponents(prev => ({
      ...prev,
      filters: [...prev?.filters, { label: '', value: '' }]
    }));
  };

  const updateFilter = (index, field, value) => {
    setQueryComponents(prev => ({
      ...prev,
      filters: prev?.filters?.map((filter, i) => 
        i === index ? { ...filter, [field]: value } : filter
      )
    }));
  };

  const removeFilter = (index) => {
    setQueryComponents(prev => ({
      ...prev,
      filters: prev?.filters?.filter((_, i) => i !== index)
    }));
  };

  const handleValidate = async () => {
    if (!formData?.metric_query?.trim()) return;
    
    setValidating(true);
    try {
      const result = await onValidate(formData?.metric_query, formData?.data_sources);
      setValidationResult(result);
    } catch (error) {
      setValidationResult({
        valid: false,
        syntax_errors: [error?.message],
        warnings: [],
        estimated_result_count: 0,
        data_coverage: 0
      });
    } finally {
      setValidating(false);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    
    if (!formData?.name?.trim() || !formData?.metric_query?.trim()) {
      return;
    }
    
    setSaving(true);
    try {
      await onSave({
        ...formData,
        data_sources: JSON.stringify(formData?.data_sources)
      });
    } catch (error) {
      console.error('Error saving metric definition:', error);
    } finally {
      setSaving(false);
    }
  };

  const renderBasicConfiguration = () => (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Metric Name *
        </label>
        <Input
          type="text"
          value={formData?.name}
          onChange={(e) => handleInputChange('name', e?.target?.value)}
          placeholder="e.g., API Availability SLO"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Description
        </label>
        <Input
          type="text"
          value={formData?.description}
          onChange={(e) => handleInputChange('description', e?.target?.value)}
          placeholder="Brief description of this metric"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Data Sources
        </label>
        <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-3">
          {dataSources?.map((source) => (
            <label key={source?.id} className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={formData?.data_sources?.includes(source?.id)}
                onChange={() => handleDataSourceToggle(source?.id)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-900">{source?.name}</span>
              <span className="text-xs text-gray-500">({source?.source_type})</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Aggregation Function
          </label>
          <Select
            value={formData?.aggregation_function}
            onChange={(e) => handleInputChange('aggregation_function', e?.target?.value)}
          >
            <option value="avg">Average</option>
            <option value="sum">Sum</option>
            <option value="min">Minimum</option>
            <option value="max">Maximum</option>
            <option value="count">Count</option>
            <option value="p50">50th Percentile</option>
            <option value="p95">95th Percentile</option>
            <option value="p99">99th Percentile</option>
          </Select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Time Window (minutes)
          </label>
          <Input
            type="number"
            min="1"
            value={formData?.time_window_minutes}
            onChange={(e) => handleInputChange('time_window_minutes', parseInt(e?.target?.value) || 60)}
          />
        </div>
      </div>
    </div>
  );

  // NEW: Render Supabase-specific query builder
  const renderSupabaseQueryBuilder = () => (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-900 mb-2">Supabase SLO Query Builder</h4>
        <p className="text-sm text-blue-700">
          Build queries for Supabase dummy_application_logs table with built-in SLO calculation functions.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Metric Type
          </label>
          <Select
            value={supabaseQuery?.metricType}
            onChange={(e) => handleSupabaseQueryChange('metricType', e?.target?.value)}
          >
            <option value="availability">Availability (Success Rate)</option>
            <option value="error_rate">Error Rate</option>
            <option value="latency">Response Time (Latency)</option>
            <option value="comprehensive">Comprehensive Metrics</option>
          </Select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Time Window (minutes)
          </label>
          <Input
            type="number"
            min="1"
            value={supabaseQuery?.timeWindow}
            onChange={(e) => handleSupabaseQueryChange('timeWindow', parseInt(e?.target?.value) || 60)}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Service Filter (Optional)
          </label>
          <Input
            type="text"
            value={supabaseQuery?.serviceFilter}
            onChange={(e) => handleSupabaseQueryChange('serviceFilter', e?.target?.value)}
            placeholder="e.g., UserService, OrderService"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Application Filter (Optional)
          </label>
          <Input
            type="text"
            value={supabaseQuery?.applicationFilter}
            onChange={(e) => handleSupabaseQueryChange('applicationFilter', e?.target?.value)}
            placeholder="e.g., Ecommerce Platform"
          />
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="useSafeFunctions"
          checked={supabaseQuery?.useSafeFunctions}
          onChange={(e) => handleSupabaseQueryChange('useSafeFunctions', e?.target?.checked)}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <label htmlFor="useSafeFunctions" className="text-sm text-gray-700">
          Use safe wrapper functions (recommended for UUID error prevention)
        </label>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Generated Supabase Query
        </label>
        <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
          <code className="text-sm text-gray-800 font-mono whitespace-pre-wrap">
            {formData?.metric_query || 'Query will appear here...'}
          </code>
        </div>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h5 className="font-medium text-yellow-800 mb-2">Supabase Query Tips</h5>
        <ul className="text-sm text-yellow-700 space-y-1">
          <li>• Use safe functions to prevent UUID parsing errors</li>
          <li>• Service filters work on both ServiceName and ApplicationName columns</li>
          <li>• Availability measures success rate (non-5xx responses)</li>
          <li>• Error rate measures 5xx responses</li>
          <li>• Latency provides average, P95, and P99 response times</li>
          <li>• Comprehensive metrics returns all calculations in one query</li>
        </ul>
      </div>
    </div>
  );

  const renderQueryBuilder = () => {
    // Check if we have Supabase sources selected
    if (hasSupabaseSource()) {
      return renderSupabaseQueryBuilder();
    }
    
    // Original query builder for other sources
    return (
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Base Metric
          </label>
          <Input
            type="text"
            value={queryComponents?.metric}
            onChange={(e) => handleQueryComponentChange('metric', e?.target?.value)}
            placeholder="e.g., http_requests_total, cpu_usage_percent"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-700">
              Filters
            </label>
            <Button size="sm" variant="outline" onClick={addFilter}>
              Add Filter
            </Button>
          </div>
          <div className="space-y-2">
            {queryComponents?.filters?.map((filter, index) => (
              <div key={index} className="flex gap-2 items-center">
                <Input
                  type="text"
                  value={filter?.label}
                  onChange={(e) => updateFilter(index, 'label', e?.target?.value)}
                  placeholder="Label (e.g., method)"
                  className="flex-1"
                />
                <Input
                  type="text"
                  value={filter?.value}
                  onChange={(e) => updateFilter(index, 'value', e?.target?.value)}
                  placeholder="Value (e.g., GET)"
                  className="flex-1"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => removeFilter(index)}
                  className="text-red-600"
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Aggregation
            </label>
            <Select
              value={queryComponents?.aggregation}
              onChange={(e) => handleQueryComponentChange('aggregation', e?.target?.value)}
            >
              <option value="none">None</option>
              <option value="sum">Sum</option>
              <option value="avg">Average</option>
              <option value="min">Minimum</option>
              <option value="max">Maximum</option>
              <option value="rate">Rate</option>
              <option value="histogram_quantile_0.95">95th Percentile</option>
              <option value="histogram_quantile_0.99">99th Percentile</option>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Time Range
            </label>
            <Select
              value={queryComponents?.timeRange}
              onChange={(e) => handleQueryComponentChange('timeRange', e?.target?.value)}
            >
              <option value="1m">1 minute</option>
              <option value="5m">5 minutes</option>
              <option value="15m">15 minutes</option>
              <option value="30m">30 minutes</option>
              <option value="1h">1 hour</option>
              <option value="6h">6 hours</option>
              <option value="24h">24 hours</option>
            </Select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Generated Query
          </label>
          <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
            <code className="text-sm text-gray-800 font-mono">
              {formData?.metric_query || 'Query will appear here as you build it...'}
            </code>
          </div>
        </div>
      </div>
    );
  };

  const renderAdvancedConfiguration = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Threshold Value
          </label>
          <Input
            type="number"
            step="0.001"
            value={formData?.threshold_value || ''}
            onChange={(e) => handleInputChange('threshold_value', parseFloat(e?.target?.value) || null)}
            placeholder="e.g., 0.995 for 99.5%"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Comparison Operator
          </label>
          <Select
            value={formData?.comparison_operator}
            onChange={(e) => handleInputChange('comparison_operator', e?.target?.value)}
          >
            <option value="gte">Greater than or equal (≥)</option>
            <option value="lte">Less than or equal (≤)</option>
            <option value="gt">Greater than (&gt;)</option>
            <option value="lt">Less than (&lt;)</option>
            <option value="eq">Equal (=)</option>
            <option value="ne">Not equal (≠)</option>
          </Select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Raw Query (Advanced)
        </label>
        <textarea
          value={formData?.metric_query}
          onChange={(e) => handleInputChange('metric_query', e?.target?.value)}
          placeholder="Enter your custom metric query (PromQL, SQL, etc.)"
          className="w-full h-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
        />
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="is_active"
          checked={formData?.is_active}
          onChange={(e) => handleInputChange('is_active', e?.target?.checked)}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <label htmlFor="is_active" className="text-sm text-gray-700">
          Active (enable this metric definition)
        </label>
      </div>

      {/* Validation Results */}
      {validationResult && (
        <div className={`rounded-lg border-2 p-4 ${
          validationResult?.valid 
            ? 'bg-green-50 border-green-200' :'bg-red-50 border-red-200'
        }`}>
          <h4 className={`font-medium mb-2 ${
            validationResult?.valid ? 'text-green-900' : 'text-red-900'
          }`}>
            Validation Results
          </h4>
          
          {validationResult?.syntax_errors?.length > 0 && (
            <div className="mb-2">
              <h5 className="text-sm font-medium text-red-800 mb-1">Errors:</h5>
              <ul className="text-sm text-red-700 list-disc list-inside">
                {validationResult?.syntax_errors?.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          
          {validationResult?.warnings?.length > 0 && (
            <div className="mb-2">
              <h5 className="text-sm font-medium text-yellow-800 mb-1">Warnings:</h5>
              <ul className="text-sm text-yellow-700 list-disc list-inside">
                {validationResult?.warnings?.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
          
          {validationResult?.valid && (
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-green-800">Estimated Results:</span>
                <span className="ml-2 text-green-700">
                  ~{validationResult?.estimated_result_count} data points
                </span>
              </div>
              <div>
                <span className="font-medium text-green-800">Data Coverage:</span>
                <span className="ml-2 text-green-700">
                  {(validationResult?.data_coverage * 100)?.toFixed(1)}%
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {definition ? 'Edit' : 'Create'} SLO Metric Definition
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex border-b border-gray-200">
          {[
            { id: 'basic', label: 'Basic', icon: Database },
            { id: 'query', label: hasSupabaseSource() ? 'Supabase Query' : 'Query Builder', icon: Calculator },
            { id: 'advanced', label: 'Advanced', icon: Settings }
          ]?.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center space-x-2 px-6 py-3 text-sm font-medium border-b-2 ${
                activeTab === id
                  ? 'border-blue-500 text-blue-600' :'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col h-full">
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab === 'basic' && renderBasicConfiguration()}
            {activeTab === 'query' && renderQueryBuilder()}
            {activeTab === 'advanced' && renderAdvancedConfiguration()}
          </div>

          <div className="flex items-center justify-between p-6 border-t border-gray-200">
            <div className="flex space-x-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleValidate}
                disabled={validating || !formData?.metric_query?.trim()}
              >
                {validating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mr-2" />
                    Validating...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" />
                    Validate Query
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPreview(true)}
                disabled={!formData?.metric_query?.trim()}
              >
                <Eye className="w-4 h-4 mr-2" />
                Preview
              </Button>
            </div>

            <div className="flex space-x-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving || !formData?.name?.trim() || !formData?.metric_query?.trim()}
              >
                {saving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    {definition ? 'Update' : 'Create'} Metric
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
      {showPreview && (
        <MetricPreviewPanel
          query={formData?.metric_query}
          dataSources={formData?.data_sources}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
};

export default MetricQueryBuilder;