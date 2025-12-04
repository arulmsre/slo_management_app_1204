import React, { useState, useEffect, useCallback, useRef } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const SimpleSLISection = ({ sloType, formData, onChange, errors }) => {
  // State for managing the single SLI
  const [sliData, setSliData] = useState({
    name: '',
    sliUrl: '',
    service: '',
    isCritical: false,
    callType: 'parallel',
    sequence: 1,
    status: 'healthy',
    weight: 1,
    apiEndpoint: '',
    errorBudgetAllocated: 0,
    errorBudgetConsumed: 0,
    metricSource: ''
  });

  const [isFormExpanded, setIsFormExpanded] = useState(false);
  const [inputStates, setInputStates] = useState({
    nameLength: 0,
    serviceLength: 0,
    sliUrlLength: 0
  });

  const stableFormDataRef = useRef(sliData);
  const changeTimeoutRef = useRef(null);

  // Only show for simple SLOs
  if (sloType !== 'simple') {
    return null;
  }

  const callTypeOptions = [
    { value: 'parallel', label: 'Parallel', description: 'SLI is evaluated in parallel' },
    { value: 'sequence', label: 'Sequential', description: 'SLI is evaluated in sequence' }
  ];

  const statusOptions = [
    { value: 'healthy', label: 'Healthy', description: 'SLI is meeting targets' },
    { value: 'warning', label: 'Warning', description: 'SLI is approaching limits' },
    { value: 'critical', label: 'Critical', description: 'SLI is failing targets' }
  ];

  // Enhanced function to get SLI Target validation info based on Metric Type
  const getSliTargetInfo = (metricType) => {
    switch (metricType) {
      case 'latency':
        return {
          unit: '%',
          placeholder: '95.0',
          description: 'Target percentage for acceptable response time performance',
          validationRules: 'Typically 50-99.9% (representing acceptable latency performance)',
          minRecommended: 50,
          maxRecommended: 99.9,
          guidance: 'Lower latency is better. Target represents % of requests meeting response time SLA.'
        };
      case 'error_rate':
        return {
          unit: '%',
          placeholder: '99.0',
          description: 'Target success rate percentage (inverse of error rate)',
          validationRules: 'Typically 90-99.99% (representing max acceptable error rate)',
          minRecommended: 90,
          maxRecommended: 99.99,
          guidance: 'Higher success rate is better. 99% target = max 1% error rate.'
        };
      case 'availability':
        return {
          unit: '%',
          placeholder: '99.9',
          description: 'Target uptime percentage for service availability',
          validationRules: 'Typically 95-99.999% (5 nines is extremely high)',
          minRecommended: 95,
          maxRecommended: 99.999,
          guidance: 'Higher availability is better. 99.9% = ~8.7 hours downtime/year.'
        };
      case 'throughput':
        return {
          unit: '%',
          placeholder: '85.0',
          description: 'Target percentage of expected throughput capacity',
          validationRules: 'Typically 70-95% (allowing headroom for traffic spikes)',
          minRecommended: 70,
          maxRecommended: 95,
          guidance: 'Target capacity utilization. Leave headroom for traffic bursts.'
        };
      case 'saturation':
        return {
          unit: '%',
          placeholder: '75.0',
          description: 'Maximum acceptable resource utilization percentage',
          validationRules: 'Typically 20-80% (higher values risk resource exhaustion)',
          minRecommended: 20,
          maxRecommended: 80,
          guidance: 'Lower saturation is better. Avoid resource exhaustion.'
        };
      default:
        return {
          unit: '%',
          placeholder: '95.0',
          description: 'Target performance percentage for this metric',
          validationRules: 'Typically 1-99.9% (adjust based on your specific metric)',
          minRecommended: 1,
          maxRecommended: 99.9,
          guidance: 'Define target based on your specific metric requirements.'
        };
    }
  };

  // Enhanced validation function for SLI Target based on metric type
  const validateSliTargetValue = (value, metricType) => {
    if (!value || value === '') return null;
    
    const target = parseFloat(value);
    if (isNaN(target)) {
      return 'SLI target must be a valid number';
    }

    if (target < 0 || target > 100) {
      return 'SLI target must be between 0 and 100';
    }

    const targetInfo = getSliTargetInfo(metricType);
    
    if (target < targetInfo?.minRecommended) {
      return `For ${metricType} metrics, consider targeting ${targetInfo?.minRecommended}% or higher. ${targetInfo?.guidance}`;
    }
    
    if (target > targetInfo?.maxRecommended) {
      return `For ${metricType} metrics, target above ${targetInfo?.maxRecommended}% may be too aggressive. ${targetInfo?.guidance}`;
    }

    return null;
  };

  // Initialize SLI data from formData if available
  useEffect(() => {
    if (formData?.sliName || formData?.sliUrl || formData?.sliService) {
      const initialSliData = {
        name: formData?.sliName || '',
        sliUrl: formData?.sliUrl || '',
        service: formData?.sliService || '',
        isCritical: formData?.sliCritical || false,
        callType: formData?.sliCallType || 'parallel',
        sequence: 1,
        status: formData?.sliStatus || 'healthy',
        weight: formData?.sliWeight || 1,
        apiEndpoint: formData?.sliApiEndpoint || '',
        errorBudgetAllocated: formData?.sliErrorBudgetAllocated || 0,
        errorBudgetConsumed: formData?.sliErrorBudgetConsumed || 0,
        metricSource: formData?.sliMetricSource || ''
      };
      
      // Only update if the data is actually different to prevent infinite loops
      const currentSliData = stableFormDataRef?.current;
      const hasChanged = (
        initialSliData?.name !== currentSliData?.name ||
        initialSliData?.sliUrl !== currentSliData?.sliUrl ||
        initialSliData?.service !== currentSliData?.service ||
        initialSliData?.isCritical !== currentSliData?.isCritical ||
        initialSliData?.status !== currentSliData?.status
      );
      
      if (hasChanged) {
        setSliData(initialSliData);
        stableFormDataRef.current = initialSliData;
        setInputStates({
          nameLength: initialSliData?.name?.length || 0,
          serviceLength: initialSliData?.service?.length || 0,
          sliUrlLength: initialSliData?.sliUrl?.length || 0
        });
      }
    }
  }, [formData?.sliName, formData?.sliUrl, formData?.sliService, formData?.sliCritical, formData?.sliStatus]);

  // Enhanced input change handler with metric-type validation
  const handleInputChange = useCallback((field, value) => {
    setSliData(currentData => {
      const newData = { ...currentData, [field]: value };
      stableFormDataRef.current = newData;
      return newData;
    });
    
    // Update character counts
    setInputStates(currentStates => ({
      ...currentStates,
      [`${field}Length`]: value?.length || 0
    }));

    // Update parent form data (separated from setSliData to prevent loops)  
    const parentFields = {
      name: 'sliName',
      service: 'sliService',
      sliUrl: 'sliUrl',
      isCritical: 'sliCritical',
      callType: 'sliCallType',
      status: 'sliStatus',
      weight: 'sliWeight',
      apiEndpoint: 'sliApiEndpoint',
      errorBudgetAllocated: 'sliErrorBudgetAllocated',
      errorBudgetConsumed: 'sliErrorBudgetConsumed',
      metricSource: 'sliMetricSource'
    };
    
    if (parentFields?.[field] && onChange) {
      // Use a timeout to prevent immediate re-render loops
      setTimeout(() => {
        onChange(parentFields?.[field], value);
      }, 0);
    }

    // Debounced success logging
    if (changeTimeoutRef?.current) {
      clearTimeout(changeTimeoutRef?.current);
    }
    changeTimeoutRef.current = setTimeout(() => {
      const safeValue = String(value || '');
      console.log(`✅ Simple SLI ${field} successfully updated: "${safeValue?.slice(0, 30)}${safeValue?.length > 30 ? '...' : ''}"`);
    }, 500);
  }, [onChange]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (changeTimeoutRef?.current) {
        clearTimeout(changeTimeoutRef?.current);
      }
    };
  }, []);

  const isFormValid = sliData?.name?.trim() && sliData?.service?.trim() && sliData?.sliUrl?.trim();
  const hasData = sliData?.name || sliData?.service || sliData?.sliUrl;

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <span className="text-primary font-semibold text-sm">2</span>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Service Level Indication (SLI)</h3>
            <p className="text-sm text-muted-foreground">
              Define a single SLI for this Simple SLO - each Simple SLO has exactly one SLI
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 text-sm">
            <div className={`w-3 h-3 rounded-full ${hasData ? (isFormValid ? 'bg-green-500' : 'bg-yellow-500') : 'bg-gray-300'}`}></div>
            <span className="text-muted-foreground">
              {!hasData ? 'Not Configured' : isFormValid ? 'SLI Ready' : 'Incomplete'}
            </span>
          </div>
          {!isFormExpanded && (
            <Button
              onClick={() => setIsFormExpanded(true)}
              iconName="Settings"
              iconPosition="left"
              size="sm"
              type="button"
            >
              {hasData ? 'Edit SLI' : 'Configure SLI'}
            </Button>
          )}
        </div>
      </div>

      {/* Simple SLO Information Panel */}
      <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-green-50 border-2 border-blue-200 rounded-lg">
        <div className="flex items-start space-x-3">
          <Icon name="Info" size={16} className="text-blue-600 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium mb-2 text-blue-900">🎯 Simple SLO → Single SLI Relationship</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white p-3 rounded border border-blue-200">
                <p className="font-bold text-blue-900 mb-2">✅ Simple SLO Benefits:</p>
                <ul className="list-disc list-inside space-y-1 text-blue-800">
                  <li>One metric, one target, clear monitoring</li>
                  <li>Easy to understand and maintain</li>
                  <li>Faster alert response times</li>
                  <li>Simplified error budget calculations</li>
                  <li>Direct correlation between metric and SLO</li>
                </ul>
              </div>
              
              <div className="bg-white p-3 rounded border border-green-200">
                <p className="font-bold text-green-900 mb-2">📊 Required SLI Fields:</p>
                <ul className="list-disc list-inside space-y-1 text-green-800">
                  <li><strong>SLI Name:</strong> Unique identifier for this indicator</li>
                  <li><strong>Service:</strong> The service being monitored</li>
                  <li><strong>SLI_URL:</strong> API endpoint or metric path</li>
                  <li><strong>Status:</strong> Current health status</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SLI Summary Card (when not expanded) */}
      {!isFormExpanded && hasData && (
        <div className="bg-muted/20 rounded-lg border border-border p-4 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                <span className="text-primary font-semibold text-sm">1</span>
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-3 mb-2">
                  <h4 className="font-semibold text-foreground">{sliData?.name || 'Unnamed SLI'}</h4>
                  {sliData?.isCritical && (
                    <span className="text-xs bg-destructive/10 text-destructive px-2 py-1 rounded">
                      Critical SLI
                    </span>
                  )}
                  <span className={`text-xs px-2 py-1 rounded ${
                    sliData?.status === 'healthy' ? 'bg-green-100 text-green-800' :
                    sliData?.status === 'warning' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {sliData?.status || 'healthy'}
                  </span>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <div><strong>Service:</strong> {sliData?.service || 'Not specified'}</div>
                  <div><strong>SLI_URL:</strong> {sliData?.sliUrl || 'Not specified'}</div>
                  <div className="flex items-center space-x-4">
                    <span><strong>Weight:</strong> {sliData?.weight || 1}</span>
                    <span><strong>Type:</strong> Simple SLO (1:1 mapping)</span>
                  </div>
                </div>
              </div>
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              iconName="Edit"
              onClick={() => setIsFormExpanded(true)}
              type="button"
            >
              Edit
            </Button>
          </div>
        </div>
      )}

      {/* Empty State (when no data and not expanded) */}
      {!isFormExpanded && !hasData && (
        <div className="text-center py-12 bg-muted/20 rounded-lg border-2 border-dashed border-border">
          <div className="w-12 h-12 bg-blue-500 rounded-full mx-auto mb-4 flex items-center justify-center">
            <span className="text-white text-xl">🎯</span>
          </div>
          <h4 className="text-lg font-semibold text-foreground mb-2">No SLI Configured</h4>
          <p className="text-muted-foreground mb-4">
            Simple SLOs require exactly one SLI to be configured.
            <br />
            This SLI will define the specific metric that determines your SLO's success.
          </p>
          <Button onClick={() => setIsFormExpanded(true)} iconName="Plus" iconPosition="left" type="button">
            Configure SLI
          </Button>
        </div>
      )}

      {/* SLI Configuration Form (when expanded) */}
      {isFormExpanded && (
        <div className="bg-card rounded-lg border-2 border-primary/20 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                <span className="text-primary font-semibold text-sm">1</span>
              </div>
              <h4 className="text-lg font-semibold text-foreground">
                Configure Simple SLO SLI
              </h4>
            </div>
            
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${isFormValid ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-sm text-muted-foreground">
                {isFormValid ? 'Ready to Save' : 'Fill Required Fields'}
              </span>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Core SLI Fields */}
            <div className="space-y-4">
              <Input
                label="SLI Name"
                type="text"
                placeholder="e.g., API_Response_Time_SLI"
                value={sliData?.name || ''}
                onChange={(e) => handleInputChange('name', e?.target?.value)}
                error={errors?.sliName}
                required
                description={`🔹 Unique SLI identifier (${inputStates?.nameLength || 0} chars)`}
                autoComplete="off"
                spellCheck={false}
              />

              <Input
                label="Service"
                type="text"
                placeholder="e.g., user-authentication-api"
                value={sliData?.service || ''}
                onChange={(e) => handleInputChange('service', e?.target?.value)}
                error={errors?.sliService}
                required
                description={`🔹 Service providing this metric (${inputStates?.serviceLength || 0} chars)`}
                autoComplete="off"
                spellCheck={false}
              />

              <Input
                label="SLI_URL"
                type="text"
                placeholder="e.g., GET /api/v1/health"
                value={sliData?.sliUrl || ''}
                onChange={(e) => handleInputChange('sliUrl', e?.target?.value)}
                error={errors?.sliUrl}
                required
                description={`🔹 Format: METHOD /path (${inputStates?.sliUrlLength || 0} chars)`}
                autoComplete="off"
                spellCheck={false}
              />

              <Input
                label="Metric Source (Optional)"
                type="text"
                placeholder="e.g., prometheus, datadog"
                value={sliData?.metricSource || ''}
                onChange={(e) => handleInputChange('metricSource', e?.target?.value)}
                description="Monitoring system source"
                autoComplete="off"
              />
            </div>

            {/* Configuration Fields */}
            <div className="space-y-4">
              <Select
                label="Status"
                placeholder="Select current status"
                options={statusOptions}
                value={sliData?.status || 'healthy'}
                onChange={(value) => handleInputChange('status', value)}
                required
                description="Current health status"
              />

              <Input
                label="Weight"
                type="number"
                placeholder="1"
                min="1"
                max="100"
                value={sliData?.weight || 1}
                onChange={(e) => handleInputChange('weight', e?.target?.value)}
                error={errors?.sliWeight}
                description="SLI weight (default: 1 for simple SLOs)"
                disabled
              />

              <Select
                label="Call Type"
                placeholder="Select call type"
                options={callTypeOptions}
                value={sliData?.callType || 'parallel'}
                onChange={(value) => handleInputChange('callType', value)}
                description="Execution pattern (default: parallel)"
                disabled
              />
            </div>

            <div className="lg:col-span-2">
              <Checkbox
                label="Critical SLI"
                description="Mark as critical - failure will immediately impact SLO status"
                checked={sliData?.isCritical || false}
                onChange={(e) => handleInputChange('isCritical', e?.target?.checked)}
              />
            </div>
          </div>
          
          {/* Real-time Input Status with Copy-Paste Examples */}
          <div className="mt-6 p-4 bg-gradient-to-r from-green-50 to-blue-50 border-2 border-green-200 rounded-lg">
            <div className="text-sm">
              <p className="font-medium mb-3 text-green-800">🎯 Live Input Status & Quick Copy Examples:</p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs mb-4">
                <div className={`p-3 rounded border-2 ${sliData?.name?.trim() ? 'bg-green-100 border-green-300' : 'bg-yellow-50 border-yellow-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <strong>SLI Name:</strong> 
                    <span className={sliData?.name?.trim() ? 'text-green-700' : 'text-yellow-600'}>
                      {sliData?.name?.trim() ? '✅ Complete' : '⏳ Required'}
                    </span>
                  </div>
                  {!sliData?.name?.trim() && (
                    <div className="bg-white p-2 rounded border">
                      <p className="text-xs text-gray-600 mb-1">Copy this example:</p>
                      <code 
                        className="text-blue-700 text-xs cursor-pointer hover:bg-blue-100 p-1 rounded"
                        onClick={() => navigator.clipboard?.writeText('API_Response_Time_SLI')}
                        title="Click to copy"
                      >
                        API_Response_Time_SLI
                      </code>
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-1">
                    Characters: {inputStates?.nameLength || 0}
                  </div>
                </div>
                
                <div className={`p-3 rounded border-2 ${sliData?.service?.trim() ? 'bg-green-100 border-green-300' : 'bg-yellow-50 border-yellow-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <strong>Service:</strong> 
                    <span className={sliData?.service?.trim() ? 'text-green-700' : 'text-yellow-600'}>
                      {sliData?.service?.trim() ? '✅ Complete' : '⏳ Required'}
                    </span>
                  </div>
                  {!sliData?.service?.trim() && (
                    <div className="bg-white p-2 rounded border">
                      <p className="text-xs text-gray-600 mb-1">Copy this example:</p>
                      <code 
                        className="text-blue-700 text-xs cursor-pointer hover:bg-blue-100 p-1 rounded"
                        onClick={() => navigator.clipboard?.writeText('user-authentication-api')}
                        title="Click to copy"
                      >
                        user-authentication-api
                      </code>
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-1">
                    Characters: {inputStates?.serviceLength || 0}
                  </div>
                </div>
                
                <div className={`p-3 rounded border-2 ${sliData?.sliUrl?.trim() ? 'bg-green-100 border-green-300' : 'bg-yellow-50 border-yellow-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <strong>SLI_URL:</strong> 
                    <span className={sliData?.sliUrl?.trim() ? 'text-green-700' : 'text-yellow-600'}>
                      {sliData?.sliUrl?.trim() ? '✅ Complete' : '⏳ Required'}
                    </span>
                  </div>
                  {!sliData?.sliUrl?.trim() && (
                    <div className="bg-white p-2 rounded border">
                      <p className="text-xs text-gray-600 mb-1">Copy this example:</p>
                      <code 
                        className="text-blue-700 text-xs cursor-pointer hover:bg-blue-100 p-1 rounded"
                        onClick={() => navigator.clipboard?.writeText('GET /api/v1/health')}
                        title="Click to copy"
                      >
                        GET /api/v1/health
                      </code>
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-1">
                    Characters: {inputStates?.sliUrlLength || 0}
                  </div>
                </div>
              </div>
              
              <div className="p-3 bg-white border border-green-300 rounded text-xs">
                <strong>💡 Simple SLO Best Practices:</strong>
                <ul className="list-disc list-inside mt-2 space-y-1 text-green-800">
                  <li>Use descriptive SLI names that clearly identify the metric being measured</li>
                  <li>Service names should match your actual service architecture</li>
                  <li>SLI_URLs should represent the actual endpoints being monitored</li>
                  <li>One SLI per Simple SLO ensures clear accountability and easier troubleshooting</li>
                </ul>
              </div>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 mt-6 pt-4 border-t border-border">
            <Button
              variant="outline"
              onClick={() => setIsFormExpanded(false)}
              type="button"
            >
              Collapse
            </Button>
            <Button
              onClick={() => setIsFormExpanded(false)}
              iconName="Check"
              iconPosition="left"
              type="button"
              disabled={!isFormValid}
              className={!isFormValid ? 'opacity-50 cursor-not-allowed' : ''}
            >
              Save SLI Configuration
            </Button>
          </div>
        </div>
      )}

      {/* SLI Configuration Summary */}
      {hasData && (
        <div className="mt-6 pt-4 border-t border-border">
          <h4 className="text-sm font-semibold text-foreground mb-3">Simple SLO Configuration Summary</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="bg-blue-50 p-3 rounded border border-blue-200">
              <span className="text-muted-foreground">SLO Type: </span>
              <span className="font-semibold text-foreground">Simple (1:1)</span>
            </div>
            <div className="bg-green-50 p-3 rounded border border-green-200">
              <span className="text-muted-foreground">SLI Count: </span>
              <span className="font-semibold text-foreground">1 SLI</span>
            </div>
            <div className="bg-yellow-50 p-3 rounded border border-yellow-200">
              <span className="text-muted-foreground">Status: </span>
              <span className="font-semibold text-foreground">{sliData?.status || 'healthy'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SimpleSLISection;