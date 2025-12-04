import React, { useState, useEffect } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';
import { Checkbox } from '../../../components/ui/Checkbox';
import Icon from '../../../components/ui/Icon';

import CreateApplicationModal from './CreateApplicationModal';
import { sloService } from '../../../services/sloService';

const BasicInformationSection = ({ formData, onChange, errors }) => {
  const [applications, setApplications] = useState([]);
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [isCreateAppModalOpen, setIsCreateAppModalOpen] = useState(false);

  const sloTypeOptions = [
    { 
      value: 'simple', 
      label: 'Simple SLO', 
      description: 'Single metric-based SLO with one primary measurement' 
    },
    { 
      value: 'composite', 
      label: 'Composite SLO', 
      description: 'Multi-SLI based SLO combining multiple service indicators' 
    }
  ];

  // Add metric type options for the SLO section
  const metricTypeOptions = [
    { 
      value: 'availability', 
      label: 'Availability', 
      description: 'Service uptime and reachability measurement' 
    },
    { 
      value: 'latency', 
      label: 'Latency', 
      description: 'Response time and performance measurement' 
    },
    { 
      value: 'error_rate', 
      label: 'Error Rate', 
      description: 'Error percentage and failure rate measurement' 
    },
    { 
      value: 'throughput', 
      label: 'Throughput', 
      description: 'Request volume and capacity measurement' 
    },
    { 
      value: 'saturation', 
      label: 'Saturation', 
      description: 'Resource utilization and capacity measurement' 
    }
  ];

  // Load applications on component mount
  useEffect(() => {
    loadApplications();
  }, []);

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

  const handleInputChange = (field, value) => {
    onChange(field, value);
  };

  // ✅ NEW: Get qualifier placeholder and description based on metric type
  const getQualifierConfig = () => {
    switch (formData?.metricType) {
      case 'latency':
        return {
          placeholder: 'e.g., 500 or 500ms',
          description: 'Response time threshold in milliseconds (ms)',
          unit: 'ms',
          type: 'text',
          pattern: '[0-9]+(?:\\.[0-9]+)?(?:\\s*ms)?'
        };
      case 'error_rate':
        return {
          placeholder: 'e.g., 5 or 5%',
          description: 'Maximum acceptable error rate percentage (%)',
          unit: '%',
          type: 'text',
          pattern: '[0-9]+(?:\\.[0-9]+)?(?:\\s*%)?'
        };
      case 'availability':
        return {
          placeholder: 'e.g., 99.9 or 99.9%',
          description: 'Minimum availability percentage (%)',
          unit: '%',
          type: 'text',
          pattern: '[0-9]+(?:\\.[0-9]+)?(?:\\s*%)?'
        };
      case 'throughput':
        return {
          placeholder: 'e.g., 1000 or 1000 req/s',
          description: 'Expected throughput (requests per second)',
          unit: 'req/s',
          type: 'text',
          pattern: '[0-9]+(?:\\.[0-9]+)?(?:\\s*(?:req/s|rps|requests?)?)?'
        };
      case 'saturation':
        return {
          placeholder: 'e.g., 80 or 80%',
          description: 'Resource utilization threshold percentage (%)',
          unit: '%',
          type: 'text',
          pattern: '[0-9]+(?:\\.[0-9]+)?(?:\\s*%)?'
        };
      default:
        return {
          placeholder: 'e.g., 5000, production, critical-path',
          description: 'Additional context, threshold value, or environment qualifier',
          unit: null,
          type: 'text',
          pattern: null
        };
    }
  };

  const qualifierConfig = getQualifierConfig();

  const handleApplicationCreated = async (newApp) => {
    // Reload applications to include the new one
    await loadApplications();
    
    // Auto-select the newly created application
    handleInputChange('application', newApp?.name);
  };

  const handleCreateNewApp = () => {
    setIsCreateAppModalOpen(true);
  };

  return (
    <>
      <div className="bg-card rounded-lg border border-border p-6">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <span className="text-primary font-semibold text-sm">1</span>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Service Level Objective (SLO)</h3>
            <p className="text-sm text-muted-foreground">Define the core properties and business context of your SLO</p>
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* APPLICATION NAME - NOW FIRST FIELD */}
          <div className="lg:col-span-2">
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-primary text-base">
                Application Name <span className="text-red-500">*</span>
              </label>
              
              <div className="flex gap-2">
                <div className="flex-1">
                  <Select
                    placeholder={isLoadingApps ? "Loading applications..." : "Select Application Name"}
                    options={applications}
                    value={formData?.application}
                    onChange={(value) => handleInputChange('application', value)}
                    error={errors?.application}
                    searchable
                    disabled={isLoadingApps}
                    size="lg"
                  />
                </div>
                
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleCreateNewApp}
                  iconName="Plus"
                  iconPosition="left"
                  className="whitespace-nowrap"
                >
                  New App
                </Button>
              </div>
              
              {errors?.application && (
                <p className="text-sm text-red-600 font-medium">{errors?.application}</p>
              )}
              
              <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
                <p className="text-sm text-primary font-medium mb-1">
                  🏗️ Application Context Required
                </p>
                <p className="text-sm text-muted-foreground">
                  The service or application this SLO applies to (e.g., Digital Banking Platform). 
                  This determines the SLO scope and monitoring context. 
                  Can't find your app? 
                  <button
                    type="button"
                    onClick={handleCreateNewApp}
                    className="text-primary hover:underline ml-1 font-medium"
                  >
                    Create a new one
                  </button>
                </p>
              </div>
            </div>
          </div>

          {/* SLO NAME - NOW SECOND FIELD */}
          <div className="lg:col-span-2">
            <Input
              label="SLO Name"
              type="text"
              placeholder="e.g., MSR_Login_Latency or Mem_Pymt_Trans_Latency"
              value={formData?.name}
              onChange={(e) => handleInputChange('name', e?.target?.value)}
              error={errors?.name}
              required
              description="A clear, descriptive name following your naming convention"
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
            
            {/* SLO Type Information */}
            {formData?.sloType && (
              <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="text-sm text-blue-800">
                  {formData?.sloType === 'simple' ? (
                    <>
                      <p className="font-medium">Simple SLO Selected</p>
                      <p className="text-xs mt-1">
                        Perfect for monitoring a single metric like latency, availability, or error rate. 
                        One primary measurement point with straightforward threshold monitoring.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">Composite SLO Selected</p>
                      <p className="text-xs mt-1">
                        Ideal for complex services with multiple components. You'll define multiple 
                        SLIs (Service Level Indicators) that combine to form the overall SLO health.
                        Each SLI can have different call types (parallel/sequential) and criticality levels.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* MOVED: Metric Type to SLO section */}
          <div>
            <Select
              label="Metric Type"
              placeholder="Select metric type"
              options={metricTypeOptions}
              value={formData?.metricType}
              onChange={(value) => handleInputChange('metricType', value)}
              error={errors?.metricType}
              required
              description="Primary metric being measured by this SLO"
            />
            
            {/* Metric Type Information */}
            {formData?.metricType && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <div className="text-sm text-green-800">
                  <p className="font-medium">
                    {metricTypeOptions?.find(opt => opt?.value === formData?.metricType)?.label} Selected
                  </p>
                  <p className="text-xs mt-1">
                    {metricTypeOptions?.find(opt => opt?.value === formData?.metricType)?.description}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">
                Qualifier <span className="text-red-500">*</span>
              </label>
              
              <div className="relative">
                <Input
                  type={qualifierConfig?.type}
                  placeholder={qualifierConfig?.placeholder}
                  value={formData?.qualifier}
                  onChange={(e) => handleInputChange('qualifier', e?.target?.value)}
                  error={errors?.qualifier}
                  required
                  pattern={qualifierConfig?.pattern}
                  className="pr-12"
                />
                
                {qualifierConfig?.unit && (
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <span className="text-sm font-medium text-muted-foreground bg-muted px-2 py-1 rounded">
                      {qualifierConfig?.unit}
                    </span>
                  </div>
                )}
              </div>
              
              <p className="text-xs text-muted-foreground">
                {qualifierConfig?.description}
              </p>
              
              {formData?.metricType && (
                <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <Icon name="Info" size={14} className="text-blue-600 mt-0.5" />
                    <div className="text-xs text-blue-800">
                      <p className="font-medium mb-1">
                        Qualifier Format for {formData?.metricType?.replace('_', ' ')?.toUpperCase()}
                      </p>
                      <p>
                        {formData?.metricType === 'latency' && 'Enter response time threshold in milliseconds. Examples: 500, 500ms, 1000ms'}
                        {formData?.metricType === 'error_rate' && 'Enter maximum error rate percentage. Examples: 5, 5%, 2.5%'}
                        {formData?.metricType === 'availability' && 'Enter minimum availability percentage. Examples: 99.9, 99.9%, 99.99%'}
                        {formData?.metricType === 'throughput' && 'Enter expected throughput. Examples: 1000, 1000 req/s, 5000 rps'}
                        {formData?.metricType === 'saturation' && 'Enter resource utilization threshold. Examples: 80, 80%, 75%'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
              
              {errors?.qualifier && (
                <p className="text-sm text-red-600 font-medium mt-1">{errors?.qualifier}</p>
              )}
            </div>
          </div>

          {/* Target and Warning Thresholds */}
          <div>
            <Input
              label="Target Percentage"
              type="number"
              placeholder="95.0"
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
              label="Warning Threshold"
              type="number"
              placeholder="97.0"
              min="0"
              max="100"
              step="0.001"
              value={formData?.warningThreshold}
              onChange={(e) => handleInputChange('warningThreshold', e?.target?.value)}
              error={errors?.warningThreshold}
              required
              description="Warning alert threshold (should be higher than target)"
            />
          </div>

          {/* Error Budget Display */}
          <div className="lg:col-span-2">
            <div className="bg-muted/50 rounded-lg p-4 border border-border">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Error Budget</label>
                  <div className="text-lg font-semibold text-foreground">
                    {formData?.targetPercentage ? (100 - parseFloat(formData?.targetPercentage))?.toFixed(3) : '0.000'}%
                  </div>
                  <p className="text-xs text-muted-foreground">Calculated from target</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Version</label>
                  <div className="text-lg font-semibold text-foreground">{formData?.version || 'v1.0'}</div>
                  <p className="text-xs text-muted-foreground">Auto-incremented on save</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Author</label>
                  <div className="text-lg font-semibold text-foreground">{formData?.author || 'Not set'}</div>
                  <p className="text-xs text-muted-foreground">Current user</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="space-y-4">
              <Checkbox
                label="Critical SLO"
                description="Mark this SLO as business-critical for priority alerting and monitoring"
                checked={formData?.criticalSlo}
                onChange={(e) => handleInputChange('criticalSlo', e?.target?.checked)}
              />
              
              <Checkbox
                label="Active Status"
                description="Set SLO status to active for immediate monitoring and alerting"
                checked={formData?.status === 'active'}
                onChange={(e) => handleInputChange('status', e?.target?.checked ? 'active' : 'inactive')}
              />
            </div>
          </div>

          {/* Enhanced Table Structure Reference */}
          <div className="lg:col-span-2 mt-4">
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <Icon name="Database" size={16} className="text-gray-600 mt-0.5" />
                <div className="text-sm text-gray-700">
                  <p className="font-medium mb-1">SLO Data Structure</p>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div><strong>Main SLO Fields:</strong> Application, SLO Name, Description, SLO Type, Metric Type, Qualifier, Warning %, Target %, Error Budget, Critical_SLO, Version, Active, Author, EffectiveDate, EndDate</div>
                    {formData?.sloType === 'composite' && (
                      <div className="text-blue-700 font-medium">
                        <strong>SLI Fields (Multiple):</strong> SLI Name, Metric Source, SLI_URL, Service, Critical_SLI, Call_Type, SLI_SEQ
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create Application Modal */}
      <CreateApplicationModal
        isOpen={isCreateAppModalOpen}
        onClose={() => setIsCreateAppModalOpen(false)}
        onApplicationCreated={handleApplicationCreated}
      />
    </>
  );
};

export default BasicInformationSection;