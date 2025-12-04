import React, { useState, useEffect } from 'react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Icon from '../../../components/AppIcon';
import supabaseMetricSourceService from '../../../services/supabaseMetricSourceService';

const SupabaseMetricSourceModal = ({ isOpen, onClose, onSourceCreated }) => {
  const [loading, setLoading] = useState(false);
  const [connectionTesting, setConnectionTesting] = useState(false);
  const [logSources, setLogSources] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [formData, setFormData] = useState({
    name: 'Supabase Internal - dummy_application_logs',
    description: 'Internal Supabase connection to dummy_application_logs table for SLO metrics calculation',
    selectedTable: 'dummy_application_logs',
    serviceFilter: '',
    isDefault: false
  });
  const [error, setError] = useState('');
  const [step, setStep] = useState(1); // 1: Connection test, 2: Configuration, 3: Summary

  useEffect(() => {
    if (isOpen) {
      loadLogSources();
    }
  }, [isOpen]);

  const loadLogSources = async () => {
    try {
      setLoading(true);
      const sources = await supabaseMetricSourceService?.getAvailableLogSources();
      setLogSources(sources);
    } catch (error) {
      console.error('Error loading log sources:', error);
      setError(error?.message || 'Failed to load log sources');
    } finally {
      setLoading(false);
    }
  };

  const testConnection = async () => {
    try {
      setConnectionTesting(true);
      setError('');
      const result = await supabaseMetricSourceService?.testConnection();
      setConnectionStatus(result);
      
      if (result?.success) {
        setStep(2); // Move to configuration step
      } else {
        setError(result?.message || 'Connection test failed');
      }
    } catch (error) {
      console.error('Connection test failed:', error);
      setError(error?.message || 'Connection test failed');
      setConnectionStatus({ success: false, message: error?.message });
    } finally {
      setConnectionTesting(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleCreateSource = async () => {
    try {
      setLoading(true);
      setError('');
      
      const sourceConfig = {
        name: formData?.name,
        description: formData?.description,
        isDefault: formData?.isDefault,
        configuration: {
          ...formData,
          table_name: formData?.selectedTable,
          supports_real_time: true,
          query_capabilities: ['availability', 'latency', 'error_rate', 'throughput']
        }
      };
      
      const createdSource = await supabaseMetricSourceService?.createSupabaseMetricSource(sourceConfig);
      
      onSourceCreated?.(createdSource);
      onClose();
    } catch (error) {
      console.error('Error creating Supabase metric source:', error);
      setError(error?.message || 'Failed to create metric source');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep(1);
    setConnectionStatus(null);
    setError('');
    setFormData({
      name: 'Supabase Internal - dummy_application_logs',
      description: 'Internal Supabase connection to dummy_application_logs table for SLO metrics calculation',
      selectedTable: 'dummy_application_logs',
      serviceFilter: '',
      isDefault: false
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg border border-border shadow-elevation-3 w-full max-w-2xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <Icon name="Database" size={20} className="text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Connect Supabase Metric Source</h2>
              <p className="text-sm text-muted-foreground">
                Connect to dummy_application_logs table for SLO metrics
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleClose}>
            <Icon name="X" size={16} />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* Step 1: Connection Test */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Icon name="Database" size={24} className="text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  Supabase Internal Connection
                </h3>
                <p className="text-muted-foreground">
                  Test connection to your Supabase dummy_application_logs table
                </p>
              </div>

              {/* Available Tables Preview */}
              {logSources?.length > 0 && (
                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-foreground mb-3">Available Log Tables</h4>
                  {logSources?.map((source, index) => (
                    <div key={index} className="flex items-start space-x-3 p-3 bg-background rounded border">
                      <Icon name="Table" size={16} className="text-primary mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-foreground">{source?.tableName}</p>
                        <p className="text-xs text-muted-foreground">{source?.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Records: {source?.rowCount?.toLocaleString() || 0}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {connectionStatus && (
                <div className={`p-4 rounded-lg border ${
                  connectionStatus?.success 
                    ? 'bg-green-50 border-green-200 text-green-800' :'bg-red-50 border-red-200 text-red-800'
                }`}>
                  <div className="flex items-center space-x-2">
                    <Icon 
                      name={connectionStatus?.success ? 'CheckCircle' : 'AlertCircle'} 
                      size={16} 
                    />
                    <span className="text-sm font-medium">
                      {connectionStatus?.message || 'Connection test completed'}
                    </span>
                  </div>
                  {connectionStatus?.success && connectionStatus?.data && (
                    <div className="mt-2 text-xs">
                      <p>Available Services: {connectionStatus?.data?.available_services?.join(', ') || 'None'}</p>
                      <p>Available Applications: {connectionStatus?.data?.available_applications?.join(', ') || 'None'}</p>
                      <p>Total Logs: {connectionStatus?.data?.total_logs || 0}</p>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <Icon name="AlertCircle" size={16} className="text-red-500" />
                    <span className="text-sm text-red-800 font-medium">{error}</span>
                  </div>
                </div>
              )}

              <Button
                onClick={testConnection}
                loading={connectionTesting}
                iconName="Zap"
                iconPosition="left"
                className="w-full"
                disabled={loading}
              >
                {connectionTesting ? 'Testing Connection...' : 'Test Connection'}
              </Button>
            </div>
          )}

          {/* Step 2: Configuration */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Icon name="CheckCircle" size={24} className="text-green-600" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  Connection Successful
                </h3>
                <p className="text-muted-foreground">
                  Configure your Supabase metric source settings
                </p>
              </div>

              <div className="space-y-4">
                <Input
                  label="Source Name"
                  type="text"
                  value={formData?.name}
                  onChange={(e) => handleInputChange('name', e?.target?.value)}
                  placeholder="Enter a descriptive name for this source"
                  required
                />

                <Input
                  label="Description"
                  type="textarea"
                  value={formData?.description}
                  onChange={(e) => handleInputChange('description', e?.target?.value)}
                  placeholder="Describe what this metric source monitors"
                  rows={3}
                />

                <Select
                  label="Log Table"
                  options={logSources?.map(source => ({
                    value: source?.tableName,
                    label: source?.tableName,
                    description: `${source?.rowCount} records - ${source?.description}`
                  })) || []}
                  value={formData?.selectedTable}
                  onChange={(value) => handleInputChange('selectedTable', value)}
                  description="Select which log table to use for metrics"
                />

                <Input
                  label="Service Filter (Optional)"
                  type="text"
                  value={formData?.serviceFilter}
                  onChange={(e) => handleInputChange('serviceFilter', e?.target?.value)}
                  placeholder="Filter by service name (leave empty for all services)"
                  description="Optional filter to limit metrics to specific services"
                />

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="isDefault"
                    checked={formData?.isDefault}
                    onChange={(e) => handleInputChange('isDefault', e?.target?.checked)}
                    className="rounded border-border text-primary focus:ring-primary"
                  />
                  <label htmlFor="isDefault" className="text-sm text-foreground">
                    Set as default metric source
                  </label>
                </div>
              </div>

              <div className="flex space-x-3">
                <Button
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="flex-1"
                >
                  Back
                </Button>
                <Button
                  onClick={() => setStep(3)}
                  iconName="ArrowRight"
                  iconPosition="right"
                  className="flex-1"
                >
                  Review & Create
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Summary */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Icon name="FileCheck" size={24} className="text-blue-600" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  Review Configuration
                </h3>
                <p className="text-muted-foreground">
                  Confirm your Supabase metric source settings
                </p>
              </div>

              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <div>
                  <span className="text-sm font-medium text-foreground">Source Name:</span>
                  <p className="text-sm text-muted-foreground">{formData?.name}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-foreground">Description:</span>
                  <p className="text-sm text-muted-foreground">{formData?.description}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-foreground">Log Table:</span>
                  <p className="text-sm text-muted-foreground">{formData?.selectedTable}</p>
                </div>
                {formData?.serviceFilter && (
                  <div>
                    <span className="text-sm font-medium text-foreground">Service Filter:</span>
                    <p className="text-sm text-muted-foreground">{formData?.serviceFilter}</p>
                  </div>
                )}
                <div>
                  <span className="text-sm font-medium text-foreground">Default Source:</span>
                  <p className="text-sm text-muted-foreground">{formData?.isDefault ? 'Yes' : 'No'}</p>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start space-x-2">
                  <Icon name="Info" size={16} className="text-blue-600 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-medium mb-1">Supported SLO Metrics:</p>
                    <ul className="text-xs space-y-1">
                      <li>• Availability (success rate based on response codes)</li>
                      <li>• Latency (response time percentiles: P95, P99)</li>
                      <li>• Error Rate (4xx/5xx response codes)</li>
                      <li>• Throughput (requests per second)</li>
                    </ul>
                  </div>
                </div>
              </div>

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <Icon name="AlertCircle" size={16} className="text-red-500" />
                    <span className="text-sm text-red-800 font-medium">{error}</span>
                  </div>
                </div>
              )}

              <div className="flex space-x-3">
                <Button
                  variant="outline"
                  onClick={() => setStep(2)}
                  className="flex-1"
                >
                  Back
                </Button>
                <Button
                  onClick={handleCreateSource}
                  loading={loading}
                  iconName="Check"
                  iconPosition="left"
                  className="flex-1"
                >
                  Create Metric Source
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SupabaseMetricSourceModal;