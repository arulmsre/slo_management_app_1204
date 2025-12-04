import React, { useState, useEffect } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';
import { sloService } from '../../../services/sloService';

const SLIManagementSection = ({ sloId, sloType, slis, onSliChange }) => {
  if (sloType !== 'composite') return null;
  
  return (
    <div className="mb-6 p-4 bg-muted/20 rounded-lg border">
      <h3 className="text-lg font-semibold text-foreground mb-3">SLI Management</h3>
      <p className="text-sm text-muted-foreground">
        Composite SLO requires at least one SLI. SLI count: {slis?.length || 0}
      </p>
    </div>
  );
};

export default function SLOEditForm({ sloData, onSave, onCancel, onDataChange, isLoading }) {
  const [formData, setFormData] = useState({
    // Basic Information
    name: '',
    description: '',
    application: '',
    qualifier: '',
    sloType: 'simple',
    criticalSlo: false,
    status: 'active',

    // Technical Configuration  
    targetPercentage: '',
    warningThreshold: '',
    errorBudget: '',
    metricSource: '',
    metricQuery: '',
    evaluationWindow: '',

    // API Integration Configuration
    apiBaseUrl: '',
    apiPort: '',
    authMethod: 'none',
    apiKey: '',
    apiToken: '',
    apiUsername: '',
    apiPassword: '',
    customHeaderName: '',
    customHeaderValue: '',
    apiTimeout: '30',
    rateLimit: '60',
    retryAttempts: '3',
    userAgent: '',
    customHeaders: '',

    // Alerting Configuration
    alertingEnabled: false,
    burnRateAlerting: false,
    alertChannels: [],
    alertSeverity: 'medium',
    alertRecipients: '',
    escalationTimeout: '15m',
    burnRateFastWindow: '1h',
    burnRateSlowWindow: '6h',
    fastBurnThreshold: '14.4',
    slowBurnThreshold: '1.0',
    customAlertMessage: '',

    // Scheduling & Lifecycle
    effectiveDate: '',
    endDate: '',
    timezone: 'UTC',
    author: '',
    autoActivate: true,
    lifecycleNotifications: true,
    archiveOnExpiration: false
  });

  const [applications, setApplications] = useState([]);
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [slis, setSlis] = useState([]);
  const [errors, setErrors] = useState({});
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [versionHistory, setVersionHistory] = useState([]);
  const [showVersionHistory, setShowVersionHistory] = useState(false);

  // Initialize form data when sloData changes
  useEffect(() => {
    if (sloData) {
      setFormData({
        // Basic Information - Map database columns to form fields
        name: sloData?.name || '',
        description: sloData?.description || '',
        application: sloData?.application || '',
        qualifier: sloData?.qualifier || '',
        sloType: sloData?.slo_type || sloData?.sloType || 'simple', // Map slo_type from DB
        criticalSlo: sloData?.critical_slo || sloData?.criticalSlo || false, // Map critical_slo from DB  
        status: sloData?.status || 'active',

        // Technical Configuration - Map database columns properly
        targetPercentage: sloData?.target_percentage || sloData?.targetPercentage || '', // Map target_percentage
        warningThreshold: sloData?.warning_percentage || sloData?.warningThreshold || '', // Map warning_percentage
        errorBudget: sloData?.error_budget || sloData?.errorBudget || '',
        metricSource: sloData?.metric_source || sloData?.metricSource || '', // Map metric_source
        metricQuery: sloData?.metric_query || sloData?.metricQuery || '', // Map metric_query
        evaluationWindow: sloData?.evaluation_window || sloData?.evaluationWindow || '', // Map evaluation_window

        // API Integration Configuration - Map database columns
        apiBaseUrl: sloData?.api_base_url || sloData?.apiBaseUrl || '',
        apiPort: sloData?.api_port || sloData?.apiPort || '',
        authMethod: sloData?.auth_method || sloData?.authMethod || 'none',
        apiKey: sloData?.api_key || sloData?.apiKey || '',
        apiToken: sloData?.api_token || sloData?.apiToken || '',
        apiUsername: sloData?.api_username || sloData?.apiUsername || '',
        apiPassword: sloData?.api_password || sloData?.apiPassword || '',
        customHeaderName: sloData?.custom_header_name || sloData?.customHeaderName || '',
        customHeaderValue: sloData?.custom_header_value || sloData?.customHeaderValue || '',
        apiTimeout: sloData?.api_timeout || sloData?.apiTimeout || '30',
        rateLimit: sloData?.rate_limit || sloData?.rateLimit || '60',
        retryAttempts: sloData?.retry_attempts || sloData?.retryAttempts || '3',
        userAgent: sloData?.user_agent || sloData?.userAgent || '',
        customHeaders: sloData?.custom_headers || sloData?.customHeaders || '',

        // Alerting Configuration - Map database columns properly
        alertingEnabled: sloData?.alerting_enabled !== undefined ? sloData?.alerting_enabled : (sloData?.alertingEnabled || false),
        burnRateAlerting: sloData?.burn_rate_alerting !== undefined ? sloData?.burn_rate_alerting : (sloData?.burnRateAlerting || false),
        alertChannels: sloData?.alert_channels || sloData?.alertChannels || [],
        alertSeverity: sloData?.alert_severity || sloData?.alertSeverity || 'medium',
        alertRecipients: sloData?.alert_recipients || sloData?.alertRecipients || '',
        escalationTimeout: sloData?.escalation_timeout || sloData?.escalationTimeout || '15m',
        burnRateFastWindow: sloData?.burn_rate_fast_window || sloData?.burnRateFastWindow || '1h',
        burnRateSlowWindow: sloData?.burn_rate_slow_window || sloData?.burnRateSlowWindow || '6h',
        fastBurnThreshold: sloData?.fast_burn_threshold || sloData?.fastBurnThreshold || '14.4',
        slowBurnThreshold: sloData?.slow_burn_threshold || sloData?.slowBurnThreshold || '1.0',
        customAlertMessage: sloData?.custom_alert_message || sloData?.customAlertMessage || '',

        // Scheduling & Lifecycle - Map database columns properly
        effectiveDate: sloData?.effective_date || sloData?.effectiveDate || '',
        endDate: sloData?.end_date || sloData?.endDate || '',
        timezone: sloData?.timezone || 'UTC',
        author: sloData?.author || '',
        autoActivate: sloData?.auto_activate !== undefined ? sloData?.auto_activate : (sloData?.autoActivate !== undefined ? sloData?.autoActivate : true),
        lifecycleNotifications: sloData?.lifecycle_notifications !== undefined ? sloData?.lifecycle_notifications : (sloData?.lifecycleNotifications !== undefined ? sloData?.lifecycleNotifications : true),
        archiveOnExpiration: sloData?.archive_on_expiration !== undefined ? sloData?.archive_on_expiration : (sloData?.archiveOnExpiration || false)
      });
      setSlis(sloData?.slis || []);
      setHasChanges(false);
    }
  }, [sloData]);

  // Load applications on component mount
  useEffect(() => {
    loadApplications();
  }, []);

  // Load version history
  useEffect(() => {
    const loadVersionHistory = async () => {
      if (sloData?.id) {
        try {
          const history = await sloService?.getVersionHistory(sloData?.id);
          setVersionHistory(history);
        } catch (error) {
          console.error('Failed to load version history:', error);
        }
      }
    };

    loadVersionHistory();
  }, [sloData?.id]);

  const loadApplications = async () => {
    setIsLoadingApps(true);
    try {
      const apps = await sloService?.getApplications();
      
      // Create options array with default "Select" option first
      const applicationOptions = [
        { value: '', label: 'Select Application Name', disabled: true },
        ...(apps || [])
      ];
      
      // If API fails, use fallback static options with default option
      if (!apps || apps?.length === 0) {
        setApplications([
          { value: '', label: 'Select Application Name', disabled: true },
          { value: 'user-service', label: 'User Service' },
          { value: 'payment-gateway', label: 'Payment Gateway' },
          { value: 'notification-service', label: 'Notification Service' },
          { value: 'auth-service', label: 'Authentication Service' },
          { value: 'inventory-service', label: 'Inventory Service' },
          { value: 'order-processing', label: 'Order Processing' },
          { value: 'analytics-platform', label: 'Analytics Platform' },
          { value: 'content-delivery', label: 'Content Delivery Network' }
        ]);
      } else {
        setApplications(applicationOptions);
      }
    } catch (error) {
      console.error('Error loading applications:', error);
      // Use fallback static options if API fails
      setApplications([
        { value: '', label: 'Select Application Name', disabled: true },
        { value: 'user-service', label: 'User Service' },
        { value: 'payment-gateway', label: 'Payment Gateway' },
        { value: 'notification-service', label: 'Notification Service' },
        { value: 'auth-service', label: 'Authentication Service' },
        { value: 'inventory-service', label: 'Inventory Service' },
        { value: 'order-processing', label: 'Order Processing' },
        { value: 'analytics-platform', label: 'Analytics Platform' },
        { value: 'content-delivery', label: 'Content Delivery Network' }
      ]);
    } finally {
      setIsLoadingApps(false);
    }
  };

  // Add new option sets for the additional fields
  const sloTypeOptions = [
    { value: 'simple', label: 'Simple SLO', description: 'Single metric-based SLO' },
    { value: 'composite', label: 'Composite SLO', description: 'Multiple SLI-based SLO' }
  ];

  const metricSourceOptions = [
    { value: 'prometheus', label: 'Prometheus', description: 'Time-series monitoring system' },
    { value: 'datadog', label: 'Datadog', description: 'Cloud monitoring platform' },
    { value: 'newrelic', label: 'New Relic', description: 'Application performance monitoring' },
    { value: 'grafana', label: 'Grafana', description: 'Analytics and monitoring platform' },
    { value: 'cloudwatch', label: 'AWS CloudWatch', description: 'Amazon Web Services monitoring' },
    { value: 'stackdriver', label: 'Google Cloud Monitoring', description: 'Google Cloud Platform monitoring' }
  ];

  const evaluationWindowOptions = [
    { value: '1h', label: '1 Hour', description: 'Short-term monitoring' },
    { value: '4h', label: '4 Hours', description: 'Extended monitoring window' },
    { value: '1d', label: '1 Day', description: 'Daily evaluation period' },
    { value: '7d', label: '7 Days', description: 'Weekly rolling window' },
    { value: '30d', label: '30 Days', description: 'Monthly evaluation period' }
  ];

  const authenticationMethods = [
    { value: 'none', label: 'No Authentication', description: 'Public endpoints only' },
    { value: 'api_key', label: 'API Key', description: 'Simple API key authentication' },
    { value: 'bearer_token', label: 'Bearer Token', description: 'OAuth2 bearer token' },
    { value: 'basic_auth', label: 'Basic Authentication', description: 'Username and password' },
    { value: 'custom_header', label: 'Custom Header', description: 'Custom authentication header' }
  ];

  const alertChannelOptions = [
    { value: 'email', label: 'Email', description: 'Send alerts via email' },
    { value: 'slack', label: 'Slack', description: 'Post to Slack channels' },
    { value: 'pagerduty', label: 'PagerDuty', description: 'Create PagerDuty incidents' },
    { value: 'webhook', label: 'Webhook', description: 'HTTP webhook notifications' },
    { value: 'teams', label: 'Microsoft Teams', description: 'Post to Teams channels' },
    { value: 'opsgenie', label: 'Opsgenie', description: 'Create Opsgenie alerts' }
  ];

  const severityOptions = [
    { value: 'low', label: 'Low', description: 'Informational alerts' },
    { value: 'medium', label: 'Medium', description: 'Warning level alerts' },
    { value: 'high', label: 'High', description: 'Critical alerts requiring attention' },
    { value: 'critical', label: 'Critical', description: 'Emergency alerts requiring immediate action' }
  ];

  const escalationOptions = [
    { value: '5m', label: '5 Minutes' },
    { value: '15m', label: '15 Minutes' },
    { value: '30m', label: '30 Minutes' },
    { value: '1h', label: '1 Hour' },
    { value: '2h', label: '2 Hours' }
  ];

  const timezoneOptions = [
    { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
    { value: 'America/New_York', label: 'Eastern Time (ET)' },
    { value: 'America/Chicago', label: 'Central Time (CT)' },
    { value: 'America/Denver', label: 'Mountain Time (MT)' },
    { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
    { value: 'Europe/London', label: 'Greenwich Mean Time (GMT)' },
    { value: 'Europe/Berlin', label: 'Central European Time (CET)' },
    { value: 'Asia/Tokyo', label: 'Japan Standard Time (JST)' },
    { value: 'Asia/Shanghai', label: 'China Standard Time (CST)' },
    { value: 'Australia/Sydney', label: 'Australian Eastern Time (AET)' }
  ];

  // Helper functions
  const formatDateForInput = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date?.toISOString()?.slice(0, 16);
  };

  const handleDateChange = (field, value) => {
    if (value) {
      const date = new Date(value);
      handleInputChange(field, date?.toISOString());
    } else {
      handleInputChange(field, null);
    }
  };

  const calculateErrorBudget = () => {
    const target = parseFloat(formData?.targetPercentage);
    if (target && target > 0 && target <= 100) {
      const errorBudget = 100 - target;
      return parseFloat(errorBudget)?.toFixed(2);
    }
    return '0.00';
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    setHasChanges(true);
    if (onDataChange) {
      onDataChange();
    }
    
    // Clear error for this field
    if (errors?.[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleSliChange = (updatedSlis) => {
    setSlis(updatedSlis);
    setHasChanges(true);
    if (onDataChange) {
      onDataChange();
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData?.name?.trim()) {
      newErrors.name = 'SLO name is required';
    }

    if (!formData?.description?.trim()) {
      newErrors.description = 'Description is required';
    }

    if (!formData?.application) {
      newErrors.application = 'Application selection is required';
    }

    if (!formData?.targetPercentage || formData?.targetPercentage < 0 || formData?.targetPercentage > 100) {
      newErrors.targetPercentage = 'Target percentage must be between 0 and 100';
    }

    if (!formData?.warningThreshold || formData?.warningThreshold < 0 || formData?.warningThreshold > 100) {
      newErrors.warningThreshold = 'Warning threshold must be between 0 and 100';
    }

    if (parseFloat(formData?.warningThreshold) < parseFloat(formData?.targetPercentage)) {
      newErrors.warningThreshold = 'Warning threshold must be greater than or equal to target percentage';
    }

    if (!formData?.sloType) {
      newErrors.sloType = 'SLO type is required';
    }

    if (!formData?.metricSource) {
      newErrors.metricSource = 'Metric source is required';
    }

    if (!formData?.evaluationWindow) {
      newErrors.evaluationWindow = 'Evaluation window is required';
    }

    // For composite SLOs, validate that at least one SLI exists
    if (formData?.sloType === 'composite' && (!slis || slis?.length === 0)) {
      newErrors.slis = 'Composite SLOs require at least one SLI';
    }

    setErrors(newErrors);
    return Object.keys(newErrors)?.length === 0;
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setError('');
      setSuccessMessage('');

      // Validate form first
      if (!validateForm()) {
        setError('Please fix the validation errors before saving');
        return;
      }

      // Calculate error budget
      const calculatedErrorBudget = formData?.targetPercentage ? 
        (100 - parseFloat(formData?.targetPercentage))?.toFixed(2) : '0';

      // ✅ FIXED: Remove slis from SLO update data - SLIs are managed separately
      const sloUpdateData = {
        ...formData,
        errorBudget: calculatedErrorBudget
        // ❌ REMOVED: slis: formData?.sloType === 'composite' ? slis : []
      };

      const updatedSlo = await sloService?.update(sloData?.id, sloUpdateData);
      
      // Show success message
      setSuccessMessage(`SLO updated successfully! New version: ${updatedSlo?.version}`);
      
      // Reload version history
      const history = await sloService?.getVersionHistory(sloData?.id);
      setVersionHistory(history);
      
      setHasChanges(false);

      if (onSave) {
        onSave(updatedSlo);
      }
    } catch (error) {
      console.error('Failed to save SLO:', error);
      setError(error?.message || 'Failed to save SLO');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with version information */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Edit SLO Configuration</h2>
          <div className="flex items-center gap-4 mt-2">
            <span className="text-sm text-muted-foreground">
              Current Version: <span className="font-semibold text-primary">{sloData?.version || 'v1.0'}</span>
            </span>
            <button
              type="button"
              onClick={() => setShowVersionHistory(!showVersionHistory)}
              className="text-sm text-primary hover:text-primary/80 underline"
            >
              {showVersionHistory ? 'Hide' : 'View'} Version History ({versionHistory?.length})
            </button>
          </div>
        </div>
        {hasChanges && (
          <div className="flex items-center space-x-2 text-warning bg-warning/10 px-3 py-1 rounded-full border border-warning/20">
            <Icon name="AlertCircle" size={14} />
            <span className="text-sm font-medium">Unsaved changes</span>
          </div>
        )}
      </div>

      {/* Version History Panel */}
      {showVersionHistory && (
        <div className="p-4 bg-muted/20 rounded-lg border">
          <h3 className="text-lg font-semibold text-foreground mb-3">Version History</h3>
          {versionHistory?.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {versionHistory?.map((version, index) => (
                <div key={version?.id} className="flex items-center justify-between p-3 bg-card rounded border">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm bg-primary/10 text-primary px-2 py-1 rounded">
                      {version?.version}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {new Date(version?.createdAt)?.toLocaleString()}
                    </span>
                    {index === 0 && (
                      <span className="text-xs bg-success/10 text-success px-2 py-1 rounded">
                        Current
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {version?.changesSummary || 'SLO updated'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No version history available</p>
          )}
        </div>
      )}

      {/* Success Message */}
      {successMessage && (
        <div className="p-4 bg-success/10 border border-success/20 rounded-lg">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Icon name="CheckCircle" size={20} className="text-success" />
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-success">
                {successMessage}
              </p>
              <p className="text-sm text-success/80 mt-1">
                Version automatically incremented. No manual version input required.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
          <div className="flex items-center space-x-2">
            <Icon name="AlertCircle" size={16} className="text-destructive" />
            <span className="text-sm text-destructive">{error}</span>
            <Button
              variant="ghost"
              size="sm"
              iconName="X"
              onClick={() => setError('')}
              className="ml-auto"
            />
          </div>
        </div>
      )}

      {/* Form Content */}
      <div className="space-y-8">
        {/* Basic Information Section */}
        <div className="bg-card rounded-lg border border-border p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <span className="text-primary font-semibold text-sm">1</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Basic Information</h3>
              <p className="text-sm text-muted-foreground">Define the core properties of your SLO</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="lg:col-span-2">
              <Input
                label="SLO Name"
                type="text"
                placeholder="e.g., User Service Availability"
                value={formData?.name}
                onChange={(e) => handleInputChange('name', e?.target?.value)}
                error={errors?.name}
                required
                description="A clear, descriptive name for your SLO"
              />
            </div>

            <div className="lg:col-span-2">
              <Input
                label="Description"
                type="text"
                placeholder="Describe what this SLO measures and its business impact"
                value={formData?.description}
                onChange={(e) => handleInputChange('description', e?.target?.value)}
                error={errors?.description}
                description="Explain the purpose and scope of this SLO"
              />
            </div>

            <div className="lg:col-span-2">
              <Select
                label="Application"
                placeholder={isLoadingApps ? "Loading applications..." : "Select Application Name"}
                options={applications}
                value={formData?.application}
                onChange={(value) => handleInputChange('application', value)}
                error={errors?.application}
                searchable
                disabled={isLoadingApps}
                required
                description="The service or application this SLO applies to"
              />
            </div>

            <div>
              <Select
                label="SLO Type"
                placeholder="Select SLO type"
                options={sloTypeOptions}
                value={formData?.sloType}
                onChange={(value) => handleInputChange('sloType', value)}
                error={errors?.sloType}
                required
                description="Choose between simple or composite SLO structure"
              />
            </div>

            <div>
              <Input
                label="Qualifier"
                type="text"
                placeholder="e.g., production, critical-path"
                value={formData?.qualifier}
                onChange={(e) => handleInputChange('qualifier', e?.target?.value)}
                error={errors?.qualifier}
                description="Additional context or environment qualifier"
              />
            </div>

            <div className="lg:col-span-2">
              <div className="space-y-4">
                <Checkbox
                  label="Critical SLO"
                  description="Mark this SLO as business-critical for priority alerting"
                  checked={formData?.criticalSlo}
                  onChange={(e) => handleInputChange('criticalSlo', e?.target?.checked)}
                />
                
                <Checkbox
                  label="Active Status"
                  description="Set SLO status to active for monitoring and alerting"
                  checked={formData?.status === 'active'}
                  onChange={(e) => handleInputChange('status', e?.target?.checked ? 'active' : 'inactive')}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Technical Configuration Section */}
        <div className="bg-card rounded-lg border border-border p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <span className="text-primary font-semibold text-sm">2</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Technical Configuration</h3>
              <p className="text-sm text-muted-foreground">Configure metrics, targets, and evaluation parameters</p>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <Select
                label="Metric Source"
                placeholder="Select monitoring system"
                options={metricSourceOptions}
                value={formData?.metricSource}
                onChange={(value) => handleInputChange('metricSource', value)}
                error={errors?.metricSource}
                required
                searchable
                description="The monitoring system providing SLO metrics"
              />
            </div>

            <div>
              <Input
                label="Metric Query"
                type="text"
                placeholder="e.g., sum(rate(http_requests_total[5m]))"
                value={formData?.metricQuery}
                onChange={(e) => handleInputChange('metricQuery', e?.target?.value)}
                error={errors?.metricQuery}
                required
                description="The query expression for retrieving metrics"
              />
            </div>

            <div>
              <Input
                label="Target Percentage"
                type="number"
                placeholder="99.9"
                min="0"
                max="100"
                step="0.001"
                value={formData?.targetPercentage}
                onChange={(e) => handleInputChange('targetPercentage', e?.target?.value)}
                error={errors?.targetPercentage}
                required
                description="The target reliability percentage (0-100)"
              />
            </div>

            <div>
              <Input
                label="Warning Percentage"
                type="number"
                placeholder="99.5"
                min="0"
                max="100"
                step="0.001"
                value={formData?.warningThreshold}
                onChange={(e) => handleInputChange('warningThreshold', e?.target?.value)}
                error={errors?.warningThreshold}
                required
                description="Warning alert threshold percentage (must be greater than target)"
              />
            </div>

            <div>
              <Select
                label="Evaluation Window"
                placeholder="Select time window"
                options={evaluationWindowOptions}
                value={formData?.evaluationWindow}
                onChange={(value) => handleInputChange('evaluationWindow', value)}
                error={errors?.evaluationWindow}
                required
                description="Time period for SLO evaluation"
              />
            </div>

            <div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">
                  Error Budget
                </label>
                <div className="px-3 py-2 bg-muted rounded-md border border-border">
                  <span className="text-lg font-semibold text-foreground">
                    {calculateErrorBudget()}%
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Automatically calculated from target percentage
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* API Integration Section */}
        <div className="bg-card rounded-lg border border-border p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <Icon name="Zap" size={16} className="text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">API Integration</h3>
              <p className="text-sm text-muted-foreground">Configure external monitoring system connections</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Input
                  label="API Base URL"
                  type="url"
                  placeholder="https://your-monitoring-instance.com"
                  value={formData?.apiBaseUrl}
                  onChange={(e) => handleInputChange('apiBaseUrl', e?.target?.value)}
                  error={errors?.apiBaseUrl}
                  description="Base URL for your monitoring system API"
                />
              </div>

              <div>
                <Input
                  label="Port"
                  type="number"
                  placeholder="9090"
                  value={formData?.apiPort}
                  onChange={(e) => handleInputChange('apiPort', e?.target?.value)}
                  error={errors?.apiPort}
                  description="API port number"
                />
              </div>
            </div>

            <div>
              <Select
                label="Authentication Method"
                placeholder="Select authentication type"
                options={authenticationMethods}
                value={formData?.authMethod}
                onChange={(value) => handleInputChange('authMethod', value)}
                error={errors?.authMethod}
                description="How to authenticate with your monitoring system API"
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
                  description="Your monitoring system API key"
                />
              </div>
            )}

            {formData?.authMethod === 'bearer_token' && (
              <div>
                <Input
                  label="Bearer Token"
                  type="password"
                  placeholder="Enter your bearer token"
                  value={formData?.apiToken}
                  onChange={(e) => handleInputChange('apiToken', e?.target?.value)}
                  error={errors?.apiToken}
                  description="OAuth2 bearer token for API access"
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
                    value={formData?.apiUsername}
                    onChange={(e) => handleInputChange('apiUsername', e?.target?.value)}
                    error={errors?.apiUsername}
                    description="Username for basic authentication"
                  />
                </div>
                <div>
                  <Input
                    label="Password"
                    type="password"
                    placeholder="API password"
                    value={formData?.apiPassword}
                    onChange={(e) => handleInputChange('apiPassword', e?.target?.value)}
                    error={errors?.apiPassword}
                    description="Password for basic authentication"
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
                    description="Custom authentication header name"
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
                    description="Custom authentication header value"
                  />
                </div>
              </div>
            )}

            {/* Advanced API Settings */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-4 border-t border-border">
              <div>
                <Input
                  label="Timeout (seconds)"
                  type="number"
                  placeholder="30"
                  value={formData?.apiTimeout}
                  onChange={(e) => handleInputChange('apiTimeout', e?.target?.value)}
                  error={errors?.apiTimeout}
                  description="API request timeout"
                />
              </div>

              <div>
                <Input
                  label="Rate Limit"
                  type="number"
                  placeholder="60"
                  value={formData?.rateLimit}
                  onChange={(e) => handleInputChange('rateLimit', e?.target?.value)}
                  error={errors?.rateLimit}
                  description="Requests per minute"
                />
              </div>

              <div>
                <Input
                  label="Retry Attempts"
                  type="number"
                  placeholder="3"
                  value={formData?.retryAttempts}
                  onChange={(e) => handleInputChange('retryAttempts', e?.target?.value)}
                  error={errors?.retryAttempts}
                  description="Number of retry attempts"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Alerting Configuration Section */}
        <div className="bg-card rounded-lg border border-border p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <span className="text-primary font-semibold text-sm">3</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Alerting Configuration</h3>
              <p className="text-sm text-muted-foreground">Set up notifications and escalation rules</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Checkbox
                  label="Enable Alerting"
                  description="Activate alert notifications for this SLO"
                  checked={formData?.alertingEnabled}
                  onChange={(e) => handleInputChange('alertingEnabled', e?.target?.checked)}
                />
              </div>

              <div>
                <Checkbox
                  label="Burn Rate Alerting"
                  description="Enable error budget burn rate alerts"
                  checked={formData?.burnRateAlerting}
                  onChange={(e) => handleInputChange('burnRateAlerting', e?.target?.checked)}
                />
              </div>
            </div>

            {formData?.alertingEnabled && (
              <div className="space-y-6 pt-4 border-t border-border">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div>
                    <Select
                      label="Alert Channels"
                      placeholder="Select notification channels"
                      options={alertChannelOptions}
                      value={formData?.alertChannels}
                      onChange={(value) => handleInputChange('alertChannels', value)}
                      error={errors?.alertChannels}
                      multiple
                      searchable
                      description="Choose how alerts will be delivered"
                    />
                  </div>

                  <div>
                    <Select
                      label="Alert Severity"
                      placeholder="Select severity level"
                      options={severityOptions}
                      value={formData?.alertSeverity}
                      onChange={(value) => handleInputChange('alertSeverity', value)}
                      error={errors?.alertSeverity}
                      description="Default severity for SLO violation alerts"
                    />
                  </div>

                  <div>
                    <Input
                      label="Alert Recipients"
                      type="text"
                      placeholder="team-sre@company.com, oncall-team"
                      value={formData?.alertRecipients}
                      onChange={(e) => handleInputChange('alertRecipients', e?.target?.value)}
                      error={errors?.alertRecipients}
                      description="Comma-separated list of recipients"
                    />
                  </div>

                  <div>
                    <Select
                      label="Escalation Timeout"
                      placeholder="Select escalation time"
                      options={escalationOptions}
                      value={formData?.escalationTimeout}
                      onChange={(value) => handleInputChange('escalationTimeout', value)}
                      error={errors?.escalationTimeout}
                      description="Time before escalating alerts"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div>
                    <Input
                      label="Fast Burn Threshold"
                      type="number"
                      placeholder="14.4"
                      value={formData?.fastBurnThreshold}
                      onChange={(e) => handleInputChange('fastBurnThreshold', e?.target?.value)}
                      error={errors?.fastBurnThreshold}
                      description="Fast burn rate multiplier"
                    />
                  </div>

                  <div>
                    <Input
                      label="Slow Burn Threshold"
                      type="number"
                      placeholder="1.0"
                      value={formData?.slowBurnThreshold}
                      onChange={(e) => handleInputChange('slowBurnThreshold', e?.target?.value)}
                      error={errors?.slowBurnThreshold}
                      description="Slow burn rate multiplier"
                    />
                  </div>

                  <div>
                    <Input
                      label="Fast Window"
                      type="text"
                      placeholder="1h"
                      value={formData?.burnRateFastWindow}
                      onChange={(e) => handleInputChange('burnRateFastWindow', e?.target?.value)}
                      error={errors?.burnRateFastWindow}
                      description="Fast burn detection window"
                    />
                  </div>

                  <div>
                    <Input
                      label="Slow Window"
                      type="text"
                      placeholder="6h"
                      value={formData?.burnRateSlowWindow}
                      onChange={(e) => handleInputChange('burnRateSlowWindow', e?.target?.value)}
                      error={errors?.burnRateSlowWindow}
                      description="Slow burn detection window"
                    />
                  </div>
                </div>

                <div>
                  <Input
                    label="Custom Alert Message"
                    type="text"
                    placeholder="SLO violation detected for {{slo_name}}"
                    value={formData?.customAlertMessage}
                    onChange={(e) => handleInputChange('customAlertMessage', e?.target?.value)}
                    error={errors?.customAlertMessage}
                    description="Custom message template for alerts"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scheduling & Lifecycle Section */}
        <div className="bg-card rounded-lg border border-border p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <span className="text-primary font-semibold text-sm">4</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Scheduling & Lifecycle</h3>
              <p className="text-sm text-muted-foreground">Configure SLO activation dates and lifecycle management</p>
            </div>
          </div>
          
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Input
                  label="Effective Date"
                  type="datetime-local"
                  value={formatDateForInput(formData?.effectiveDate)}
                  onChange={(e) => handleDateChange('effectiveDate', e?.target?.value)}
                  error={errors?.effectiveDate}
                  description="When this SLO becomes active"
                />
              </div>

              <div>
                <Input
                  label="End Date (Optional)"
                  type="datetime-local"
                  value={formatDateForInput(formData?.endDate)}
                  onChange={(e) => handleDateChange('endDate', e?.target?.value)}
                  error={errors?.endDate}
                  description="When this SLO expires (optional)"
                />
              </div>

              <div>
                <Select
                  label="Timezone"
                  placeholder="Select timezone"
                  options={timezoneOptions}
                  value={formData?.timezone}
                  onChange={(value) => handleInputChange('timezone', value)}
                  error={errors?.timezone}
                  required
                  searchable
                  description="Timezone for SLO evaluation"
                />
              </div>

              <div>
                <Input
                  label="Author"
                  type="text"
                  placeholder="Enter your name or team identifier"
                  value={formData?.author}
                  onChange={(e) => handleInputChange('author', e?.target?.value)}
                  error={errors?.author}
                  description="Person or team responsible for this SLO"
                />
              </div>
            </div>

            <div className="space-y-4">
              <Checkbox
                label="Auto-activate on Effective Date"
                description="Automatically enable monitoring when the effective date is reached"
                checked={formData?.autoActivate}
                onChange={(e) => handleInputChange('autoActivate', e?.target?.checked)}
              />

              <Checkbox
                label="Send Lifecycle Notifications"
                description="Notify stakeholders about SLO activation, expiration, and status changes"
                checked={formData?.lifecycleNotifications}
                onChange={(e) => handleInputChange('lifecycleNotifications', e?.target?.checked)}
              />

              <Checkbox
                label="Archive on Expiration"
                description="Automatically archive this SLO when the end date is reached"
                checked={formData?.archiveOnExpiration}
                onChange={(e) => handleInputChange('archiveOnExpiration', e?.target?.checked)}
              />
            </div>
          </div>
        </div>

        {/* SLI Management Section for Composite SLOs */}
        <SLIManagementSection
          sloId={sloData?.id}
          sloType={formData?.sloType}
          slis={slis}
          onSliChange={handleSliChange}
        />

        {/* Show validation error for SLIs */}
        {errors?.slis && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
            <div className="flex items-center space-x-2">
              <Icon name="AlertCircle" size={16} className="text-destructive" />
              <span className="text-sm text-destructive">{errors?.slis}</span>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex justify-end gap-4 pt-6 border-t">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isSaving || isLoading}
          >
            Cancel
          </Button>
          
          <Button
            onClick={handleSave}
            disabled={isSaving || isLoading || !hasChanges}
            iconName={isSaving ? "Loader2" : "Save"}
            iconPosition="left"
            className={isSaving ? "animate-spin" : ""}
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}