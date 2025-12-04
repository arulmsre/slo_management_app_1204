import React, { useState, useEffect } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';
import metricSourceService from '../../../services/metricSourceService';

const MetricSourceModal = ({ isOpen, onClose, onSourceCreated }) => {
  const [formData, setFormData] = useState({
    name: '',
    provider: '',
    endpointUrl: '',
    port: '',
    authMethod: 'none',
    apiKey: '',
    bearerToken: '',
    username: '',
    password: '',
    customHeaderName: '',
    customHeaderValue: '',
    queryTemplate: '',
    timeout: 30,
    rateLimit: 60,
    retryAttempts: 3,
    userAgent: '',
    customHeaders: ''
  });
  
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);

  const providers = [
    { 
      value: 'prometheus', 
      label: 'Prometheus', 
      icon: 'Activity',
      description: 'Time-series monitoring system',
      defaultPort: '9090'
    },
    { 
      value: 'datadog', 
      label: 'Datadog', 
      icon: 'BarChart',
      description: 'Cloud monitoring platform',
      defaultPort: '443'
    },
    { 
      value: 'newrelic', 
      label: 'New Relic', 
      icon: 'TrendingUp',
      description: 'Application performance monitoring',
      defaultPort: '443'
    },
    { 
      value: 'grafana', 
      label: 'Grafana', 
      icon: 'PieChart',
      description: 'Analytics and monitoring platform',
      defaultPort: '3000'
    },
    { 
      value: 'cloudwatch', 
      label: 'AWS CloudWatch', 
      icon: 'Cloud',
      description: 'Amazon Web Services monitoring',
      defaultPort: '443'
    },
    { 
      value: 'stackdriver', 
      label: 'Google Cloud Monitoring', 
      icon: 'Globe',
      description: 'Google Cloud Platform monitoring',
      defaultPort: '443'
    }
  ];

  const authMethods = [
    { value: 'none', label: 'No Authentication' },
    { value: 'api_key', label: 'API Key' },
    { value: 'bearer_token', label: 'Bearer Token' },
    { value: 'basic_auth', label: 'Basic Authentication' },
    { value: 'custom_header', label: 'Custom Header' }
  ];

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: '',
        provider: '',
        endpointUrl: '',
        port: '',
        authMethod: 'none',
        apiKey: '',
        bearerToken: '',
        username: '',
        password: '',
        customHeaderName: '',
        customHeaderValue: '',
        queryTemplate: '',
        timeout: 30,
        rateLimit: 60,
        retryAttempts: 3,
        userAgent: '',
        customHeaders: ''
      });
      setErrors({});
      setConnectionStatus(null);
    }
  }, [isOpen]);

  // Update port when provider changes
  useEffect(() => {
    if (formData?.provider) {
      const selectedProvider = providers?.find(p => p?.value === formData?.provider);
      if (selectedProvider && !formData?.port) {
        setFormData(prev => ({
          ...prev,
          port: selectedProvider?.defaultPort
        }));
      }
    }
  }, [formData?.provider]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error for this field
    if (errors?.[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: null
      }));
    }
    
    // Clear connection status when config changes
    if (['endpointUrl', 'port', 'authMethod', 'apiKey', 'bearerToken']?.includes(field)) {
      setConnectionStatus(null);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData?.name?.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData?.provider) {
      newErrors.provider = 'Provider is required';
    }

    if (!formData?.endpointUrl?.trim()) {
      newErrors.endpointUrl = 'Endpoint URL is required';
    } else {
      try {
        new URL(formData?.endpointUrl);
      } catch {
        newErrors.endpointUrl = 'Invalid URL format';
      }
    }

    // Authentication-specific validation
    if (formData?.authMethod === 'api_key' && !formData?.apiKey?.trim()) {
      newErrors.apiKey = 'API Key is required';
    }

    if (formData?.authMethod === 'bearer_token' && !formData?.bearerToken?.trim()) {
      newErrors.bearerToken = 'Bearer Token is required';
    }

    if (formData?.authMethod === 'basic_auth') {
      if (!formData?.username?.trim()) {
        newErrors.username = 'Username is required';
      }
      if (!formData?.password?.trim()) {
        newErrors.password = 'Password is required';
      }
    }

    if (formData?.authMethod === 'custom_header') {
      if (!formData?.customHeaderName?.trim()) {
        newErrors.customHeaderName = 'Header name is required';
      }
      if (!formData?.customHeaderValue?.trim()) {
        newErrors.customHeaderValue = 'Header value is required';
      }
    }

    // Validate custom headers JSON
    if (formData?.customHeaders?.trim()) {
      try {
        JSON.parse(formData?.customHeaders);
      } catch {
        newErrors.customHeaders = 'Invalid JSON format';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors)?.length === 0;
  };

  const handleTestConnection = async () => {
    if (!validateForm()) return;

    setIsTestingConnection(true);
    setConnectionStatus(null);

    try {
      const config = {
        provider: formData?.provider,
        endpointUrl: formData?.endpointUrl,
        port: formData?.port,
        authMethod: formData?.authMethod,
        authCredentials: {
          apiKey: formData?.apiKey,
          bearerToken: formData?.bearerToken,
          username: formData?.username,
          password: formData?.password,
          headerName: formData?.customHeaderName,
          headerValue: formData?.customHeaderValue
        },
        timeout: formData?.timeout,
        userAgent: formData?.userAgent,
        customHeaders: formData?.customHeaders ? JSON.parse(formData?.customHeaders) : {}
      };

      const result = await metricSourceService?.testConnection(config);
      setConnectionStatus(result);
    } catch (error) {
      setConnectionStatus({
        success: false,
        message: `Connection test failed: ${error?.message}`
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    
    if (!validateForm()) return;

    setIsLoading(true);

    try {
      const sourceConfig = {
        name: formData?.name,
        provider: formData?.provider,
        endpointUrl: formData?.endpointUrl,
        port: parseInt(formData?.port) || null,
        protocol: 'http',
        authMethod: formData?.authMethod,
        authCredentials: {
          ...(formData?.authMethod === 'api_key' && { apiKey: formData?.apiKey }),
          ...(formData?.authMethod === 'bearer_token' && { bearerToken: formData?.bearerToken }),
          ...(formData?.authMethod === 'basic_auth' && { 
            username: formData?.username, 
            password: formData?.password 
          }),
          ...(formData?.authMethod === 'custom_header' && { 
            headerName: formData?.customHeaderName, 
            headerValue: formData?.customHeaderValue 
          })
        },
        timeout: parseInt(formData?.timeout) || 30,
        rateLimit: parseInt(formData?.rateLimit) || 60,
        retryAttempts: parseInt(formData?.retryAttempts) || 3,
        userAgent: formData?.userAgent || 'SLO-Manager/1.0',
        customHeaders: formData?.customHeaders ? JSON.parse(formData?.customHeaders) : {},
        queryTemplate: formData?.queryTemplate,
        additionalConfig: {
          description: `${formData?.provider} metric source integration`
        }
      };

      const createdSource = await metricSourceService?.createMetricSource(sourceConfig);
      
      // Notify parent component
      if (onSourceCreated) {
        onSourceCreated(createdSource);
      }
      
      onClose();
    } catch (error) {
      setErrors({
        submit: error?.message || 'Failed to create metric source'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getSelectedProvider = () => {
    return providers?.find(p => p?.value === formData?.provider);
  };

  if (!isOpen) return null;

  const selectedProvider = getSelectedProvider();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <Icon name="Plus" size={16} className="text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Create Metric Source</h2>
              <p className="text-sm text-gray-600">Add a new monitoring system integration</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            iconName="X"
            iconPosition="left"
          />
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="font-medium text-gray-900">Basic Information</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Input
                  label="Source Name"
                  type="text"
                  placeholder="My Prometheus Server"
                  value={formData?.name}
                  onChange={(e) => handleInputChange('name', e?.target?.value)}
                  error={errors?.name}
                  required
                  description="Descriptive name for this metric source"
                />
              </div>
              
              <div>
                <Select
                  label="Provider"
                  placeholder="Select monitoring system"
                  options={providers?.map(provider => ({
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
                  value={formData?.provider}
                  onChange={(value) => handleInputChange('provider', value)}
                  error={errors?.provider}
                  required
                  searchable
                />
              </div>
            </div>
          </div>

          {/* Connection Details */}
          {selectedProvider && (
            <div className="space-y-4">
              <h3 className="font-medium text-gray-900">Connection Details</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <Input
                    label="Endpoint URL"
                    type="url"
                    placeholder={`https://your-${selectedProvider?.value}-instance.com`}
                    value={formData?.endpointUrl}
                    onChange={(e) => handleInputChange('endpointUrl', e?.target?.value)}
                    error={errors?.endpointUrl}
                    required
                    description="Base URL for the monitoring system API"
                  />
                </div>
                
                <div>
                  <Input
                    label="Port"
                    type="number"
                    placeholder={selectedProvider?.defaultPort}
                    value={formData?.port}
                    onChange={(e) => handleInputChange('port', e?.target?.value)}
                    error={errors?.port}
                    description="API port number"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Authentication */}
          {selectedProvider && (
            <div className="space-y-4">
              <h3 className="font-medium text-gray-900">Authentication</h3>
              
              <div>
                <Select
                  label="Authentication Method"
                  placeholder="Select authentication type"
                  options={authMethods}
                  value={formData?.authMethod}
                  onChange={(value) => handleInputChange('authMethod', value)}
                  error={errors?.authMethod}
                />
              </div>

              {/* Dynamic Authentication Fields */}
              {formData?.authMethod === 'api_key' && (
                <div>
                  <Input
                    label="API Key"
                    type="password"
                    placeholder="Enter your API key"
                    value={formData?.apiKey}
                    onChange={(e) => handleInputChange('apiKey', e?.target?.value)}
                    error={errors?.apiKey}
                    required
                  />
                </div>
              )}

              {formData?.authMethod === 'bearer_token' && (
                <div>
                  <Input
                    label="Bearer Token"
                    type="password"
                    placeholder="Enter your bearer token"
                    value={formData?.bearerToken}
                    onChange={(e) => handleInputChange('bearerToken', e?.target?.value)}
                    error={errors?.bearerToken}
                    required
                  />
                </div>
              )}

              {formData?.authMethod === 'basic_auth' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Input
                      label="Username"
                      type="text"
                      placeholder="API username"
                      value={formData?.username}
                      onChange={(e) => handleInputChange('username', e?.target?.value)}
                      error={errors?.username}
                      required
                    />
                  </div>
                  <div>
                    <Input
                      label="Password"
                      type="password"
                      placeholder="API password"
                      value={formData?.password}
                      onChange={(e) => handleInputChange('password', e?.target?.value)}
                      error={errors?.password}
                      required
                    />
                  </div>
                </div>
              )}

              {formData?.authMethod === 'custom_header' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Input
                      label="Header Name"
                      type="text"
                      placeholder="X-API-Key"
                      value={formData?.customHeaderName}
                      onChange={(e) => handleInputChange('customHeaderName', e?.target?.value)}
                      error={errors?.customHeaderName}
                      required
                    />
                  </div>
                  <div>
                    <Input
                      label="Header Value"
                      type="password"
                      placeholder="Header value"
                      value={formData?.customHeaderValue}
                      onChange={(e) => handleInputChange('customHeaderValue', e?.target?.value)}
                      error={errors?.customHeaderValue}
                      required
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Advanced Configuration */}
          <div className="space-y-4">
            <h3 className="font-medium text-gray-900">Advanced Configuration</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Input
                  label="Timeout (seconds)"
                  type="number"
                  placeholder="30"
                  min="5"
                  max="300"
                  value={formData?.timeout}
                  onChange={(e) => handleInputChange('timeout', e?.target?.value)}
                  error={errors?.timeout}
                />
              </div>
              
              <div>
                <Input
                  label="Rate Limit (req/min)"
                  type="number"
                  placeholder="60"
                  min="1"
                  max="1000"
                  value={formData?.rateLimit}
                  onChange={(e) => handleInputChange('rateLimit', e?.target?.value)}
                  error={errors?.rateLimit}
                />
              </div>
              
              <div>
                <Input
                  label="Retry Attempts"
                  type="number"
                  placeholder="3"
                  min="0"
                  max="10"
                  value={formData?.retryAttempts}
                  onChange={(e) => handleInputChange('retryAttempts', e?.target?.value)}
                  error={errors?.retryAttempts}
                />
              </div>
            </div>

            <div>
              <Input
                label="User Agent"
                type="text"
                placeholder="SLO-Manager/1.0"
                value={formData?.userAgent}
                onChange={(e) => handleInputChange('userAgent', e?.target?.value)}
                error={errors?.userAgent}
                description="Custom User-Agent header for requests"
              />
            </div>

            <div>
              <Input
                label="Custom Headers (JSON)"
                type="textarea"
                placeholder='{"X-Custom-Header": "value", "Accept": "application/json"}'
                value={formData?.customHeaders}
                onChange={(e) => handleInputChange('customHeaders', e?.target?.value)}
                error={errors?.customHeaders}
                description="Additional custom headers as JSON object"
                rows={3}
              />
            </div>

            {selectedProvider?.value === 'prometheus' && (
              <div>
                <Input
                  label="Default Query Template"
                  type="text"
                  placeholder="up{job='$job'}"
                  value={formData?.queryTemplate}
                  onChange={(e) => handleInputChange('queryTemplate', e?.target?.value)}
                  error={errors?.queryTemplate}
                  description="Default PromQL query template (optional)"
                />
              </div>
            )}
          </div>

          {/* Connection Test */}
          {selectedProvider && (
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <Icon 
                    name={connectionStatus?.success ? "CheckCircle" : connectionStatus?.success === false ? "XCircle" : "Wifi"}
                    size={20} 
                    className={
                      connectionStatus?.success 
                        ? "text-green-600" 
                        : connectionStatus?.success === false 
                          ? "text-red-600" :"text-gray-400"
                    } 
                  />
                  <span className="font-medium text-gray-900">Connection Test</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleTestConnection}
                  loading={isTestingConnection}
                  iconName="Zap"
                  iconPosition="left"
                  disabled={!formData?.endpointUrl}
                >
                  {isTestingConnection ? 'Testing...' : 'Test Connection'}
                </Button>
              </div>
              
              {connectionStatus && (
                <div className={`text-sm p-3 rounded ${
                  connectionStatus?.success 
                    ? 'bg-green-50 text-green-700 border border-green-200' :'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  <div className="flex items-start space-x-2">
                    <Icon 
                      name={connectionStatus?.success ? "CheckCircle" : "XCircle"} 
                      size={16} 
                      className="mt-0.5" 
                    />
                    <div>
                      <p className="font-medium">{connectionStatus?.message}</p>
                      {connectionStatus?.latency && (
                        <p className="text-xs mt-1">Latency: {connectionStatus?.latency}ms</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Error Display */}
          {errors?.submit && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <Icon name="XCircle" size={16} className="text-red-600 mt-0.5" />
                <div className="text-sm text-red-700">
                  <p className="font-medium">Failed to create metric source</p>
                  <p>{errors?.submit}</p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="default"
              loading={isLoading}
              iconName="Plus"
              iconPosition="left"
              disabled={!selectedProvider}
            >
              {isLoading ? 'Creating...' : 'Create Metric Source'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MetricSourceModal;