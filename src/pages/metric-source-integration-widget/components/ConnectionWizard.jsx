import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  Activity,
  Database,
  Globe,
  Key,
  Settings,
  AlertCircle
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Icon from '../../../components/AppIcon';


const ConnectionWizard = ({ isOpen, onClose, onSubmit, availableTypes }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    provider: '',
    name: '',
    endpointUrl: '',
    protocol: 'http',
    port: '',
    authMethod: 'none',
    authCredentials: {},
    timeout: 30,
    rateLimit: 60,
    retryAttempts: 3,
    samplingRate: 1.0,
    retentionDays: 30,
    customHeaders: {},
    userAgent: 'SLO-Manager/1.0'
  });
  const [validationErrors, setValidationErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const steps = [
    {
      id: 'provider',
      title: 'Choose Provider',
      icon: Database,
      description: 'Select your telemetry data source provider'
    },
    {
      id: 'connection',
      title: 'Connection Details',
      icon: Globe,
      description: 'Configure connection parameters'
    },
    {
      id: 'authentication',
      title: 'Authentication',
      icon: Key,
      description: 'Set up authentication credentials'
    },
    {
      id: 'advanced',
      title: 'Advanced Options',
      icon: Settings,
      description: 'Configure advanced settings and policies'
    },
    {
      id: 'review',
      title: 'Review & Test',
      icon: Check,
      description: 'Review configuration and test connection'
    }
  ];

  const providerTemplates = {
    prometheus: {
      name: 'Prometheus Server',
      endpointUrl: 'http://localhost:9090',
      port: '9090',
      authMethod: 'none'
    },
    datadog: {
      name: 'DataDog API',
      endpointUrl: 'https://api.datadoghq.com',
      port: '',
      authMethod: 'api_key'
    },
    newrelic: {
      name: 'New Relic API',
      endpointUrl: 'https://api.newrelic.com',
      port: '',
      authMethod: 'api_key'
    },
    grafana: {
      name: 'Grafana API',
      endpointUrl: 'http://localhost:3000',
      port: '3000',
      authMethod: 'basic_auth'
    },
    cloudwatch: {
      name: 'AWS CloudWatch',
      endpointUrl: 'https://monitoring.amazonaws.com',
      port: '',
      authMethod: 'custom_header'
    },
    stackdriver: {
      name: 'Google Cloud Monitoring',
      endpointUrl: 'https://monitoring.googleapis.com',
      port: '',
      authMethod: 'bearer_token'
    },
    supabase: {
      name: 'Supabase SLO Calculator',
      endpointUrl: 'application-id-here',
      port: '',
      authMethod: 'none'
    }
  };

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

  const handleProviderSelect = (providerId) => {
    const template = providerTemplates?.[providerId] || {};
    setFormData(prev => ({
      ...prev,
      provider: providerId,
      ...template
    }));
  };

  const validateStep = (stepIndex) => {
    const errors = {};
    
    switch (stepIndex) {
      case 0: // Provider
        if (!formData?.provider) {
          errors.provider = 'Please select a provider';
        }
        break;
        
      case 1: // Connection
        if (!formData?.name?.trim()) {
          errors.name = 'Name is required';
        }
        if (!formData?.endpointUrl?.trim()) {
          errors.endpointUrl = 'Endpoint URL is required';
        } else if (formData?.provider !== 'supabase') {
          try {
            new URL(formData.endpointUrl);
          } catch {
            errors.endpointUrl = 'Invalid URL format';
          }
        }
        if (formData?.port && (isNaN(formData?.port) || formData?.port < 1 || formData?.port > 65535)) {
          errors.port = 'Port must be between 1 and 65535';
        }
        break;
        
      case 2: // Authentication
        if (formData?.authMethod === 'api_key' && !formData?.authCredentials?.apiKey) {
          errors.apiKey = 'API Key is required';
        }
        if (formData?.authMethod === 'bearer_token' && !formData?.authCredentials?.bearerToken) {
          errors.bearerToken = 'Bearer Token is required';
        }
        if (formData?.authMethod === 'basic_auth') {
          if (!formData?.authCredentials?.username) {
            errors.username = 'Username is required';
          }
          if (!formData?.authCredentials?.password) {
            errors.password = 'Password is required';
          }
        }
        break;
        
      case 3: // Advanced
        if (formData?.timeout && (isNaN(formData?.timeout) || formData?.timeout < 1)) {
          errors.timeout = 'Timeout must be at least 1 second';
        }
        if (formData?.samplingRate && (isNaN(formData?.samplingRate) || formData?.samplingRate < 0 || formData?.samplingRate > 1)) {
          errors.samplingRate = 'Sampling rate must be between 0 and 1';
        }
        break;
    }
    
    return errors;
  };

  const handleNext = () => {
    const errors = validateStep(currentStep);
    if (Object.keys(errors)?.length > 0) {
      setValidationErrors(errors);
      return;
    }
    
    setValidationErrors({});
    if (currentStep < steps?.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    const errors = validateStep(currentStep);
    if (Object.keys(errors)?.length > 0) {
      setValidationErrors(errors);
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      await onSubmit(formData);
    } catch (error) {
      setValidationErrors({ general: error?.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 0: // Provider Selection
        return (
          <div className="space-y-4">
            <div className="text-center mb-6">
              <Database className="w-12 h-12 text-blue-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Choose Your Data Source
              </h3>
              <p className="text-gray-600">
                Select the telemetry platform you want to connect to
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {availableTypes?.map(type => (
                <motion.button
                  key={type?.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleProviderSelect(type?.id)}
                  className={`p-4 border-2 rounded-lg text-left transition-all ${
                    formData?.provider === type?.id
                      ? 'border-blue-500 bg-blue-50' :'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <type.icon className={`w-6 h-6 ${
                      formData?.provider === type?.id ? 'text-blue-500' : 'text-gray-400'
                    }`} />
                    <div>
                      <div className="font-medium text-gray-900">{type?.label}</div>
                      <div className="text-xs text-gray-500 capitalize">{type?.id}</div>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
            {validationErrors?.provider && (
              <p className="text-sm text-red-600 mt-2">{validationErrors?.provider}</p>
            )}
          </div>
        );
        
      case 1: // Connection Details
        return (
          <div className="space-y-4">
            <div className="text-center mb-6">
              <Globe className="w-12 h-12 text-blue-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Connection Details
              </h3>
              <p className="text-gray-600">
                Configure how to connect to your {formData?.provider} instance
              </p>
            </div>
            <Input
              label="Connection Name"
              value={formData?.name}
              onChange={(e) => handleInputChange('name', e?.target?.value)}
              error={validationErrors?.name}
              placeholder="My Prometheus Server"
            />
            <Input
              label={formData?.provider === 'supabase' ? 'Application ID' : 'Endpoint URL'}
              value={formData?.endpointUrl}
              onChange={(e) => handleInputChange('endpointUrl', e?.target?.value)}
              error={validationErrors?.endpointUrl}
              placeholder={formData?.provider === 'supabase' ? 'application-uuid-here' : 'https://prometheus.example.com'}
            />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Protocol
                </label>
                <select
                  value={formData?.protocol}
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
              
              <Input
                label="Port (Optional)"
                type="number"
                value={formData?.port}
                onChange={(e) => handleInputChange('port', e?.target?.value)}
                error={validationErrors?.port}
                placeholder="9090"
              />
            </div>
          </div>
        );
        
      case 2: // Authentication
        return (
          <div className="space-y-4">
            <div className="text-center mb-6">
              <Key className="w-12 h-12 text-blue-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Authentication
              </h3>
              <p className="text-gray-600">
                Configure authentication for your data source
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Authentication Method
              </label>
              <select
                value={formData?.authMethod}
                onChange={(e) => handleInputChange('authMethod', e?.target?.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="none">None</option>
                <option value="api_key">API Key</option>
                <option value="bearer_token">Bearer Token</option>
                <option value="basic_auth">Basic Authentication</option>
                <option value="custom_header">Custom Header</option>
              </select>
            </div>
            {formData?.authMethod === 'api_key' && (
              <Input
                label="API Key"
                type="password"
                value={formData?.authCredentials?.apiKey || ''}
                onChange={(e) => handleInputChange('authCredentials', { 
                  ...formData?.authCredentials, 
                  apiKey: e?.target?.value 
                })}
                error={validationErrors?.apiKey}
                placeholder="Your API key"
              />
            )}
            {formData?.authMethod === 'bearer_token' && (
              <Input
                label="Bearer Token"
                type="password"
                value={formData?.authCredentials?.bearerToken || ''}
                onChange={(e) => handleInputChange('authCredentials', { 
                  ...formData?.authCredentials, 
                  bearerToken: e?.target?.value 
                })}
                error={validationErrors?.bearerToken}
                placeholder="Your bearer token"
              />
            )}
            {formData?.authMethod === 'basic_auth' && (
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Username"
                  value={formData?.authCredentials?.username || ''}
                  onChange={(e) => handleInputChange('authCredentials', { 
                    ...formData?.authCredentials, 
                    username: e?.target?.value 
                  })}
                  error={validationErrors?.username}
                  placeholder="Username"
                />
                <Input
                  label="Password"
                  type="password"
                  value={formData?.authCredentials?.password || ''}
                  onChange={(e) => handleInputChange('authCredentials', { 
                    ...formData?.authCredentials, 
                    password: e?.target?.value 
                  })}
                  error={validationErrors?.password}
                  placeholder="Password"
                />
              </div>
            )}
            {formData?.authMethod === 'custom_header' && (
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Header Name"
                  value={formData?.authCredentials?.headerName || ''}
                  onChange={(e) => handleInputChange('authCredentials', { 
                    ...formData?.authCredentials, 
                    headerName: e?.target?.value 
                  })}
                  placeholder="X-API-Key"
                />
                <Input
                  label="Header Value"
                  type="password"
                  value={formData?.authCredentials?.headerValue || ''}
                  onChange={(e) => handleInputChange('authCredentials', { 
                    ...formData?.authCredentials, 
                    headerValue: e?.target?.value 
                  })}
                  placeholder="Header value"
                />
              </div>
            )}
          </div>
        );
        
      case 3: // Advanced Options
        return (
          <div className="space-y-4">
            <div className="text-center mb-6">
              <Settings className="w-12 h-12 text-blue-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Advanced Configuration
              </h3>
              <p className="text-gray-600">
                Fine-tune connection behavior and data handling
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Timeout (seconds)"
                type="number"
                value={formData?.timeout}
                onChange={(e) => handleInputChange('timeout', e?.target?.value)}
                error={validationErrors?.timeout}
              />
              <Input
                label="Rate Limit (req/min)"
                type="number"
                value={formData?.rateLimit}
                onChange={(e) => handleInputChange('rateLimit', e?.target?.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Retry Attempts"
                type="number"
                value={formData?.retryAttempts}
                onChange={(e) => handleInputChange('retryAttempts', e?.target?.value)}
              />
              <Input
                label="Sampling Rate (0-1)"
                type="number"
                step="0.1"
                value={formData?.samplingRate}
                onChange={(e) => handleInputChange('samplingRate', e?.target?.value)}
                error={validationErrors?.samplingRate}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="User Agent"
                value={formData?.userAgent}
                onChange={(e) => handleInputChange('userAgent', e?.target?.value)}
                placeholder="SLO-Manager/1.0"
              />
              <Input
                label="Retention (days)"
                type="number"
                value={formData?.retentionDays}
                onChange={(e) => handleInputChange('retentionDays', e?.target?.value)}
              />
            </div>
          </div>
        );
        
      case 4: // Review
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <Check className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Review Configuration
              </h3>
              <p className="text-gray-600">
                Verify your settings before creating the connection
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Provider:</span>
                <span className="text-sm font-medium text-gray-900 capitalize">{formData?.provider}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Name:</span>
                <span className="text-sm font-medium text-gray-900">{formData?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Endpoint:</span>
                <span className="text-sm font-medium text-gray-900 truncate max-w-48">{formData?.endpointUrl}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Protocol:</span>
                <span className="text-sm font-medium text-gray-900 uppercase">{formData?.protocol}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Authentication:</span>
                <span className="text-sm font-medium text-gray-900">{formData?.authMethod === 'none' ? 'None' : 'Configured'}</span>
              </div>
            </div>
            {validationErrors?.general && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600" />
                  <span className="text-sm text-red-700">{validationErrors?.general}</span>
                </div>
              </div>
            )}
          </div>
        );
        
      default:
        return null;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Add New Metric Source
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Step {currentStep + 1} of {steps?.length}: {steps?.[currentStep]?.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Progress Steps */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            {steps?.map((step, index) => {
              const Icon = step?.icon;
              const isActive = index === currentStep;
              const isCompleted = index < currentStep;
              
              return (
                <div key={step?.id} className="flex items-center">
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                    isCompleted 
                      ? 'bg-green-500 border-green-500 text-white'
                      : isActive
                      ? 'bg-blue-500 border-blue-500 text-white' :'border-gray-300 text-gray-400'
                  }`}>
                    {isCompleted ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  {index < steps?.length - 1 && (
                    <div className={`w-12 h-px ml-2 ${
                      isCompleted ? 'bg-green-500' : 'bg-gray-300'
                    }`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {renderStepContent()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <Button
            variant="ghost"
            onClick={handlePrevious}
            disabled={currentStep === 0}
            className="flex items-center gap-2"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              onClick={onClose}
            >
              Cancel
            </Button>
            
            {currentStep < steps?.length - 1 ? (
              <Button
                onClick={handleNext}
                className="flex items-center gap-2"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex items-center gap-2"
              >
                <Activity className="w-4 h-4" />
                {isSubmitting ? 'Creating...' : 'Create Connection'}
              </Button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default ConnectionWizard;