import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Settings, 
  Save, 
  RotateCcw, 
  Activity, 
  AlertCircle,
  Eye,
  EyeOff,
  HelpCircle
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const ConfigurationPanel = ({ 
  selectedSource, 
  onUpdateSource, 
  onTestConnection,
  connectionStatus 
}) => {
  const [formData, setFormData] = useState({});
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (selectedSource) {
      setFormData({
        name: selectedSource?.name || '',
        endpointUrl: selectedSource?.endpointUrl || '',
        protocol: selectedSource?.protocol || 'http',
        authMethod: selectedSource?.authMethod || 'none',
        apiKey: selectedSource?.authCredentials?.apiKey || '',
        bearerToken: selectedSource?.authCredentials?.bearerToken || '',
        username: selectedSource?.authCredentials?.username || '',
        password: selectedSource?.authCredentials?.password || '',
        headerName: selectedSource?.authCredentials?.headerName || '',
        headerValue: selectedSource?.authCredentials?.headerValue || '',
        port: selectedSource?.configuration?.port || '',
        timeout: selectedSource?.configuration?.timeout || 30,
        rateLimit: selectedSource?.configuration?.rateLimit || 60,
        retryAttempts: selectedSource?.configuration?.retryAttempts || 3,
        userAgent: selectedSource?.configuration?.userAgent || '',
        customHeaders: selectedSource?.configuration?.customHeaders ? 
          JSON.stringify(selectedSource?.configuration?.customHeaders, null, 2) : '{}',
        samplingRate: selectedSource?.samplingRate || 1.0,
        retentionDays: selectedSource?.retentionDays || 30
      });
      setValidationErrors({});
    } else {
      setFormData({});
    }
  }, [selectedSource]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear validation error for this field
    if (validationErrors?.[field]) {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors?.[field];
        return newErrors;
      });
    }
  };

  const validateForm = () => {
    const errors = {};
    
    if (!formData?.name?.trim()) {
      errors.name = 'Name is required';
    }
    
    if (!formData?.endpointUrl?.trim()) {
      errors.endpointUrl = 'Endpoint URL is required';
    } else {
      try {
        new URL(formData.endpointUrl);
      } catch {
        errors.endpointUrl = 'Invalid URL format';
      }
    }
    
    if (formData?.port && (isNaN(formData?.port) || formData?.port < 1 || formData?.port > 65535)) {
      errors.port = 'Port must be between 1 and 65535';
    }
    
    if (formData?.timeout && (isNaN(formData?.timeout) || formData?.timeout < 1)) {
      errors.timeout = 'Timeout must be at least 1 second';
    }
    
    if (formData?.samplingRate && (isNaN(formData?.samplingRate) || formData?.samplingRate < 0 || formData?.samplingRate > 1)) {
      errors.samplingRate = 'Sampling rate must be between 0 and 1';
    }
    
    if (formData?.customHeaders) {
      try {
        JSON.parse(formData?.customHeaders);
      } catch {
        errors.customHeaders = 'Invalid JSON format';
      }
    }
    
    return errors;
  };

  const handleSave = async () => {
    const errors = validateForm();
    if (Object.keys(errors)?.length > 0) {
      setValidationErrors(errors);
      return;
    }
    
    setIsUpdating(true);
    
    try {
      const updates = {
        name: formData?.name,
        endpointUrl: formData?.endpointUrl,
        protocol: formData?.protocol,
        authMethod: formData?.authMethod,
        authCredentials: {
          apiKey: formData?.apiKey || null,
          bearerToken: formData?.bearerToken || null,
          username: formData?.username || null,
          password: formData?.password || null,
          headerName: formData?.headerName || null,
          headerValue: formData?.headerValue || null
        },
        configuration: {
          port: formData?.port ? parseInt(formData?.port) : null,
          timeout: parseInt(formData?.timeout),
          rateLimit: parseInt(formData?.rateLimit),
          retryAttempts: parseInt(formData?.retryAttempts),
          userAgent: formData?.userAgent || null,
          customHeaders: formData?.customHeaders ? JSON.parse(formData?.customHeaders) : {}
        },
        samplingRate: parseFloat(formData?.samplingRate),
        retentionDays: parseInt(formData?.retentionDays)
      };
      
      await onUpdateSource(selectedSource?.id, updates);
    } catch (error) {
      setValidationErrors({ general: error?.message });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleReset = () => {
    if (selectedSource) {
      setFormData({
        name: selectedSource?.name || '',
        endpointUrl: selectedSource?.endpointUrl || '',
        protocol: selectedSource?.protocol || 'http',
        authMethod: selectedSource?.authMethod || 'none',
        // ... reset all fields
      });
      setValidationErrors({});
    }
  };

  const handleTestConnection = async () => {
    if (selectedSource) {
      await onTestConnection(selectedSource);
    }
  };

  if (!selectedSource) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="text-center py-12">
          <Settings className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Select a Connection
          </h3>
          <p className="text-gray-500">
            Choose a metric source from the left panel to configure its settings
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Configuration</h2>
            <p className="text-sm text-gray-600">{selectedSource?.name}</p>
          </div>
          <Button
            size="sm"
            onClick={handleTestConnection}
            className="flex items-center gap-2"
          >
            <Activity className="w-4 h-4" />
            Test Connection
          </Button>
        </div>
      </div>
      <div className="p-6 space-y-6">
        {/* Connection Status */}
        {connectionStatus && (
          <div className={`p-4 rounded-lg border ${
            connectionStatus?.status === 'active' ?'bg-green-50 border-green-200' 
              : connectionStatus?.status === 'error' ?'bg-red-50 border-red-200' :'bg-yellow-50 border-yellow-200'
          }`}>
            <div className="flex items-center gap-2 mb-2">
              {connectionStatus?.status === 'active' && <Activity className="w-4 h-4 text-green-600" />}
              {connectionStatus?.status === 'error' && <AlertCircle className="w-4 h-4 text-red-600" />}
              <span className={`text-sm font-medium ${
                connectionStatus?.status === 'active' ? 'text-green-700' :
                connectionStatus?.status === 'error' ? 'text-red-700' : 'text-yellow-700'
              }`}>
                {connectionStatus?.status === 'active' ? 'Connected' : 
                 connectionStatus?.status === 'error' ? 'Connection Failed' : 'Pending'}
              </span>
            </div>
            {connectionStatus?.testResult && (
              <p className={`text-xs ${
                connectionStatus?.status === 'active' ? 'text-green-600' :
                connectionStatus?.status === 'error' ? 'text-red-600' : 'text-yellow-600'
              }`}>
                {connectionStatus?.testResult?.message}
              </p>
            )}
          </div>
        )}

        {/* General Errors */}
        {validationErrors?.general && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span className="text-sm text-red-700">{validationErrors?.general}</span>
            </div>
          </div>
        )}

        {/* Basic Configuration */}
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-gray-900">Basic Settings</h3>
          
          <div>
            <Input
              label="Name"
              value={formData?.name || ''}
              onChange={(e) => handleInputChange('name', e?.target?.value)}
              error={validationErrors?.name}
              placeholder="My Prometheus Server"
            />
          </div>

          <div>
            <Input
              label="Endpoint URL"
              value={formData?.endpointUrl || ''}
              onChange={(e) => handleInputChange('endpointUrl', e?.target?.value)}
              error={validationErrors?.endpointUrl}
              placeholder="https://prometheus.example.com"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Protocol
              </label>
              <select
                value={formData?.protocol || 'http'}
                onChange={(e) => handleInputChange('protocol', e?.target?.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="http">HTTP</option>
                <option value="grpc">gRPC</option>
                <option value="tcp">TCP</option>
                <option value="udp">UDP</option>
                <option value="websocket">WebSocket</option>
              </select>
            </div>

            <div>
              <Input
                label="Port"
                type="number"
                value={formData?.port || ''}
                onChange={(e) => handleInputChange('port', e?.target?.value)}
                error={validationErrors?.port}
                placeholder="9090"
              />
            </div>
          </div>
        </div>

        {/* Authentication */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-900">Authentication</h3>
            <button
              onClick={() => setShowCredentials(!showCredentials)}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
            >
              {showCredentials ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {showCredentials ? 'Hide' : 'Show'} Credentials
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Authentication Method
            </label>
            <select
              value={formData?.authMethod || 'none'}
              onChange={(e) => handleInputChange('authMethod', e?.target?.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="none">None</option>
              <option value="api_key">API Key</option>
              <option value="bearer_token">Bearer Token</option>
              <option value="basic_auth">Basic Auth</option>
              <option value="custom_header">Custom Header</option>
            </select>
          </div>

          {/* Auth Credentials Fields */}
          {formData?.authMethod === 'api_key' && showCredentials && (
            <Input
              label="API Key"
              type="password"
              value={formData?.apiKey || ''}
              onChange={(e) => handleInputChange('apiKey', e?.target?.value)}
              placeholder="Your API key"
            />
          )}

          {formData?.authMethod === 'bearer_token' && showCredentials && (
            <Input
              label="Bearer Token"
              type="password"
              value={formData?.bearerToken || ''}
              onChange={(e) => handleInputChange('bearerToken', e?.target?.value)}
              placeholder="Your bearer token"
            />
          )}

          {formData?.authMethod === 'basic_auth' && showCredentials && (
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Username"
                value={formData?.username || ''}
                onChange={(e) => handleInputChange('username', e?.target?.value)}
                placeholder="Username"
              />
              <Input
                label="Password"
                type="password"
                value={formData?.password || ''}
                onChange={(e) => handleInputChange('password', e?.target?.value)}
                placeholder="Password"
              />
            </div>
          )}

          {formData?.authMethod === 'custom_header' && showCredentials && (
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Header Name"
                value={formData?.headerName || ''}
                onChange={(e) => handleInputChange('headerName', e?.target?.value)}
                placeholder="X-Custom-Auth"
              />
              <Input
                label="Header Value"
                type="password"
                value={formData?.headerValue || ''}
                onChange={(e) => handleInputChange('headerValue', e?.target?.value)}
                placeholder="Header value"
              />
            </div>
          )}
        </div>

        {/* Advanced Settings */}
        <div className="space-y-4">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-sm font-medium text-gray-900 hover:text-gray-700"
          >
            <Settings className="w-4 h-4" />
            Advanced Settings
            <motion.div
              animate={{ rotate: showAdvanced ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </motion.div>
          </button>

          {showAdvanced && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Timeout (seconds)"
                  type="number"
                  value={formData?.timeout || 30}
                  onChange={(e) => handleInputChange('timeout', e?.target?.value)}
                  error={validationErrors?.timeout}
                />
                <Input
                  label="Rate Limit (req/min)"
                  type="number"
                  value={formData?.rateLimit || 60}
                  onChange={(e) => handleInputChange('rateLimit', e?.target?.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Retry Attempts"
                  type="number"
                  value={formData?.retryAttempts || 3}
                  onChange={(e) => handleInputChange('retryAttempts', e?.target?.value)}
                />
                <Input
                  label="Sampling Rate (0-1)"
                  type="number"
                  step="0.1"
                  value={formData?.samplingRate || 1.0}
                  onChange={(e) => handleInputChange('samplingRate', e?.target?.value)}
                  error={validationErrors?.samplingRate}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="User Agent"
                  value={formData?.userAgent || ''}
                  onChange={(e) => handleInputChange('userAgent', e?.target?.value)}
                  placeholder="SLO-Manager/1.0"
                />
                <Input
                  label="Retention (days)"
                  type="number"
                  value={formData?.retentionDays || 30}
                  onChange={(e) => handleInputChange('retentionDays', e?.target?.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Custom Headers (JSON)
                  <HelpCircle className="w-3 h-3 inline ml-1 text-gray-400" />
                </label>
                <textarea
                  value={formData?.customHeaders || '{}'}
                  onChange={(e) => handleInputChange('customHeaders', e?.target?.value)}
                  rows={4}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
                  placeholder='{"X-Custom-Header": "value"}'
                />
                {validationErrors?.customHeaders && (
                  <p className="text-xs text-red-600 mt-1">{validationErrors?.customHeaders}</p>
                )}
              </div>
            </motion.div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t border-gray-200">
          <Button
            onClick={handleSave}
            disabled={isUpdating}
            className="flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {isUpdating ? 'Saving...' : 'Save Changes'}
          </Button>
          
          <Button
            variant="ghost"
            onClick={handleReset}
            className="flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ConfigurationPanel;