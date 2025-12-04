import React, { useState, useEffect } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';
import PrometheusQueryBuilderComponent from './PrometheusQueryBuilder';
import { telemetryService } from '../../../services/telemetryService';
import applicationLogsService from '../../../services/applicationLogsService';

const APIIntegrationSection = ({ formData, onChange, errors }) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showQueryBuilder, setShowQueryBuilder] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [availableApplications, setAvailableApplications] = useState([]);
  const [availableDataSources, setAvailableDataSources] = useState([]);
  const [sloPreviewData, setSloPreviewData] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  // Load available applications and data sources on component mount
  useEffect(() => {
    loadApplicationsAndDataSources();
  }, []);

  const loadApplicationsAndDataSources = async () => {
    try {
      const [dataSources] = await Promise.all([
        telemetryService?.getDataSources()
      ]);
      
      setAvailableDataSources(dataSources || []);
    } catch (error) {
      console.error('Error loading applications and data sources:', error);
    }
  };

  const apiProviders = [
    { 
      value: 'prometheus', 
      label: 'Prometheus', 
      icon: 'Activity',
      description: 'Time-series monitoring system',
      defaultPort: '9090',
      queryType: 'PromQL'
    },
    { 
      value: 'datadog', 
      label: 'Datadog', 
      icon: 'BarChart',
      description: 'Cloud monitoring platform',
      defaultPort: '443',
      queryType: 'DataDog Query'
    },
    { 
      value: 'newrelic', 
      label: 'New Relic', 
      icon: 'TrendingUp',
      description: 'Application performance monitoring',
      defaultPort: '443',
      queryType: 'NRQL'
    },
    { 
      value: 'grafana', 
      label: 'Grafana', 
      icon: 'PieChart',
      description: 'Analytics and monitoring platform',
      defaultPort: '3000',
      queryType: 'Grafana Query'
    },
    { 
      value: 'cloudwatch', 
      label: 'AWS CloudWatch', 
      icon: 'Cloud',
      description: 'Amazon Web Services monitoring',
      defaultPort: '443',
      queryType: 'CloudWatch Metrics'
    },
    { 
      value: 'stackdriver', 
      label: 'Google Cloud Monitoring', 
      icon: 'Globe',
      description: 'Google Cloud Platform monitoring',
      defaultPort: '443',
      queryType: 'MQL'
    },
    { 
      value: 'supabase', 
      label: 'Supabase', 
      icon: 'Database',
      description: 'Database and application logs monitoring',
      defaultPort: '443',
      queryType: 'SQL Function'
    }
  ];

  const authenticationMethods = [
    { value: 'none', label: 'No Authentication', description: 'Public endpoints only' },
    { value: 'api_key', label: 'API Key', description: 'Simple API key authentication' },
    { value: 'bearer_token', label: 'Bearer Token', description: 'OAuth2 bearer token' },
    { value: 'basic_auth', label: 'Basic Authentication', description: 'Username and password' },
    { value: 'custom_header', label: 'Custom Header', description: 'Custom authentication header' }
  ];

  // Add URL validation helper function
  const getValidHostname = (url) => {
    if (!url || typeof url !== 'string' || url?.trim() === '') {
      return 'Not configured';
    }
    
    try {
      const urlObj = new URL(url.trim());
      return urlObj?.hostname;
    } catch (error) {
      // If URL is invalid, try to extract hostname manually
      const cleanUrl = url?.replace(/^https?:\/\//, '')?.split('/')?.[0]?.split(':')?.[0];
      return cleanUrl || 'Invalid URL';
    }
  };

  const handleInputChange = (field, value) => {
    onChange(field, value);
    // Clear connection status when config changes
    if (['apiBaseUrl', 'apiPort', 'authMethod', 'apiKey', 'apiToken']?.includes(field)) {
      setConnectionStatus(null);
    }
  };

  const getSelectedProvider = () => {
    return apiProviders?.find(provider => provider?.value === formData?.metricSource);
  };

  const handleTestConnection = async () => {
    setIsTestingConnection(true);
    setConnectionStatus(null);
    
    try {
      const selectedProvider = getSelectedProvider();
      
      if (selectedProvider?.value === 'supabase') {
        // Test Supabase SLO calculation
        await testSupabaseSLOCalculation();
      } else {
        // Test external API connection
        await testExternalAPIConnection();
      }
    } catch (error) {
      setConnectionStatus({
        success: false,
        message: 'Connection test failed: ' + error?.message
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const testSupabaseSLOCalculation = async () => {
    try {
      const applicationId = formData?.apiBaseUrl; // Application ID is stored in apiBaseUrl for Supabase
      const metricType = formData?.apiPort || 'success_rate'; // Metric type is stored in apiPort
      const timeWindow = formData?.customHeaders || '1h'; // Time window is stored in customHeaders

      if (!applicationId) {
        throw new Error('Application ID is required for Supabase SLO testing');
      }

      let testResult;
      switch (metricType) {
        case 'success_rate':
          testResult = await applicationLogsService?.calculateSLOSuccessRate(applicationId, timeWindow);
          break;
        case 'error_rate':
          testResult = await applicationLogsService?.calculateSLOErrorRate(applicationId, timeWindow);
          break;
        case 'avg_response_time':
          testResult = await applicationLogsService?.calculateSLOAvgResponseTime(applicationId, timeWindow);
          break;
        default:
          throw new Error('Invalid metric type selected');
      }

      setConnectionStatus({
        success: true,
        message: `Supabase SLO calculation successful! ${testResult?.metric}: ${testResult?.value}${testResult?.unit}`
      });

      // Set preview data for display
      setSloPreviewData(testResult);
    } catch (error) {
      throw new Error(`Supabase SLO test failed: ${error?.message}`);
    }
  };

  const testExternalAPIConnection = async () => {
    try {
      const endpoint = formData?.apiBaseUrl;
      const port = formData?.apiPort;
      const authMethod = formData?.authMethod;
      
      if (!endpoint) {
        throw new Error('API endpoint is required');
      }

      // For external APIs, attempt a basic health check
      const testUrl = `${endpoint}${port && port !== '443' && port !== '80' ? `:${port}` : ''}/health`;
      
      const headers = {
        'Content-Type': 'application/json'
      };

      // Add authentication headers
      if (authMethod === 'api_key' && formData?.apiKey) {
        headers['X-API-Key'] = formData?.apiKey;
      } else if (authMethod === 'bearer_token' && formData?.apiToken) {
        headers['Authorization'] = `Bearer ${formData?.apiToken}`;
      } else if (authMethod === 'basic_auth' && formData?.apiUsername && formData?.apiPassword) {
        headers['Authorization'] = `Basic ${btoa(`${formData?.apiUsername}:${formData?.apiPassword}`)}`;
      } else if (authMethod === 'custom_header' && formData?.customHeaderName && formData?.customHeaderValue) {
        headers[formData?.customHeaderName] = formData?.customHeaderValue;
      }

      const startTime = Date.now();
      const response = await fetch(testUrl, {
        method: 'GET',
        headers,
        timeout: parseInt(formData?.apiTimeout || '30') * 1000,
      });

      const endTime = Date.now();
      const latency = endTime - startTime;

      setConnectionStatus({
        success: response?.ok,
        message: response?.ok 
          ? `Connection successful! Status: ${response?.status}, Latency: ${latency}ms`
          : `Connection failed! Status: ${response?.status} - ${response?.statusText}`
      });
    } catch (error) {
      throw new Error(`External API test failed: ${error?.message}`);
    }
  };

  const handleCreateMetricSource = async () => {
    try {
      const selectedProvider = getSelectedProvider();
      
      if (selectedProvider?.value === 'supabase') {
        // For Supabase, we don't need to create a data source since it's built-in
        // Just validate the configuration
        await testSupabaseSLOCalculation();
        return;
      }

      // Create new metric source for external providers
      const newDataSource = {
        name: `${selectedProvider?.label} - ${formData?.apiBaseUrl}`,
        source_type: 'metrics',
        provider: selectedProvider?.value,
        endpoint_url: formData?.apiBaseUrl,
        protocol: 'http',
        auth_method: formData?.authMethod || 'none',
        auth_credentials: {
          ...(formData?.authMethod === 'api_key' && { api_key: formData?.apiKey }),
          ...(formData?.authMethod === 'bearer_token' && { bearer_token: formData?.apiToken }),
          ...(formData?.authMethod === 'basic_auth' && { 
            username: formData?.apiUsername, 
            password: formData?.apiPassword 
          }),
          ...(formData?.authMethod === 'custom_header' && { 
            header_name: formData?.customHeaderName, 
            header_value: formData?.customHeaderValue 
          })
        },
        configuration: {
          port: formData?.apiPort,
          timeout: formData?.apiTimeout || 30,
          rate_limit: formData?.rateLimit || 60,
          retry_attempts: formData?.retryAttempts || 3,
          user_agent: formData?.userAgent,
          custom_headers: formData?.customHeaders ? JSON.parse(formData?.customHeaders) : {}
        },
        status: 'active'
      };

      const createdSource = await telemetryService?.createDataSource(newDataSource);
      
      // Update available data sources
      setAvailableDataSources(prev => [createdSource, ...prev]);
      
      setConnectionStatus({
        success: true,
        message: `Metric source "${createdSource?.name}" created successfully!`
      });

    } catch (error) {
      setConnectionStatus({
        success: false,
        message: `Failed to create metric source: ${error?.message}`
      });
    }
  };

  const handlePreviewSLOMetrics = async () => {
    const selectedProvider = getSelectedProvider();
    
    if (selectedProvider?.value !== 'supabase') {
      return;
    }

    setIsLoadingPreview(true);
    setSloPreviewData(null);

    try {
      const applicationId = formData?.apiBaseUrl;
      const timeWindow = formData?.customHeaders || '1h';

      if (!applicationId) {
        throw new Error('Application ID is required');
      }

      const allMetrics = await applicationLogsService?.calculateAllSLOMetrics(applicationId, timeWindow);
      setSloPreviewData(allMetrics);
    } catch (error) {
      console.error('Error loading SLO preview:', error);
      setSloPreviewData({
        error: error?.message || 'Failed to load SLO metrics preview'
      });
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const selectedProvider = getSelectedProvider();

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-lg border border-border p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <Icon name="Zap" size={16} className="text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Metric Source Integration</h3>
              <p className="text-sm text-muted-foreground">Configure monitoring system connections and create metric sources</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {formData?.metricSource === 'prometheus' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowQueryBuilder(!showQueryBuilder)}
                iconName="Code"
                iconPosition="left"
              >
                Query Builder
              </Button>
            )}
            {formData?.metricSource && selectedProvider?.value !== 'supabase' && (
              <Button
                variant="default"
                size="sm"
                onClick={handleCreateMetricSource}
                iconName="Plus"
                iconPosition="left"
              >
                Create Source
              </Button>
            )}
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
        </div>
        
        <div className="space-y-6">
          {/* API Provider Selection */}
          <div>
            <Select
              label="Monitoring System"
              placeholder="Select your monitoring platform"
              options={apiProviders?.map(provider => ({
                value: provider?.value,
                label: (
                  <div className="flex items-center space-x-3">
                    <Icon name={provider?.icon} size={16} />
                    <div>
                      <div className="font-medium">{provider?.label}</div>
                      <div className="text-xs text-muted-foreground">{provider?.description}</div>
                    </div>
                  </div>
                ),
                searchValue: `${provider?.label} ${provider?.description}`
              }))}
              value={formData?.metricSource}
              onChange={(value) => handleInputChange('metricSource', value)}
              error={errors?.metricSource}
              required
              searchable
              description="Choose your primary monitoring and metrics platform"
            />
          </div>

          {/* Provider-specific Configuration */}
          {selectedProvider && (
            <div className="bg-muted/30 rounded-lg p-4 border border-border/50">
              <div className="flex items-center space-x-3 mb-4">
                <Icon name={selectedProvider?.icon} size={20} className="text-primary" />
                <div>
                  <h4 className="font-medium text-foreground">{selectedProvider?.label} Configuration</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedProvider?.value === 'supabase' ?'Configure SLO calculations using Supabase application logs and database functions'
                      : `Configure your ${selectedProvider?.label} API connection settings`
                    }
                  </p>
                </div>
              </div>

              {selectedProvider?.value === 'supabase' ? (
                // Supabase-specific configuration
                (<div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start space-x-3">
                      <Icon name="Info" size={16} className="text-blue-600 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-medium text-blue-900 mb-1">Supabase Log-Based SLO Calculation</p>
                        <p className="text-blue-700 mb-2">
                          SLO metrics will be calculated using your application logs stored in Supabase. 
                          The system automatically calculates:
                        </p>
                        <ul className="list-disc list-inside text-blue-700 space-y-1 ml-2">
                          <li><strong>Success Rate:</strong> Based on HTTP status codes (200-299)</li>
                          <li><strong>Error Rate:</strong> Based on log levels (error, fatal)</li>
                          <li><strong>Response Time:</strong> Average response time from logs</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <Input
                        label="Application ID"
                        type="text"
                        placeholder="Enter application UUID"
                        value={formData?.apiBaseUrl || ''}
                        onChange={(e) => handleInputChange('apiBaseUrl', e?.target?.value)}
                        error={errors?.apiBaseUrl}
                        required
                        description="Application ID for log filtering and SLO calculations"
                      />
                    </div>

                    <div>
                      <Select
                        label="SLO Metric Type"
                        placeholder="Select metric calculation"
                        options={[
                          { value: 'success_rate', label: 'Success Rate (%)' },
                          { value: 'error_rate', label: 'Error Rate (%)' },
                          { value: 'avg_response_time', label: 'Average Response Time (ms)' }
                        ]}
                        value={formData?.apiPort || 'success_rate'}
                        onChange={(value) => handleInputChange('apiPort', value)}
                        error={errors?.apiPort}
                        description="Type of SLO metric to calculate from logs"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <Input
                        label="SQL Function Query"
                        type="text"
                        placeholder="calculate_slo_success_rate($application_id, '1h'::interval)"
                        value={formData?.metricQuery || `calculate_${formData?.apiPort || 'slo_success_rate'}($application_id, '${formData?.customHeaders || '1h'}'::interval)`}
                        onChange={(e) => handleInputChange('metricQuery', e?.target?.value)}
                        error={errors?.metricQuery}
                        required
                        description="Supabase function call for SLO metric calculation (auto-generated based on selections)"
                      />
                    </div>

                    <div>
                      <Input
                        label="Time Window"
                        type="text"
                        placeholder="1h"
                        value={formData?.customHeaders || '1h'}
                        onChange={(e) => handleInputChange('customHeaders', e?.target?.value)}
                        error={errors?.customHeaders}
                        description="Time window for SLO calculation (e.g., 1h, 24h, 7d)"
                      />
                    </div>

                    <div>
                      <Input
                        label="Calculation Interval"
                        type="text"
                        placeholder="5m"
                        value={formData?.userAgent || '5m'}
                        onChange={(e) => handleInputChange('userAgent', e?.target?.value)}
                        error={errors?.userAgent}
                        description="How often to recalculate SLO metrics"
                      />
                    </div>
                  </div>
                  {/* SLO Preview Section */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between mb-3">
                      <h5 className="font-medium text-foreground">SLO Metrics Preview</h5>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePreviewSLOMetrics}
                        loading={isLoadingPreview}
                        iconName="Eye"
                        iconPosition="left"
                        disabled={!formData?.apiBaseUrl}
                      >
                        {isLoadingPreview ? 'Loading...' : 'Preview Metrics'}
                      </Button>
                    </div>
                    
                    {sloPreviewData && (
                      <div className="bg-white border border-gray-200 rounded-lg p-4">
                        {sloPreviewData?.error ? (
                          <div className="text-red-600 text-sm">
                            <Icon name="AlertCircle" size={16} className="inline mr-2" />
                            {sloPreviewData?.error}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                              <div className="flex items-center space-x-2">
                                <Icon name="CheckCircle" size={16} className="text-green-600" />
                                <span className="font-medium text-green-900">Success Rate</span>
                              </div>
                              <div className="text-2xl font-bold text-green-600 mt-1">
                                {sloPreviewData?.metrics?.successRate?.value?.toFixed(2) || '0'}%
                              </div>
                            </div>
                            
                            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                              <div className="flex items-center space-x-2">
                                <Icon name="XCircle" size={16} className="text-red-600" />
                                <span className="font-medium text-red-900">Error Rate</span>
                              </div>
                              <div className="text-2xl font-bold text-red-600 mt-1">
                                {sloPreviewData?.metrics?.errorRate?.value?.toFixed(2) || '0'}%
                              </div>
                            </div>
                            
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                              <div className="flex items-center space-x-2">
                                <Icon name="Clock" size={16} className="text-blue-600" />
                                <span className="font-medium text-blue-900">Avg Response</span>
                              </div>
                              <div className="text-2xl font-bold text-blue-600 mt-1">
                                {sloPreviewData?.metrics?.avgResponseTime?.value?.toFixed(0) || '0'}ms
                              </div>
                            </div>
                            
                            <div className="md:col-span-3 mt-2 text-xs text-gray-600">
                              Time Window: {sloPreviewData?.timeWindow} | 
                              Calculated: {new Date(sloPreviewData?.calculatedAt)?.toLocaleString()} |
                              Health: <span className={`font-medium ${
                                sloPreviewData?.summary?.healthStatus === 'excellent' ? 'text-green-600' :
                                sloPreviewData?.summary?.healthStatus === 'good' ? 'text-blue-600' :
                                sloPreviewData?.summary?.healthStatus === 'warning' ? 'text-yellow-600' : 'text-red-600'
                              }`}>
                                {sloPreviewData?.summary?.healthStatus?.toUpperCase()}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>)
              ) : (
                // Existing configuration for other providers
                (<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <Input
                      label="API Base URL"
                      type="url"
                      placeholder={`https://your-${selectedProvider?.value}-instance.com`}
                      value={formData?.apiBaseUrl || ''}
                      onChange={(e) => handleInputChange('apiBaseUrl', e?.target?.value)}
                      error={errors?.apiBaseUrl}
                      required
                      description="Base URL for your monitoring system API"
                    />
                  </div>
                  <div>
                    <Input
                      label="Port"
                      type="number"
                      placeholder={selectedProvider?.defaultPort}
                      value={formData?.apiPort || selectedProvider?.defaultPort}
                      onChange={(e) => handleInputChange('apiPort', e?.target?.value)}
                      error={errors?.apiPort}
                      description="API port number"
                    />
                  </div>
                  {!showQueryBuilder && (
                    <div className="lg:col-span-2">
                      <div className="flex items-end space-x-2">
                        <div className="flex-1">
                          <Input
                            label={`${selectedProvider?.queryType} Query`}
                            type="text"
                            placeholder={
                              selectedProvider?.value === 'prometheus' ?'sum(rate(http_requests_total[5m]))'
                                : `Enter your ${selectedProvider?.queryType} expression`
                            }
                            value={formData?.metricQuery}
                            onChange={(e) => handleInputChange('metricQuery', e?.target?.value)}
                            error={errors?.metricQuery}
                            required
                            description={`${selectedProvider?.queryType} expression to retrieve your SLO metrics`}
                          />
                        </div>
                        {selectedProvider?.value === 'prometheus' && (
                          <Button
                            variant="outline"
                            size="md"
                            onClick={() => setShowQueryBuilder(true)}
                            iconName="Code"
                            iconPosition="left"
                            className="mb-5"
                          >
                            Builder
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>)
              )}
            </div>
          )}

          {/* Authentication Configuration - Skip for Supabase */}
          {selectedProvider?.value !== 'supabase' && (
            <div>
              <Select
                label="Authentication Method"
                placeholder="Select authentication type"
                options={authenticationMethods}
                value={formData?.authMethod || 'none'}
                onChange={(value) => handleInputChange('authMethod', value)}
                error={errors?.authMethod}
                description="How to authenticate with your monitoring system API"
              />
            </div>
          )}

          {/* Dynamic Authentication Fields - Skip for Supabase */}
          {selectedProvider?.value !== 'supabase' && formData?.authMethod === 'api_key' && (
            <div>
              <Input
                label="API Key"
                type="password"
                placeholder="Enter your API key"
                value={formData?.apiKey || ''}
                onChange={(e) => handleInputChange('apiKey', e?.target?.value)}
                error={errors?.apiKey}
                required
                description="Your monitoring system API key"
              />
            </div>
          )}

          {selectedProvider?.value !== 'supabase' && formData?.authMethod === 'bearer_token' && (
            <div>
              <Input
                label="Bearer Token"
                type="password"
                placeholder="Enter your bearer token"
                value={formData?.apiToken || ''}
                onChange={(e) => handleInputChange('apiToken', e?.target?.value)}
                error={errors?.apiToken}
                required
                description="OAuth2 bearer token for API access"
              />
            </div>
          )}

          {selectedProvider?.value !== 'supabase' && formData?.authMethod === 'basic_auth' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Input
                  label="Username"
                  type="text"
                  placeholder="API username"
                  value={formData?.apiUsername || ''}
                  onChange={(e) => handleInputChange('apiUsername', e?.target?.value)}
                  error={errors?.apiUsername}
                  required
                  description="Username for basic authentication"
                />
              </div>
              <div>
                <Input
                  label="Password"
                  type="password"
                  placeholder="API password"
                  value={formData?.apiPassword || ''}
                  onChange={(e) => handleInputChange('apiPassword', e?.target?.value)}
                  error={errors?.apiPassword}
                  required
                  description="Password for basic authentication"
                />
              </div>
            </div>
          )}

          {selectedProvider?.value !== 'supabase' && formData?.authMethod === 'custom_header' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Input
                  label="Header Name"
                  type="text"
                  placeholder="X-API-Key"
                  value={formData?.customHeaderName || ''}
                  onChange={(e) => handleInputChange('customHeaderName', e?.target?.value)}
                  error={errors?.customHeaderName}
                  required
                  description="Custom authentication header name"
                />
              </div>
              <div>
                <Input
                  label="Header Value"
                  type="password"
                  placeholder="Header value"
                  value={formData?.customHeaderValue || ''}
                  onChange={(e) => handleInputChange('customHeaderValue', e?.target?.value)}
                  error={errors?.customHeaderValue}
                  required
                  description="Custom authentication header value"
                />
              </div>
            </div>
          )}

          {/* Advanced Configuration */}
          {showAdvanced && selectedProvider?.value !== 'supabase' && (
            <div className="space-y-4 pt-4 border-t border-border">
              <h4 className="font-medium text-foreground">Advanced Settings</h4>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <Input
                    label="Request Timeout (seconds)"
                    type="number"
                    placeholder="30"
                    min="5"
                    max="300"
                    value={formData?.apiTimeout || '30'}
                    onChange={(e) => handleInputChange('apiTimeout', e?.target?.value)}
                    error={errors?.apiTimeout}
                    description="API request timeout in seconds"
                  />
                </div>

                <div>
                  <Input
                    label="Rate Limit (requests/minute)"
                    type="number"
                    placeholder="60"
                    min="1"
                    max="1000"
                    value={formData?.rateLimit || '60'}
                    onChange={(e) => handleInputChange('rateLimit', e?.target?.value)}
                    error={errors?.rateLimit}
                    description="Maximum API requests per minute"
                  />
                </div>

                <div>
                  <Input
                    label="Retry Attempts"
                    type="number"
                    placeholder="3"
                    min="0"
                    max="10"
                    value={formData?.retryAttempts || '3'}
                    onChange={(e) => handleInputChange('retryAttempts', e?.target?.value)}
                    error={errors?.retryAttempts}
                    description="Number of retry attempts on failure"
                  />
                </div>

                <div>
                  <Input
                    label="Custom User Agent"
                    type="text"
                    placeholder="SLO-Manager/1.0"
                    value={formData?.userAgent || ''}
                    onChange={(e) => handleInputChange('userAgent', e?.target?.value)}
                    error={errors?.userAgent}
                    description="Custom User-Agent header for requests"
                  />
                </div>
              </div>

              <div>
                <Input
                  label="Custom Headers (JSON)"
                  type="textarea"
                  placeholder='{"X-Custom-Header": "value", "Accept": "application/json"}'
                  value={formData?.customHeaders || ''}
                  onChange={(e) => handleInputChange('customHeaders', e?.target?.value)}
                  error={errors?.customHeaders}
                  description="Additional custom headers as JSON object"
                  rows={3}
                />
              </div>
            </div>
          )}

          {/* Connection Test */}
          {formData?.metricSource && (
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg border border-border/50">
              <div className="flex items-center space-x-3">
                <Icon 
                  name={connectionStatus?.success ? "CheckCircle" : connectionStatus?.success === false ? "XCircle" : "Wifi"} 
                  size={20} 
                  className={
                    connectionStatus?.success 
                      ? "text-green-600" 
                      : connectionStatus?.success === false 
                        ? "text-red-600" :"text-muted-foreground"
                  } 
                />
                <div>
                  <div className="font-medium text-foreground">
                    {selectedProvider?.value === 'supabase' ? 'SLO Calculation Test' : 'Connection Test'}
                  </div>
                  {connectionStatus ? (
                    <div className={`text-sm ${connectionStatus?.success ? 'text-green-600' : 'text-red-600'}`}>
                      {connectionStatus?.message}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">
                      {selectedProvider?.value === 'supabase' ?'Test your SLO calculation configuration' :'Test your API connection configuration'
                      }
                    </div>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleTestConnection}
                loading={isTestingConnection}
                iconName="Zap"
                iconPosition="left"
                disabled={!formData?.metricSource}
              >
                {isTestingConnection ? 'Testing...' : 'Test Configuration'}
              </Button>
            </div>
          )}

          {/* Configuration Summary */}
          {formData?.metricSource && (
            <div className="bg-muted/30 rounded-lg p-4 border border-border/50">
              <h4 className="text-sm font-medium text-foreground mb-3">Integration Summary</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Platform:</span>
                  <div className="font-medium flex items-center space-x-1">
                    <Icon name={selectedProvider?.icon} size={12} />
                    <span>{selectedProvider?.label}</span>
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {selectedProvider?.value === 'supabase' ? 'Data Source:' : 'Endpoint:'}
                  </span>
                  <div className="font-medium truncate">
                    {selectedProvider?.value === 'supabase' ?'Application Logs' 
                      : getValidHostname(formData?.apiBaseUrl)
                    }
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {selectedProvider?.value === 'supabase' ? 'Calculation:' : 'Auth:'}
                  </span>
                  <div className="font-medium">
                    {selectedProvider?.value === 'supabase' ?'Database Functions'
                      : authenticationMethods?.find(method => method?.value === formData?.authMethod)?.label || 'None'
                    }
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">Query Type:</span>
                  <div className="font-medium">{selectedProvider?.queryType || 'N/A'}</div>
                </div>
              </div>
            </div>
          )}

          {/* Available Data Sources Display */}
          {availableDataSources?.length > 0 && (
            <div className="bg-muted/30 rounded-lg p-4 border border-border/50">
              <h4 className="text-sm font-medium text-foreground mb-3">Available Metric Sources ({availableDataSources?.length})</h4>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {availableDataSources?.map((source) => (
                  <div key={source?.id} className="flex items-center justify-between p-2 bg-white rounded border">
                    <div className="flex items-center space-x-2">
                      <Icon name="Database" size={14} className={source?.status === 'active' ? 'text-green-600' : 'text-gray-400'} />
                      <span className="text-sm font-medium">{source?.name}</span>
                      <span className="text-xs text-muted-foreground">({source?.provider})</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        source?.status === 'active' ? 'bg-green-100 text-green-700' :
                        source?.status === 'error'? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {source?.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {/* Prometheus Query Builder */}
      {showQueryBuilder && formData?.metricSource === 'prometheus' && (
        <PrometheusQueryBuilderComponent
          formData={formData}
          onChange={onChange}
          errors={errors}
        />
      )}
    </div>
  );
};

export default APIIntegrationSection;