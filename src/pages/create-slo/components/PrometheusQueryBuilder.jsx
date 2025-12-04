import React, { useState, useEffect } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';
import PrometheusQueryBuilder from '../../../utils/prometheusQueryBuilder';

const PrometheusQueryBuilderComponent = ({ formData, onChange, errors }) => {
  const [queryConfig, setQueryConfig] = useState({
    sloType: '',
    application: '',
    uri: '',
    qualifier: '',
    evaluationWindow: '5m',
    httpMethod: 'GET',
    metricType: 'generic'
  });
  
  const [generatedQuery, setGeneratedQuery] = useState('');
  const [queryExplanation, setQueryExplanation] = useState('');
  const [isBuilding, setIsBuilding] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const sloTypeOptions = [
    { value: 'Latency', label: 'Latency', description: 'Response time-based SLO' },
    { value: 'Availability', label: 'Availability', description: 'Uptime-based SLO' },
    { value: 'Error Rate', label: 'Error Rate', description: 'Error percentage-based SLO' },
    { value: 'Throughput', label: 'Throughput', description: 'Request rate-based SLO' },
    { value: 'Composite', label: 'Composite', description: 'Multi-metric SLO' }
  ];

  const httpMethodOptions = [
    { value: 'GET', label: 'GET' },
    { value: 'POST', label: 'POST' },
    { value: 'PUT', label: 'PUT' },
    { value: 'DELETE', label: 'DELETE' },
    { value: 'PATCH', label: 'PATCH' }
  ];

  const metricTypeOptions = [
    { value: 'generic', label: 'Generic HTTP Metrics', description: 'Standard http_requests_total metrics' },
    { value: 'spring_boot', label: 'Spring Boot Actuator', description: 'Spring Boot http_server_requests_seconds metrics' },
    { value: 'nginx', label: 'NGINX', description: 'NGINX-specific metrics' },
    { value: 'istio', label: 'Istio Service Mesh', description: 'Istio proxy metrics' }
  ];

  const evaluationWindowOptions = [
    { value: '1m', label: '1 minute' },
    { value: '5m', label: '5 minutes' },
    { value: '10m', label: '10 minutes' },
    { value: '30m', label: '30 minutes' },
    { value: '1h', label: '1 hour' }
  ];

  // Sync with parent form data
  useEffect(() => {
    setQueryConfig(prev => ({
      ...prev,
      application: formData?.application || '',
      sloType: formData?.sloType === 'simple' ? 'Latency' : formData?.sloType || '',
      qualifier: formData?.qualifier || ''
    }));
  }, [formData?.application, formData?.sloType, formData?.qualifier]);

  const handleConfigChange = (field, value) => {
    setQueryConfig(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear generated query when config changes
    setGeneratedQuery('');
    setQueryExplanation('');
  };

  const buildQuery = async () => {
    setIsBuilding(true);
    
    try {
      // Validate configuration
      const validation = PrometheusQueryBuilder?.validateConfig(queryConfig);
      if (!validation?.valid) {
        throw new Error(validation.error);
      }

      // Build the query
      const query = PrometheusQueryBuilder?.buildQuery({
        ...queryConfig,
        options: {
          httpMethod: queryConfig?.httpMethod,
          metricType: queryConfig?.metricType,
          successStatusCodes: queryConfig?.sloType === 'Availability' ? '2..' : '200',
          errorStatusCodes: queryConfig?.sloType === 'Error Rate' ? '5..' : '500'
        }
      });

      const explanation = PrometheusQueryBuilder?.explainQuery(queryConfig);

      setGeneratedQuery(query);
      setQueryExplanation(explanation);
      
      // Update parent form with generated query
      onChange('metricQuery', query);
      
    } catch (error) {
      console.error('Query building failed:', error);
      setGeneratedQuery('');
      setQueryExplanation(`Error: ${error?.message}`);
    } finally {
      setIsBuilding(false);
    }
  };

  const useQuery = () => {
    if (generatedQuery) {
      onChange('metricQuery', generatedQuery);
    }
  };

  const getQualifierLabel = () => {
    switch (queryConfig?.sloType) {
      case 'Latency':
        return 'Latency Threshold (ms)';
      case 'Availability':
        return 'Target Percentage (%)';
      case 'Error Rate':
        return 'Max Error Rate (%)';
      case 'Throughput':
        return 'Min RPS';
      default:
        return 'Qualifier';
    }
  };

  const getQualifierPlaceholder = () => {
    switch (queryConfig?.sloType) {
      case 'Latency':
        return '100';
      case 'Availability':
        return '99.9';
      case 'Error Rate':
        return '1.0';
      case 'Throughput':
        return '100';
      default:
        return 'Enter value';
    }
  };

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <Icon name="Code" size={16} className="text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Prometheus Query Builder</h3>
            <p className="text-sm text-muted-foreground">Generate dynamic PromQL queries based on your SLO requirements</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowAdvanced(!showAdvanced)}
          iconName={showAdvanced ? "ChevronUp" : "ChevronDown"}
          iconPosition="right"
        >
          {showAdvanced ? 'Hide' : 'Show'} Advanced
        </Button>
      </div>
      <div className="space-y-6">
        {/* Basic Configuration */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <Select
              label="SLO Type"
              placeholder="Select SLO type"
              options={sloTypeOptions}
              value={queryConfig?.sloType}
              onChange={(value) => handleConfigChange('sloType', value)}
              error={errors?.sloType}
              required
              description="Type of Service Level Objective to measure"
            />
          </div>

          <div>
            <Input
              label="Application"
              type="text"
              placeholder="e.g., petclinic, user-service"
              value={queryConfig?.application}
              onChange={(e) => handleConfigChange('application', e?.target?.value)}
              error={errors?.application}
              required
              description="Application or service name in Prometheus labels"
            />
          </div>

          <div>
            <Input
              label="URI Path"
              type="text"
              placeholder="e.g., /owners/{ownerId}, /api/v1/users"
              value={queryConfig?.uri}
              onChange={(e) => handleConfigChange('uri', e?.target?.value)}
              description="Specific URI path to monitor (optional)"
            />
          </div>

          <div>
            <Input
              label={getQualifierLabel()}
              type="number"
              placeholder={getQualifierPlaceholder()}
              value={queryConfig?.qualifier}
              onChange={(e) => handleConfigChange('qualifier', e?.target?.value)}
              error={errors?.qualifier}
              required={queryConfig?.sloType && queryConfig?.sloType !== 'Availability'}
              description="Threshold value for the SLO"
            />
          </div>
        </div>

        {/* Advanced Configuration */}
        {showAdvanced && (
          <div className="space-y-4 pt-4 border-t border-border">
            <h4 className="font-medium text-foreground">Advanced Settings</h4>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div>
                <Select
                  label="Metric Type"
                  placeholder="Select metric type"
                  options={metricTypeOptions}
                  value={queryConfig?.metricType}
                  onChange={(value) => handleConfigChange('metricType', value)}
                  description="Type of Prometheus metrics to use"
                />
              </div>

              <div>
                <Select
                  label="HTTP Method"
                  placeholder="Select method"
                  options={httpMethodOptions}
                  value={queryConfig?.httpMethod}
                  onChange={(value) => handleConfigChange('httpMethod', value)}
                  description="HTTP method to filter metrics"
                />
              </div>

              <div>
                <Select
                  label="Evaluation Window"
                  placeholder="Select window"
                  options={evaluationWindowOptions}
                  value={queryConfig?.evaluationWindow}
                  onChange={(value) => handleConfigChange('evaluationWindow', value)}
                  description="Time window for rate calculations"
                />
              </div>
            </div>
          </div>
        )}

        {/* Build Query Button */}
        <div className="flex items-center justify-center">
          <Button
            onClick={buildQuery}
            loading={isBuilding}
            iconName="Play"
            iconPosition="left"
            size="lg"
            disabled={!queryConfig?.sloType || !queryConfig?.application}
          >
            {isBuilding ? 'Building Query...' : 'Generate Prometheus Query'}
          </Button>
        </div>

        {/* Generated Query Display */}
        {generatedQuery && (
          <div className="space-y-4">
            <div className="bg-muted/30 rounded-lg p-4 border border-border/50">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-foreground">Generated PromQL Query</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigator.clipboard?.writeText(generatedQuery)}
                  iconName="Copy"
                  iconPosition="left"
                >
                  Copy Query
                </Button>
              </div>
              
              <div className="bg-background rounded-md p-3 border border-border font-mono text-sm overflow-x-auto">
                <pre className="whitespace-pre-wrap text-foreground">{generatedQuery}</pre>
              </div>
            </div>

            {queryExplanation && (
              <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                <div className="flex items-start space-x-2">
                  <Icon name="Info" size={16} className="text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <h5 className="font-medium text-blue-900 dark:text-blue-100 mb-1">Query Explanation</h5>
                    <p className="text-sm text-blue-800 dark:text-blue-200">{queryExplanation}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center">
              <Button
                onClick={useQuery}
                variant="default"
                iconName="Check"
                iconPosition="left"
              >
                Use This Query
              </Button>
            </div>
          </div>
        )}

        {/* Configuration Summary */}
        {queryConfig?.sloType && queryConfig?.application && (
          <div className="bg-muted/30 rounded-lg p-4 border border-border/50">
            <h4 className="text-sm font-medium text-foreground mb-3">Query Configuration Summary</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">SLO Type:</span>
                <div className="font-medium">{queryConfig?.sloType}</div>
              </div>
              <div>
                <span className="text-muted-foreground">Application:</span>
                <div className="font-medium">{queryConfig?.application}</div>
              </div>
              <div>
                <span className="text-muted-foreground">URI:</span>
                <div className="font-medium">{queryConfig?.uri || 'All paths'}</div>
              </div>
              <div>
                <span className="text-muted-foreground">Threshold:</span>
                <div className="font-medium">{queryConfig?.qualifier || 'Not set'}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrometheusQueryBuilderComponent;