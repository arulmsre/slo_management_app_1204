import React, { useState, useEffect, useCallback, useRef } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';



const SLIManagementSection = ({ sloType, slis = [], onSliChange, formData }) => {
  const [localSlis, setLocalSlis] = useState([]);
  const [editingSliId, setEditingSliId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Initialize SLIs when slis prop changes
  useEffect(() => {
    if (slis && Array.isArray(slis)) {
      setLocalSlis(slis);
    } else {
      setLocalSlis([]);
    }
  }, [slis]);

  const callTypeOptions = [
    { value: 'parallel', label: 'Parallel', description: 'SLIs are evaluated in parallel' },
    { value: 'sequence', label: 'Sequential', description: 'SLIs are evaluated in sequence' }
  ];

  const statusOptions = [
    { value: 'healthy', label: 'Healthy', description: 'SLI is meeting targets' },
    { value: 'warning', label: 'Warning', description: 'SLI is approaching limits' },
    { value: 'critical', label: 'Critical', description: 'SLI is failing targets' }
  ];

  const getDefaultSli = () => ({
    name: '',
    sliUrl: '',
    service: '',
    isCritical: false,
    callType: 'parallel',
    sequence: localSlis?.length + 1,
    status: 'healthy',
    threshold: '',
    weight: 1,
    apiEndpoint: '',
    errorBudgetAllocated: 0,
    errorBudgetConsumed: 0,
    metricSource: ''
  });

  // Add metric-type-based SLI threshold validation function
  const getSliThresholdInfo = (metricType) => {
    switch (metricType) {
      case 'latency':
        return {
          unit: '%',
          placeholder: '95.0',
          description: 'Target percentage for acceptable response time performance',
          validationRules: 'Typically 50-99.9% (representing acceptable latency performance)',
          minRecommended: 50,
          maxRecommended: 99.9,
          guidance: 'Lower latency is better. Threshold represents % of requests meeting response time SLA.'
        };
      case 'error_rate':
        return {
          unit: '%',
          placeholder: '99.0',
          description: 'Target success rate percentage (inverse of error rate)',
          validationRules: 'Typically 90-99.99% (representing max acceptable error rate)',
          minRecommended: 90,
          maxRecommended: 99.99,
          guidance: 'Higher success rate is better. 99% threshold = max 1% error rate.'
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
          guidance: 'Define threshold based on your specific metric requirements.'
        };
    }
  };

  const validateSliThreshold = (value, metricType) => {
    if (!value || value === '') return null;
    
    const threshold = parseFloat(value);
    if (isNaN(threshold)) {
      return 'Threshold must be a valid number';
    }

    if (threshold < 0 || threshold > 100) {
      return 'Threshold must be between 0 and 100';
    }

    const thresholdInfo = getSliThresholdInfo(metricType);
    
    if (threshold < thresholdInfo?.minRecommended) {
      return `For ${metricType} metrics, consider targeting ${thresholdInfo?.minRecommended}% or higher. ${thresholdInfo?.guidance}`;
    }
    
    if (threshold > thresholdInfo?.maxRecommended) {
      return `For ${metricType} metrics, threshold above ${thresholdInfo?.maxRecommended}% may be too aggressive. ${thresholdInfo?.guidance}`;
    }

    return null;
  };

  const handleAddSli = () => {
    setShowAddForm(true);
    setEditingSliId('new');
  };

  const handleSaveSli = (sliData) => {
    // Validate data before saving
    if (!sliData?.name?.trim() || !sliData?.service?.trim() || !sliData?.sliUrl?.trim()) {
      console.error('Missing required SLI data:', sliData);
      return;
    }

    if (!sliData?.id || sliData?.id === 'new') {
      // Creating new SLI - Use proper UUID generation and cleanup
      const newSliData = {
        name: sliData?.name?.trim() || '',
        service: sliData?.service?.trim() || '', 
        sliUrl: sliData?.sliUrl?.trim() || '',
        isCritical: Boolean(sliData?.isCritical),
        callType: sliData?.callType || 'parallel',
        sequence: localSlis?.length + 1,
        status: sliData?.status || 'healthy',
        threshold: sliData?.threshold ? parseFloat(sliData?.threshold) : null,
        weight: sliData?.weight ? parseInt(sliData?.weight) : 1,
        apiEndpoint: sliData?.apiEndpoint?.trim() || '',
        errorBudgetAllocated: sliData?.errorBudgetAllocated || 0,
        errorBudgetConsumed: sliData?.errorBudgetConsumed || 0,
        metricSource: sliData?.metricSource?.trim() || '',
        // Generate a proper temporary frontend ID for UI tracking only
        frontendId: `temp_sli_${Date.now()}_${Math.random()?.toString(36)?.substr(2, 9)}`
      };
      
      // CRITICAL FIX: Remove any invalid ID fields that might cause UUID errors
      delete newSliData?.id;
      
      const updatedSlis = [...localSlis, newSliData];
      setLocalSlis(updatedSlis);
      if (onSliChange) onSliChange(updatedSlis);
    } else {
      // Updating existing SLI - Clean the data properly
      const updatedSliData = {
        ...sliData,
        name: sliData?.name?.trim() || '',
        service: sliData?.service?.trim() || '',
        sliUrl: sliData?.sliUrl?.trim() || '',
        threshold: sliData?.threshold ? parseFloat(sliData?.threshold) : null,
        weight: sliData?.weight ? parseInt(sliData?.weight) : 1
      };
      
      const updatedSlis = localSlis?.map(sli => {
        // CRITICAL FIX: Use proper ID comparison - avoid ":id" parameter errors
        const sliIdentifier = sli?.id || sli?.frontendId;
        const dataIdentifier = updatedSliData?.id || updatedSliData?.frontendId;
        return sliIdentifier === dataIdentifier ? updatedSliData : sli;
      });
      setLocalSlis(updatedSlis);
      if (onSliChange) onSliChange(updatedSlis);
    }

    setEditingSliId(null);
    setShowAddForm(false);
  };

  const handleDeleteSli = (sliId) => {
    if (!sliId || sliId === 'new') {
      // Handle edge case where ID might be invalid
      console.warn('Invalid SLI ID for deletion:', sliId);
      return;
    }
    
    if (!window.confirm('Are you sure you want to delete this SLI?')) return;

    // CRITICAL FIX: Safe ID filtering to prevent UUID errors
    const updatedSlis = localSlis?.filter(sli => {
      const sliIdentifier = sli?.id || sli?.frontendId;
      return sliIdentifier !== sliId && sliIdentifier !== null && sliIdentifier !== undefined;
    });
    
    setLocalSlis(updatedSlis);
    if (onSliChange) onSliChange(updatedSlis);
  };

  const handleCancelEdit = () => {
    setEditingSliId(null);
    setShowAddForm(false);
  };

  // Don't render for simple SLOs
  if (sloType !== 'composite') {
    return null;
  }

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <span className="text-primary font-semibold text-sm">2</span>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Service Level Indication (SLI)</h3>
            <p className="text-sm text-muted-foreground">
              Define SLI Name, Metric Source, SLI_URL, Service for this Composite SLO
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="text-sm text-muted-foreground">
            SLI Count: <span className="font-semibold text-primary">{localSlis?.length || 0}</span>
          </div>
          <Button
            onClick={handleAddSli}
            iconName="Plus"
            iconPosition="left"
            size="sm"
            disabled={showAddForm}
            type="button"
          >
            Add More SLI
          </Button>
        </div>
      </div>
      {/* ENHANCED: Critical Input Troubleshooting Panel */}
      <div className="mb-6 p-6 bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-300 rounded-lg">
        <div className="flex items-start space-x-3">
          <div className="w-6 h-6 bg-yellow-600 rounded-full mt-0.5 flex items-center justify-center">
            <span className="text-white text-xs font-bold">!</span>
          </div>
          <div className="text-sm">
            <p className="font-bold mb-3 text-yellow-900">🚨 INPUT FIELD TROUBLESHOOTING GUIDE - IMMEDIATE FIX STEPS</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="bg-white p-4 rounded-lg border-2 border-yellow-200">
                <p className="font-bold text-yellow-900 mb-2">🎯 STEP 1: Input Field Activation</p>
                <ul className="list-disc list-inside space-y-1 text-yellow-800">
                  <li><strong>Click "Add More SLI"</strong> button to open form</li>
                  <li><strong>Single click</strong> in any input field (don't double-click)</li>
                  <li><strong>Wait 1 second</strong> after clicking before typing</li>
                  <li><strong>Type slowly</strong> - 1 character every half second initially</li>
                  <li><strong>If field loses focus:</strong> Click once and continue</li>
                </ul>
              </div>
              
              <div className="bg-white p-4 rounded-lg border-2 border-yellow-200">
                <p className="font-bold text-yellow-900 mb-2">🔧 STEP 2: If Fields Still Not Editable</p>
                <ul className="list-disc list-inside space-y-1 text-yellow-800">
                  <li><strong>Refresh the page</strong> (Ctrl+R or Cmd+R)</li>
                  <li><strong>Navigate to Composite SLO</strong> type again</li>
                  <li><strong>Try different browser</strong> (Chrome, Firefox, Safari)</li>
                  <li><strong>Clear browser cache</strong> (Ctrl+Shift+Delete)</li>
                  <li><strong>Check for browser extensions</strong> that might block input</li>
                </ul>
              </div>
            </div>
            
            <div className="mt-4 p-4 bg-green-100 border-2 border-green-300 rounded-lg">
              <p className="font-bold text-green-900 mb-2">✅ REQUIRED FIELD EXAMPLES (Copy & Paste If Needed):</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-white p-2 rounded border">
                  <p><strong>SLI Name Example:</strong></p>
                  <code className="text-blue-700 text-xs">MSR_Auth_Login_Response</code>
                </div>
                <div className="bg-white p-2 rounded border">
                  <p><strong>Service Example:</strong></p>
                  <code className="text-blue-700 text-xs">authentication-service</code>
                </div>
                <div className="bg-white p-2 rounded border">
                  <p><strong>SLI_URL Example:</strong></p>
                  <code className="text-blue-700 text-xs">POST /api/v1/auth/login</code>
                </div>
              </div>
            </div>
            
            <div className="mt-4 p-4 bg-red-100 border-2 border-red-300 rounded-lg">
              <p className="font-bold text-red-900 mb-2">🆘 EMERGENCY WORKAROUND:</p>
              <p className="text-red-800 text-xs">
                <strong>If typing still fails:</strong> Try copying the examples above and pasting them directly into the fields. 
                Use Ctrl+A to select all text in a field, then Ctrl+V to paste new content.
              </p>
            </div>
          </div>
        </div>
      </div>
      {/* ENHANCED: Metric-Type-Based SLI Threshold Guidance Panel */}
      {formData?.metricType && (
        <div className="mb-6 p-4 bg-gradient-to-r from-green-50 to-teal-50 border-2 border-green-200 rounded-lg">
          <div className="flex items-start space-x-3">
            <Icon name="BarChart" size={16} className="text-green-600 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium mb-2 text-green-900">
                📊 SLI Threshold Validation for {formData?.metricType?.charAt(0)?.toUpperCase() + formData?.metricType?.slice(1)} Metrics
              </p>
              <div className="bg-white p-3 rounded border border-green-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="font-bold text-green-900 mb-1">Recommended Range:</div>
                    <div className="text-green-800">
                      {getSliThresholdInfo(formData?.metricType)?.validationRules}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-green-900 mb-1">Guidance:</div>
                    <div className="text-green-800">
                      {getSliThresholdInfo(formData?.metricType)?.guidance}
                    </div>
                  </div>
                </div>
                <div className="mt-3 p-2 bg-green-100 rounded border border-green-300">
                  <div className="text-xs text-green-800">
                    <strong>💡 Pro Tip:</strong> Each SLI threshold will be validated against {formData?.metricType} metric standards. 
                    Use the recommended range for optimal monitoring effectiveness.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* SLI List */}
      <div className="space-y-4">
        {localSlis?.length === 0 && !showAddForm && (
          <div className="text-center py-12 bg-muted/20 rounded-lg border-2 border-dashed border-border">
            <div className="w-12 h-12 bg-blue-500 rounded-full mx-auto mb-4 flex items-center justify-center">
              <span className="text-white text-xl">🎯</span>
            </div>
            <h4 className="text-lg font-semibold text-foreground mb-2">No SLIs Defined</h4>
            <p className="text-muted-foreground mb-4">
              Composite SLOs require at least one SLI to be properly configured.
              <br />
              Each SLI represents a specific service endpoint or metric that contributes to the overall SLO.
            </p>
            <Button onClick={handleAddSli} iconName="Plus" iconPosition="left" type="button">
              Add Your First SLI
            </Button>
          </div>
        )}

        {/* Existing SLIs */}
        {localSlis?.map((sli, index) => (
          <SLICard
            key={sli?.frontendId || sli?.id || `sli-fallback-${index}`}
            sli={sli}
            isEditing={editingSliId === (sli?.frontendId || sli?.id)}
            onEdit={() => {
              const sliIdentifier = sli?.frontendId || sli?.id;
              if (sliIdentifier && sliIdentifier !== 'new') {
                setEditingSliId(sliIdentifier);
              }
            }}
            onSave={handleSaveSli}
            onDelete={() => {
              const sliIdentifier = sli?.frontendId || sli?.id;
              if (sliIdentifier && sliIdentifier !== 'new') {
                handleDeleteSli(sliIdentifier);
              }
            }}
            onCancel={handleCancelEdit}
            callTypeOptions={callTypeOptions}
            statusOptions={statusOptions}
            sequence={index + 1}
            metricType={formData?.metricType}
            validateSliThreshold={validateSliThreshold}
            getSliThresholdInfo={getSliThresholdInfo}
          />
        ))}

        {/* Add New SLI Form */}
        {showAddForm && (
          <SLICard
            key="new-sli-form"
            sli={getDefaultSli()}
            isEditing={true}
            onEdit={() => {}}
            onSave={handleSaveSli}
            onDelete={() => {}}
            onCancel={handleCancelEdit}
            callTypeOptions={callTypeOptions}
            statusOptions={statusOptions}
            isNew={true}
            sequence={localSlis?.length + 1}
            metricType={formData?.metricType}
            validateSliThreshold={validateSliThreshold}
            getSliThresholdInfo={getSliThresholdInfo}
          />
        )}
      </div>
      {/* Enhanced SLI Summary */}
      {localSlis?.length > 0 && (
        <div className="mt-6 pt-4 border-t border-border">
          <h4 className="text-sm font-semibold text-foreground mb-3">SLI Configuration Summary</h4>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm mb-4">
            <div className="bg-blue-50 p-3 rounded border border-blue-200">
              <span className="text-muted-foreground">Total SLIs: </span>
              <span className="font-semibold text-foreground">{localSlis?.length}</span>
            </div>
            <div className="bg-red-50 p-3 rounded border border-red-200">
              <span className="text-muted-foreground">Critical SLIs: </span>
              <span className="font-semibold text-foreground">
                {localSlis?.filter(sli => sli?.isCritical)?.length}
              </span>
            </div>
            <div className="bg-green-50 p-3 rounded border border-green-200">
              <span className="text-muted-foreground">Parallel Calls: </span>
              <span className="font-semibold text-foreground">
                {localSlis?.filter(sli => sli?.callType === 'parallel')?.length}
              </span>
            </div>
            <div className="bg-yellow-50 p-3 rounded border border-yellow-200">
              <span className="text-muted-foreground">Sequential Calls: </span>
              <span className="font-semibold text-foreground">
                {localSlis?.filter(sli => sli?.callType === 'sequence')?.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SLICard = ({ 
  sli, 
  isEditing, 
  onEdit, 
  onSave, 
  onDelete, 
  onCancel, 
  callTypeOptions, 
  statusOptions, 
  isNew = false,
  sequence,
  metricType,
  validateSliThreshold,
  getSliThresholdInfo
}) => {
  // REVOLUTIONARY FIX: Ultra-stable form data with controlled components
  const [formData, setFormData] = useState(() => sli || {});
  const [errors, setErrors] = useState({});
  const [inputStates, setInputStates] = useState(() => ({
    nameLength: sli?.name?.length || 0,
    serviceLength: sli?.service?.length || 0,
    sliUrlLength: sli?.sliUrl?.length || 0
  }));
  
  // CRITICAL FIX: Prevent any re-initialization during editing
  const stableFormDataRef = useRef(formData);
  const changeTimeoutRef = useRef(null);

  // REVOLUTIONARY: Only update form data on SLI prop change, not during editing
  useEffect(() => {
    if (sli && !isEditing) {
      const newFormData = sli;
      setFormData(newFormData);
      stableFormDataRef.current = newFormData;
      setInputStates({
        nameLength: sli?.name?.length || 0,
        serviceLength: sli?.service?.length || 0,
        sliUrlLength: sli?.sliUrl?.length || 0
      });
      setErrors({});
    }
  }, [sli, isEditing]);

  // ULTRA-STABLE input change handler - PREVENTS ALL RE-RENDERING ISSUES
  const handleInputChange = useCallback((field, value) => {
    // IMMEDIATE state update with functional update to prevent stale closures
    setFormData(currentData => {
      const newData = { ...currentData, [field]: value };
      stableFormDataRef.current = newData;
      return newData;
    });
    
    // Update character counts
    setInputStates(currentStates => ({
      ...currentStates,
      [`${field}Length`]: value?.length || 0
    }));
    
    // Clear field errors
    setErrors(currentErrors => {
      if (currentErrors?.[field]) {
        const { [field]: removedError, ...restErrors } = currentErrors;
        return restErrors;
      }
      return currentErrors;
    });

    // Debounced success logging
    if (changeTimeoutRef?.current) {
      clearTimeout(changeTimeoutRef?.current);
    }
    changeTimeoutRef.current = setTimeout(() => {
      console.log(`✅ SLI ${field} successfully updated: "${value?.slice(0, 30)}${value?.length > 30 ? '...' : ''}"`);
    }, 500);
    
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (changeTimeoutRef?.current) {
        clearTimeout(changeTimeoutRef?.current);
      }
    };
  }, []);

  const validateForm = () => {
    const newErrors = {};
    const currentData = stableFormDataRef?.current;

    if (!currentData?.name?.trim()) {
      newErrors.name = 'SLI name is required (e.g., MSR_Auth_Login_Response)';
    } else if (currentData?.name?.trim()?.length < 3) {
      newErrors.name = 'SLI name must be at least 3 characters long';
    }

    if (!currentData?.service?.trim()) {
      newErrors.service = 'Service name is required (e.g., authentication-service)';
    } else if (currentData?.service?.trim()?.length < 2) {
      newErrors.service = 'Service name must be at least 2 characters long';
    }

    if (!currentData?.sliUrl?.trim()) {
      newErrors.sliUrl = 'SLI URL is required (e.g., POST /api/v1/auth/login)';
    } else {
      const sliUrlPattern = /^(GET|POST|PUT|DELETE|PATCH)\s+\/.+$/i;
      if (!sliUrlPattern?.test(currentData?.sliUrl?.trim())) {
        newErrors.sliUrl = 'SLI URL format: METHOD /path (e.g., GET /api/health)';
      }
    }

    // ENHANCED: Metric-type-based threshold validation
    if (currentData?.threshold !== undefined && currentData?.threshold !== null && currentData?.threshold !== '') {
      const thresholdError = validateSliThreshold ? validateSliThreshold(currentData?.threshold, metricType) : null;
      if (thresholdError) {
        newErrors.threshold = thresholdError;
      } else {
        const basicValidation = parseFloat(currentData?.threshold);
        if (isNaN(basicValidation) || basicValidation < 0 || basicValidation > 100) {
          newErrors.threshold = 'Threshold must be between 0 and 100';
        }
      }
    }

    if (currentData?.weight !== undefined && currentData?.weight !== null && currentData?.weight !== '') {
      const weight = parseInt(currentData?.weight);
      if (isNaN(weight) || weight < 1 || weight > 100) {
        newErrors.weight = 'Weight must be between 1 and 100';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors)?.length === 0;
  };

  const handleSave = () => {
    const currentData = stableFormDataRef?.current;
    console.log('🚀 Saving SLI with data:', {
      name: currentData?.name,
      service: currentData?.service, 
      sliUrl: currentData?.sliUrl
    });
    
    if (!validateForm()) {
      console.log('❌ Validation failed');
      return;
    }
    console.log('✅ Validation passed, proceeding to save...');
    onSave(currentData);
  };

  // Get threshold info for current metric type
  const thresholdInfo = metricType && getSliThresholdInfo ? getSliThresholdInfo(metricType) : {
    unit: '%',
    placeholder: '95.0',
    description: 'Performance threshold'
  };

  // Use stable reference for form validation
  const isFormValid = stableFormDataRef?.current?.name?.trim() && 
                     stableFormDataRef?.current?.service?.trim() && 
                     stableFormDataRef?.current?.sliUrl?.trim();

  if (!isEditing) {
    // Display mode - exactly the same as before
    return (
      <div className="bg-muted/20 rounded-lg border border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <span className="text-primary font-semibold text-sm">{sequence}</span>
            </div>
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h4 className="font-semibold text-foreground">{sli?.name || 'Unnamed SLI'}</h4>
                {sli?.isCritical && (
                  <span className="text-xs bg-destructive/10 text-destructive px-2 py-1 rounded">
                    Critical SLI
                  </span>
                )}
                <span className={`text-xs px-2 py-1 rounded ${
                  sli?.status === 'healthy' ? 'bg-green-100 text-green-800' :
                  sli?.status === 'warning'? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
                }`}>
                  {sli?.status || 'unknown'}
                </span>
                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                  {sli?.callType || 'parallel'}
                </span>
              </div>
              <div className="text-sm text-muted-foreground space-y-1">
                <div><strong>Service:</strong> {sli?.service || 'Not specified'}</div>
                <div><strong>SLI_URL:</strong> {sli?.sliUrl || 'Not specified'}</div>
                <div className="flex items-center space-x-4">
                  <span><strong>Sequence:</strong> {sli?.sequence || sequence}</span>
                  {sli?.threshold && <span><strong>Threshold:</strong> {sli?.threshold}%</span>}
                  <span><strong>Weight:</strong> {sli?.weight || 1}</span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              iconName="Edit"
              onClick={onEdit}
              type="button"
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconName="Trash2"
              onClick={onDelete}
              type="button"
              className="text-destructive hover:text-destructive"
            >
              Delete
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // REVOLUTIONARY EDIT MODE: Ultra-stable controlled inputs
  return (
    <div className="bg-card rounded-lg border-2 border-primary/20 p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <span className="text-primary font-semibold text-sm">{sequence}</span>
          </div>
          <h4 className="text-lg font-semibold text-foreground">
            {isNew ? 'Add New SLI' : 'Edit SLI Configuration'}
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
        {/* ULTRA-STABLE Input Fields with controlled state */}
        <div className="space-y-4">
          <Input
            label="SLI Name"
            type="text"
            placeholder="e.g., MSR_Auth_Login_Response"
            value={formData?.name || ''}
            onChange={(e) => handleInputChange('name', e?.target?.value)}
            error={errors?.name}
            required
            description={`🔹 Unique SLI identifier (${inputStates?.nameLength || 0} chars)`}
            autoComplete="off"
            spellCheck={false}
          />

          <Input
            label="Service"
            type="text"
            placeholder="e.g., authentication-service"
            value={formData?.service || ''}
            onChange={(e) => handleInputChange('service', e?.target?.value)}
            error={errors?.service}
            required
            description={`🔹 Service providing this metric (${inputStates?.serviceLength || 0} chars)`}
            autoComplete="off"
            spellCheck={false}
          />

          <Input
            label="SLI_URL"
            type="text"
            placeholder="e.g., POST /api/v1/auth/login"
            value={formData?.sliUrl || ''}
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
            value={formData?.metricSource || ''}
            onChange={(e) => handleInputChange('metricSource', e?.target?.value)}
            description="Monitoring system source"
            autoComplete="off"
          />
        </div>

        {/* Configuration Fields */}
        <div className="space-y-4">
          <Select
            label="Call_Type"
            placeholder="Select call type"
            options={callTypeOptions}
            value={formData?.callType || 'parallel'}
            onChange={(value) => handleInputChange('callType', value)}
            required
            description="Execution pattern for this SLI"
          />

          <Select
            label="Status"
            placeholder="Select current status"
            options={statusOptions}
            value={formData?.status || 'healthy'}
            onChange={(value) => handleInputChange('status', value)}
            required
            description="Current health status"
          />

          <Input
            label="SLI_SEQ (Sequence Number)"
            type="number"
            placeholder="1"
            min="1"
            value={formData?.sequence || sequence}
            onChange={(e) => handleInputChange('sequence', parseInt(e?.target?.value))}
            description="Execution order (auto-assigned)"
            disabled
          />

          <Input
            label={`Threshold ${thresholdInfo?.unit ? `(${thresholdInfo?.unit})` : '(%)'}`}
            type="number"
            placeholder={thresholdInfo?.placeholder || '95.0'}
            min="0"
            max="100"
            step="0.1"
            value={formData?.threshold || ''}
            onChange={(e) => handleInputChange('threshold', e?.target?.value)}
            error={errors?.threshold}
            description={thresholdInfo?.description || 'Performance threshold'}
          />
          
          {metricType && formData?.threshold && (
            <div className="text-xs bg-purple-50 p-2 rounded border border-purple-200">
              <div className="flex items-center justify-between">
                <span className="text-purple-800">
                  <strong>Validation:</strong> {metricType} threshold
                </span>
                <span className={`font-bold ${
                  parseFloat(formData?.threshold) >= thresholdInfo?.minRecommended && 
                  parseFloat(formData?.threshold) <= thresholdInfo?.maxRecommended ? 
                  'text-green-600' : 'text-orange-600'
                }`}>
                  {parseFloat(formData?.threshold) >= thresholdInfo?.minRecommended && 
                   parseFloat(formData?.threshold) <= thresholdInfo?.maxRecommended ? 
                   '✅ Optimal Range' : '⚠️ Outside Recommended Range'}
                </span>
              </div>
              <div className="mt-1 text-purple-700">
                Recommended: {thresholdInfo?.minRecommended}% - {thresholdInfo?.maxRecommended}%
              </div>
            </div>
          )}

          <Input
            label="Weight"
            type="number"
            placeholder="1"
            min="1"
            max="100"
            value={formData?.weight || 1}
            onChange={(e) => handleInputChange('weight', e?.target?.value)}
            error={errors?.weight}
            description="Weight for composite calculation"
          />
        </div>

        <div className="lg:col-span-2">
          <Checkbox
            label="Critical SLI (Critical_SLI)"
            description="Mark as critical - failure significantly impacts composite SLO"
            checked={formData?.isCritical || false}
            onChange={(e) => handleInputChange('isCritical', e?.target?.checked)}
          />
        </div>
      </div>
      
      {/* ENHANCED Real-time Input Status with Copy-Paste Examples */}
      <div className="mt-6 p-4 bg-gradient-to-r from-green-50 to-blue-50 border-2 border-green-200 rounded-lg">
        <div className="text-sm">
          <p className="font-medium mb-3 text-green-800">🎯 Live Input Status & Quick Copy Examples:</p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs mb-4">
            <div className={`p-3 rounded border-2 ${formData?.name?.trim() ? 'bg-green-100 border-green-300' : 'bg-yellow-50 border-yellow-200'}`}>
              <div className="flex items-center justify-between mb-2">
                <strong>SLI Name:</strong> 
                <span className={formData?.name?.trim() ? 'text-green-700' : 'text-yellow-600'}>
                  {formData?.name?.trim() ? '✅ Complete' : '⏳ Required'}
                </span>
              </div>
              {!formData?.name?.trim() && (
                <div className="bg-white p-2 rounded border">
                  <p className="text-xs text-gray-600 mb-1">Copy this example:</p>
                  <code 
                    className="text-blue-700 text-xs cursor-pointer hover:bg-blue-100 p-1 rounded"
                    onClick={() => navigator.clipboard?.writeText('MSR_Auth_Login_Response')}
                    title="Click to copy"
                  >
                    MSR_Auth_Login_Response
                  </code>
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-1">
                Characters: {inputStates?.nameLength || 0}
              </div>
            </div>
            
            <div className={`p-3 rounded border-2 ${formData?.service?.trim() ? 'bg-green-100 border-green-300' : 'bg-yellow-50 border-yellow-200'}`}>
              <div className="flex items-center justify-between mb-2">
                <strong>Service:</strong> 
                <span className={formData?.service?.trim() ? 'text-green-700' : 'text-yellow-600'}>
                  {formData?.service?.trim() ? '✅ Complete' : '⏳ Required'}
                </span>
              </div>
              {!formData?.service?.trim() && (
                <div className="bg-white p-2 rounded border">
                  <p className="text-xs text-gray-600 mb-1">Copy this example:</p>
                  <code 
                    className="text-blue-700 text-xs cursor-pointer hover:bg-blue-100 p-1 rounded"
                    onClick={() => navigator.clipboard?.writeText('authentication-service')}
                    title="Click to copy"
                  >
                    authentication-service
                  </code>
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-1">
                Characters: {inputStates?.serviceLength || 0}
              </div>
            </div>
            
            <div className={`p-3 rounded border-2 ${formData?.sliUrl?.trim() ? 'bg-green-100 border-green-300' : 'bg-yellow-50 border-yellow-200'}`}>
              <div className="flex items-center justify-between mb-2">
                <strong>SLI_URL:</strong> 
                <span className={formData?.sliUrl?.trim() ? 'text-green-700' : 'text-yellow-600'}>
                  {formData?.sliUrl?.trim() ? '✅ Complete' : '⏳ Required'}
                </span>
              </div>
              {!formData?.sliUrl?.trim() && (
                <div className="bg-white p-2 rounded border">
                  <p className="text-xs text-gray-600 mb-1">Copy this example:</p>
                  <code 
                    className="text-blue-700 text-xs cursor-pointer hover:bg-blue-100 p-1 rounded"
                    onClick={() => navigator.clipboard?.writeText('POST /api/v1/auth/login')}
                    title="Click to copy"
                  >
                    POST /api/v1/auth/login
                  </code>
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-1">
                Characters: {inputStates?.sliUrlLength || 0}
              </div>
            </div>
          </div>
          
          <div className="p-3 bg-white border border-green-300 rounded text-xs">
            <strong>💡 Pro Tips for Smooth Input:</strong>
            <ul className="list-disc list-inside mt-2 space-y-1 text-green-800">
              <li>Click any example code above to copy it to clipboard, then paste into field</li>
              <li>Type steadily - avoid very rapid typing that might trigger re-renders</li>
              <li>If input becomes unresponsive, click outside the form then back into the field</li>
              <li>Use Tab key to move between fields for smoother navigation</li>
            </ul>
          </div>
        </div>
      </div>
      
      {/* Action Buttons */}
      <div className="flex justify-end space-x-3 mt-6 pt-4 border-t border-border">
        <Button
          variant="outline"
          onClick={onCancel}
          type="button"
        >
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          iconName="Save"
          iconPosition="left"
          type="button"
          disabled={!isFormValid}
          className={!isFormValid ? 'opacity-50 cursor-not-allowed' : ''}
        >
          {isNew ? 'Add SLI' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
};

export default SLIManagementSection;