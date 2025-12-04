import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, Database, Key, Settings } from 'lucide-react';
import { telemetryService } from '../../../services/telemetryService';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Icon from '../../../components/AppIcon';


const DataSourceConfigPanel = ({ dataSource, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    source_type: 'metrics',
    endpoint_url: '',
    protocol: 'http',
    auth_method: 'none',
    auth_credentials: {},
    sampling_rate: 1.0,
    retention_days: 30,
    configuration: {}
  });
  const [loading, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [activeSection, setActiveSection] = useState('basic');

  useEffect(() => {
    if (dataSource) {
      setFormData({
        name: dataSource?.name || '',
        description: dataSource?.description || '',
        source_type: dataSource?.source_type || 'metrics',
        endpoint_url: dataSource?.endpoint_url || '',
        protocol: dataSource?.protocol || 'http',
        auth_method: dataSource?.auth_method || 'none',
        auth_credentials: dataSource?.auth_credentials || {},
        sampling_rate: dataSource?.sampling_rate || 1.0,
        retention_days: dataSource?.retention_days || 30,
        configuration: dataSource?.configuration || {}
      });
    }
  }, [dataSource]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    if (errors?.[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: null
      }));
    }
  };

  const handleAuthCredentialChange = (key, value) => {
    setFormData(prev => ({
      ...prev,
      auth_credentials: {
        ...prev?.auth_credentials,
        [key]: value
      }
    }));
  };

  const handleConfigurationChange = (key, value) => {
    setFormData(prev => ({
      ...prev,
      configuration: {
        ...prev?.configuration,
        [key]: value
      }
    }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData?.name?.trim()) {
      newErrors.name = 'Data source name is required';
    }

    if (!formData?.endpoint_url?.trim()) {
      newErrors.endpoint_url = 'Endpoint URL is required';
    } else {
      try {
        new URL(formData.endpoint_url);
      } catch {
        newErrors.endpoint_url = 'Please enter a valid URL';
      }
    }

    if (formData?.sampling_rate < 0 || formData?.sampling_rate > 1) {
      newErrors.sampling_rate = 'Sampling rate must be between 0 and 1';
    }

    if (formData?.retention_days < 1) {
      newErrors.retention_days = 'Retention must be at least 1 day';
    }

    setErrors(newErrors);
    return Object.keys(newErrors)?.length === 0;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    
    if (!validateForm()) return;

    try {
      setSaving(true);
      
      if (dataSource) {
        await telemetryService?.updateDataSource(dataSource?.id, formData);
      } else {
        await telemetryService?.createDataSource(formData);
      }
      
      onSave();
      onClose();
    } catch (error) {
      console.error('Error saving data source:', error);
      setErrors({ submit: 'Failed to save data source. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const getEndpointPlaceholder = () => {
    switch (formData?.source_type) {
      case 'metrics':
        return 'http://prometheus-server:9090';
      case 'logs':
        return 'https://api.datadoghq.com/api/v1/logs';
      case 'events':
        return 'https://api.segment.com/v1/track';
      case 'traces':
        return 'http://jaeger-collector:14268/api/traces';
      default:
        return 'https://your-telemetry-endpoint.com';
    }
  };

  const renderBasicConfiguration = () => (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Data Source Name *
        </label>
        <Input
          type="text"
          value={formData?.name}
          onChange={(e) => handleInputChange('name', e?.target?.value)}
          placeholder="e.g., Production Prometheus"
          error={errors?.name}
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
          placeholder="Brief description of this data source"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Telemetry Type *
          </label>
          <Select
            value={formData?.source_type}
            onChange={(e) => handleInputChange('source_type', e?.target?.value)}
          >
            <option value="metrics">Metrics</option>
            <option value="logs">Logs</option>
            <option value="events">Events</option>
            <option value="traces">Traces</option>
          </Select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Protocol
          </label>
          <Select
            value={formData?.protocol}
            onChange={(e) => handleInputChange('protocol', e?.target?.value)}
          >
            <option value="http">HTTP/HTTPS</option>
            <option value="grpc">gRPC</option>
            <option value="tcp">TCP</option>
            <option value="udp">UDP</option>
            <option value="websocket">WebSocket</option>
          </Select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Endpoint URL *
        </label>
        <Input
          type="url"
          value={formData?.endpoint_url}
          onChange={(e) => handleInputChange('endpoint_url', e?.target?.value)}
          placeholder={getEndpointPlaceholder()}
          error={errors?.endpoint_url}
        />
      </div>
    </div>
  );

  const renderAuthenticationConfiguration = () => (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Authentication Method
        </label>
        <Select
          value={formData?.auth_method}
          onChange={(e) => handleInputChange('auth_method', e?.target?.value)}
        >
          <option value="none">None</option>
          <option value="api_key">API Key</option>
          <option value="bearer_token">Bearer Token</option>
          <option value="basic_auth">Basic Authentication</option>
          <option value="oauth2">OAuth 2.0</option>
        </Select>
      </div>

      {formData?.auth_method === 'api_key' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            API Key
          </label>
          <Input
            type="password"
            value={formData?.auth_credentials?.api_key || ''}
            onChange={(e) => handleAuthCredentialChange('api_key', e?.target?.value)}
            placeholder="Enter your API key"
          />
        </div>
      )}

      {formData?.auth_method === 'bearer_token' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Bearer Token
          </label>
          <Input
            type="password"
            value={formData?.auth_credentials?.bearer_token || ''}
            onChange={(e) => handleAuthCredentialChange('bearer_token', e?.target?.value)}
            placeholder="Enter your bearer token"
          />
        </div>
      )}

      {formData?.auth_method === 'basic_auth' && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Username
            </label>
            <Input
              type="text"
              value={formData?.auth_credentials?.username || ''}
              onChange={(e) => handleAuthCredentialChange('username', e?.target?.value)}
              placeholder="Username"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <Input
              type="password"
              value={formData?.auth_credentials?.password || ''}
              onChange={(e) => handleAuthCredentialChange('password', e?.target?.value)}
              placeholder="Password"
            />
          </div>
        </div>
      )}

      {formData?.auth_method === 'oauth2' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Client ID
            </label>
            <Input
              type="text"
              value={formData?.auth_credentials?.client_id || ''}
              onChange={(e) => handleAuthCredentialChange('client_id', e?.target?.value)}
              placeholder="OAuth 2.0 Client ID"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Client Secret
            </label>
            <Input
              type="password"
              value={formData?.auth_credentials?.client_secret || ''}
              onChange={(e) => handleAuthCredentialChange('client_secret', e?.target?.value)}
              placeholder="OAuth 2.0 Client Secret"
            />
          </div>
        </div>
      )}
    </div>
  );

  const renderAdvancedConfiguration = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Sampling Rate (0-1)
          </label>
          <Input
            type="number"
            min="0"
            max="1"
            step="0.01"
            value={formData?.sampling_rate}
            onChange={(e) => handleInputChange('sampling_rate', parseFloat(e?.target?.value) || 0)}
            error={errors?.sampling_rate}
          />
          <p className="text-xs text-gray-500 mt-1">
            1.0 = 100% of data, 0.1 = 10% of data
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Retention (Days)
          </label>
          <Input
            type="number"
            min="1"
            value={formData?.retention_days}
            onChange={(e) => handleInputChange('retention_days', parseInt(e?.target?.value) || 1)}
            error={errors?.retention_days}
          />
        </div>
      </div>

      {formData?.source_type === 'metrics' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Metrics Path
            </label>
            <Input
              type="text"
              value={formData?.configuration?.metrics_path || ''}
              onChange={(e) => handleConfigurationChange('metrics_path', e?.target?.value)}
              placeholder="/metrics"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Query Path
            </label>
            <Input
              type="text"
              value={formData?.configuration?.query_path || ''}
              onChange={(e) => handleConfigurationChange('query_path', e?.target?.value)}
              placeholder="/api/v1/query"
            />
          </div>
        </div>
      )}

      {formData?.source_type === 'logs' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Log Format
            </label>
            <Select
              value={formData?.configuration?.log_format || 'json'}
              onChange={(e) => handleConfigurationChange('log_format', e?.target?.value)}
            >
              <option value="json">JSON</option>
              <option value="text">Plain Text</option>
              <option value="syslog">Syslog</option>
              <option value="apache">Apache</option>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Compression
            </label>
            <Select
              value={formData?.configuration?.compression || 'none'}
              onChange={(e) => handleConfigurationChange('compression', e?.target?.value)}
            >
              <option value="none">None</option>
              <option value="gzip">Gzip</option>
              <option value="lz4">LZ4</option>
            </Select>
          </div>
        </div>
      )}

      {formData?.source_type === 'traces' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Trace Format
            </label>
            <Select
              value={formData?.configuration?.format || 'otlp'}
              onChange={(e) => handleConfigurationChange('format', e?.target?.value)}
            >
              <option value="otlp">OpenTelemetry (OTLP)</option>
              <option value="jaeger">Jaeger</option>
              <option value="zipkin">Zipkin</option>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Batch Size
            </label>
            <Input
              type="number"
              min="1"
              value={formData?.configuration?.batch_size || 100}
              onChange={(e) => handleConfigurationChange('batch_size', parseInt(e?.target?.value) || 100)}
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {dataSource ? 'Edit Data Source' : 'Add Data Source'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex border-b border-gray-200">
          {[
            { id: 'basic', label: 'Basic', icon: Database },
            { id: 'auth', label: 'Authentication', icon: Key },
            { id: 'advanced', label: 'Advanced', icon: Settings }
          ]?.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveSection(id)}
              className={`flex items-center space-x-2 px-6 py-3 text-sm font-medium border-b-2 ${
                activeSection === id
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
            {activeSection === 'basic' && renderBasicConfiguration()}
            {activeSection === 'auth' && renderAuthenticationConfiguration()}
            {activeSection === 'advanced' && renderAdvancedConfiguration()}

            {errors?.submit && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center">
                  <AlertCircle className="w-5 h-5 text-red-500 mr-2" />
                  <span className="text-red-700">{errors?.submit}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {dataSource ? 'Update' : 'Create'} Data Source
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DataSourceConfigPanel;