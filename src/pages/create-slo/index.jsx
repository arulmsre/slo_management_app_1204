import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/ui/Header';


import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';
import ImportTemplateModal from './components/ImportTemplateModal';

// Import all components
import BasicInformationSection from './components/BasicInformationSection';

import AlertingConfigurationSection from './components/AlertingConfigurationSection';
import SchedulingSection from './components/SchedulingSection';
import TemplateSelector from './components/TemplateSelector';
import SLOPreviewPanel from './components/SLOPreviewPanel';
import SLIManagementSection from './components/SLIManagementSection';
import SimpleSLISection from './components/SimpleSLISection';
import MetricQueryBuilderSection from './components/MetricQueryBuilderSection';

// Import services
import { sloService } from '../../services/sloService';
import { useAuth } from '../../contexts/AuthContext';

const CreateSLO = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');
  const [slis, setSlis] = useState([]); // SLIs state for composite SLOs
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Function to validate SLI target based on metric type
  const validateSliTargetByMetricType = (sliTarget, metricType) => {
    if (!sliTarget || sliTarget === '') return null;
    
    const target = parseFloat(sliTarget);
    if (isNaN(target)) {
      return 'SLI target must be a valid number';
    }

    // Base validation: must be between 0 and 100
    if (target < 0 || target > 100) {
      return 'SLI target must be between 0 and 100';
    }

    // Metric-type-specific validation rules
    switch (metricType) {
      case 'latency':
        // For latency, lower values are better - typically measured in milliseconds
        // But when expressed as percentage for SLI, should be reasonable
        if (target < 50) {
          return 'For latency metrics, SLI target should typically be 50% or higher (representing acceptable response time percentage)';
        }
        if (target > 99.9) {
          return 'For latency metrics, SLI target above 99.9% may be too aggressive and hard to achieve';
        }
        break;
        
      case 'error_rate':
        // For error rate, we typically want low error rates
        // SLI target represents acceptable success rate (inverse of error rate)
        if (target < 90) {
          return 'For error rate metrics, SLI target should typically be 90% or higher (representing maximum 10% error rate)';
        }
        if (target > 99.99) {
          return 'For error rate metrics, SLI target above 99.99% may be unrealistic in production environments';
        }
        break;
        
      case 'availability':
        // Availability should be high percentage
        if (target < 95) {
          return 'For availability metrics, SLI target should typically be 95% or higher for production services';
        }
        if (target > 99.999) {
          return 'For availability metrics, SLI target above 99.999% (5 nines) is extremely difficult to achieve';
        }
        break;
        
      case 'throughput':
        // Throughput can vary widely, but as percentage it should be reasonable
        if (target < 70) {
          return 'For throughput metrics, SLI target should typically be 70% or higher of expected capacity';
        }
        if (target > 95) {
          return 'For throughput metrics, SLI target above 95% may not allow sufficient headroom for traffic spikes';
        }
        break;
        
      case 'saturation':
        // Saturation should not be too high (resource utilization)
        if (target > 80) {
          return 'For saturation metrics, SLI target should typically be 80% or lower to avoid resource exhaustion';
        }
        if (target < 20) {
          return 'For saturation metrics, SLI target below 20% may indicate resource underutilization';
        }
        break;
        
      default:
        // Generic validation for unknown metric types
        if (target < 1) {
          return 'SLI target should be at least 1% for meaningful monitoring';
        }
        if (target > 99.9) {
          return 'SLI target above 99.9% may be too aggressive for most metrics';
        }
        break;
    }

    return null; // No validation error
  };

  // Calculate default end date (1 year from today)
  const getDefaultEndDate = () => {
    const today = new Date();
    const oneYearFromToday = new Date(today);
    oneYearFromToday?.setFullYear(today?.getFullYear() + 1);
    return oneYearFromToday?.toISOString();
  };

  const [formData, setFormData] = useState({
    // Basic Information
    name: '',
    description: '',
    application: '',
    sloType: 'simple',
    qualifier: '',
    version: 'v1.0',
    criticalSlo: false,
    status: 'active',

    // Technical Configuration & Metric Query
    metricSource: '',
    metricQuery: '',
    metricType: 'availability',
    aggregation: 'avg',
    timeWindow: '5m',
    metricName: '',
    serviceLabel: '',
    enableQueryValidation: true,
    autoBuildQuery: false,
    targetPercentage: '',
    warningThreshold: '',
    evaluationWindow: '30d',
    sliUrl: '',

    // Simple SLO Single SLI Fields
    sliName: '',
    sliService: '',
    sliCritical: false,
    sliCallType: 'parallel',
    sliStatus: 'healthy',
    sliWeight: 1,
    sliErrorBudgetAllocated: 0,
    sliErrorBudgetConsumed: 0,

    // Alerting Configuration
    alertingEnabled: true,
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
    effectiveDate: new Date()?.toISOString(),
    endDate: getDefaultEndDate(),
    timezone: 'UTC',
    author: '',
    autoActivate: true,
    lifecycleNotifications: true,
    archiveOnExpiration: false
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/signin');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user?.email) {
      setFormData(prev => ({
        ...prev,
        author: user?.email
      }));
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    
    // CRITICAL FIX: Enhanced authentication check with session validation
    if (!user || !user?.id) {
      setError('Authentication error: Please log in again to create SLOs');
      navigate('/signin', { 
        state: { 
          message: 'Session expired. Please log in again.',
          redirectTo: '/create-slo'
        }
      });
      return;
    }

    // Add validation for composite SLOs
    if (!validateForm()) {
      // Scroll to first error for better UX
      const firstErrorField = Object.keys(errors)?.[0];
      const errorElement = document.querySelector(`[name="${firstErrorField}"]`);
      if (errorElement) {
        errorElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    
    setIsSubmitting(true);
    setError('');
    setSuccessMessage(''); // Clear any previous success messages

    try {
      // Show immediate feedback
      setSuccessMessage('Creating SLO...');

      // Create SLO data object
      const sloData = {
        name: formData?.name,
        description: formData?.description,
        application: formData?.application,
        sloType: formData?.sloType,
        targetPercentage: parseFloat(formData?.targetPercentage),
        evaluationWindow: formData?.evaluationWindow,
        metricSource: formData?.metricSource,
        metricQuery: formData?.metricQuery,
        
        // Scheduling fields
        effectiveDate: formData?.effectiveDate || null,
        endDate: formData?.endDate || null,
        timezone: formData?.timezone,
        autoActivate: formData?.autoActivate,
        archiveOnExpiration: formData?.archiveOnExpiration,
        
        // Alerting fields
        alertingEnabled: formData?.alertingEnabled,
        alertSeverity: formData?.alertSeverity,
        alertRecipients: formData?.alertRecipients,
        alertChannels: formData?.alertChannels,
        customAlertMessage: formData?.customAlertMessage,
        burnRateAlerting: formData?.burnRateAlerting,
        fastBurnThreshold: parseFloat(formData?.fastBurnThreshold) || 14.4,
        slowBurnThreshold: parseFloat(formData?.slowBurnThreshold) || 1.0,
        burnRateFastWindow: formData?.burnRateFastWindow,
        burnRateSlowWindow: formData?.burnRateSlowWindow,
        escalationTimeout: formData?.escalationTimeout,
        lifecycleNotifications: formData?.lifecycleNotifications,
        
        // Technical fields
        warningThreshold: formData?.warningThreshold ? parseFloat(formData?.warningThreshold) : null,
        criticalSlo: formData?.criticalSlo,
        qualifier: formData?.qualifier,
        
        // SLI URL field
        sliUrl: formData?.sliUrl,
        
        // Status and metadata
        status: 'draft', // Always start as draft
        author: user?.email || 'Unknown',
        
        // 🔧 CRITICAL FIX: Only create SLI for simple SLOs when ALL required fields are present
        slis: formData?.sloType === 'composite' ? slis : 
              // FIXED: Check ALL required SLI fields before creating the SLI object
              formData?.sloType === 'simple' && formData?.sliName && formData?.sliService && formData?.sliUrl?.trim() ? [{
                name: formData?.sliName,
                service: formData?.sliService,
                //sli_url: formData?.sliUrl, // ✅ FIXED: Use snake_case for database
                sliUrl: formData?.sliUrl, // ✅ FIXED: Use camelCase - service layer converts to snake_case
                isCritical: formData?.sliCritical || false, // ✅ FIXED: Use camelCase - service layer converts to snake_case
                callType: formData?.sliCallType || 'parallel', // ✅ FIXED: Use camelCase - service layer converts to snake_case
                //is_critical: formData?.sliCritical || false, // ✅ FIXED: Use snake_case for database
                //call_type: formData?.sliCallType || 'parallel', // ✅ FIXED: Use snake_case for database
                sequence: 1,
                status: formData?.sliStatus || 'healthy',
                weight: formData?.sliWeight || 1,
                //error_budget_allocated: formData?.sliErrorBudgetAllocated || 0, // ✅ FIXED: Use snake_case for database
                //error_budget_consumed: formData?.sliErrorBudgetConsumed || 0 // ✅ FIXED: Use snake_case for database
                errorBudgetAllocated: formData?.sliErrorBudgetAllocated || 0, // ✅ FIXED: Use camelCase - service layer converts to snake_case
                errorBudgetConsumed: formData?.sliErrorBudgetConsumed || 0 // ✅ FIXED: Use camelCase - service layer converts to snake_case
              }] : []
      };

      // CRITICAL FIX: Pass user ID from context to avoid authentication issues
      const createdSlo = await sloService?.create(sloData, user?.id);
      console.log('✅ SLO created successfully:', createdSlo);
      
      // Show success message with better feedback
      setSuccessMessage(`🎉 Success! SLO "${createdSlo?.name}" created successfully with ID: ${createdSlo?.id}`);
      setHasUnsavedChanges(false);
      
      // Wait for user to see the success message before redirecting
      setTimeout(() => {
        navigate('/slo-management', { 
          state: { 
            message: `SLO "${createdSlo?.name}" created successfully`,
            type: 'success',
            sloId: createdSlo?.id
          }
        });
      }, 2000);
      
    } catch (error) {
      console.error('❌ Error creating SLO:', error);
      
      // Enhanced error messaging for authentication issues
      if (error?.message?.includes('not authenticated') || 
          error?.message?.includes('session') ||
          error?.message?.includes('authentication')) {
        setError(`Authentication Error: ${error?.message}. Please try logging out and back in.`);
        
        // Optionally redirect to login after showing error
        setTimeout(() => {
          navigate('/signin', { 
            state: { 
              message: 'Session expired. Please log in again.',
              redirectTo: '/create-slo'
            }
          });
        }, 3000);
      } else {
        setError(`Failed to create SLO: ${error?.message || 'Unknown error occurred'}`);
      }
      setSuccessMessage(''); // Clear success message on error
    } finally {
      setIsSubmitting(false);
    }
  };

  const customBreadcrumbs = [
    { label: 'Dashboard', path: '/slo-dashboard', isActive: false },
    { label: 'SLO Management', path: '/slo-management', isActive: false },
    { label: 'Create SLO', path: '/create-slo', isActive: true }
  ];

  const handleFormChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    setHasUnsavedChanges(true);

    // Clear error when field is updated
    if (errors?.[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleTemplateSelect = (template) => {
    setSelectedTemplate(template);
    if (template) {
      setFormData(prev => ({
        ...prev,
        ...template?.config,
        name: prev?.name || template?.name,
        description: prev?.description || template?.description
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Basic Information validation
    if (!formData?.name?.trim()) {
      newErrors.name = 'SLO name is required';
    }
    if (!formData?.application) {
      newErrors.application = 'Application selection is required';
    }
    if (!formData?.sloType) {
      newErrors.sloType = 'SLO type is required';
    }
    if (!formData?.metricType) {
      newErrors.metricType = 'Metric type is required';
    }

    // ✅ NEW: Mandatory Qualifier validation with metric-type-specific rules
    if (!formData?.qualifier?.trim()) {
      newErrors.qualifier = 'Qualifier is required';
    } else {
      const qualifierValue = formData?.qualifier?.trim();
      
      // Extract numeric value from qualifier (remove units if present)
      const numericMatch = qualifierValue?.match(/^(\d+(?:\.\d+)?)/);
      
      if (!numericMatch) {
        newErrors.qualifier = 'Qualifier must start with a numeric value';
      } else {
        const numericValue = parseFloat(numericMatch?.[1]);
        
        // Metric-type-specific qualifier validation
        switch (formData?.metricType) {
          case 'latency':
            // For latency, expect numeric value in milliseconds
            if (numericValue <= 0) {
              newErrors.qualifier = 'Latency qualifier must be a positive number (in milliseconds)';
            }
            // Validate format includes 'ms' or just number
            if (!qualifierValue?.match(/^\d+(?:\.\d+)?(?:\s*ms)?$/i)) {
              newErrors.qualifier = 'Latency qualifier format: number or number ms (e.g., 500 or 500ms)';
            }
            break;
            
          case 'error_rate':
            // For error rate, expect percentage value
            if (numericValue < 0 || numericValue > 100) {
              newErrors.qualifier = 'Error rate qualifier must be between 0 and 100 (percentage)';
            }
            // Validate format includes '%' or just number
            if (!qualifierValue?.match(/^\d+(?:\.\d+)?(?:\s*%)?$/)) {
              newErrors.qualifier = 'Error rate qualifier format: number or number% (e.g., 5 or 5%)';
            }
            break;
            
          case 'availability':
            // For availability, expect percentage value
            if (numericValue < 0 || numericValue > 100) {
              newErrors.qualifier = 'Availability qualifier must be between 0 and 100 (percentage)';
            }
            if (!qualifierValue?.match(/^\d+(?:\.\d+)?(?:\s*%)?$/)) {
              newErrors.qualifier = 'Availability qualifier format: number or number% (e.g., 99.9 or 99.9%)';
            }
            break;
            
          case 'throughput':
            // For throughput, expect requests per time unit
            if (numericValue <= 0) {
              newErrors.qualifier = 'Throughput qualifier must be a positive number (requests per time unit)';
            }
            // Accept formats like "1000", "1000 req/s", "1000 rps"
            if (!qualifierValue?.match(/^\d+(?:\.\d+)?(?:\s*(?:req\/s|rps|requests?))?$/i)) {
              newErrors.qualifier = 'Throughput qualifier format: number or number req/s (e.g., 1000 or 1000 req/s)';
            }
            break;
            
          case 'saturation':
            // For saturation, expect percentage value
            if (numericValue < 0 || numericValue > 100) {
              newErrors.qualifier = 'Saturation qualifier must be between 0 and 100 (percentage)';
            }
            if (!qualifierValue?.match(/^\d+(?:\.\d+)?(?:\s*%)?$/)) {
              newErrors.qualifier = 'Saturation qualifier format: number or number% (e.g., 80 or 80%)';
            }
            break;
            
          default:
            // Generic validation for unknown metric types
            if (numericValue <= 0) {
              newErrors.qualifier = 'Qualifier must be a positive number';
            }
            break;
        }
      }
    }

    // Technical Configuration validation
    if (!formData?.metricSource) {
      newErrors.metricSource = 'Metric source is required';
    }
    if (!formData?.metricQuery?.trim()) {
      newErrors.metricQuery = 'Metric query is required';
    }
    if (!formData?.targetPercentage) {
      newErrors.targetPercentage = 'Target percentage is required';
    } else {
      const target = parseFloat(formData?.targetPercentage);
      if (target <= 0 || target > 100) {
        newErrors.targetPercentage = 'Target percentage must be between 0 and 100';
      }
    }

    // Warning Percentage validation - now mandatory with improved messaging
    if (!formData?.warningThreshold) {
      newErrors.warningThreshold = 'Warning percentage is required';
    } else {
      const warning = parseFloat(formData?.warningThreshold);
      if (warning <= 0 || warning > 100) {
        newErrors.warningThreshold = 'Warning percentage must be between 0 and 100';
      }
    }

    if (!formData?.evaluationWindow) {
      newErrors.evaluationWindow = 'Evaluation window is required';
    }

    // Simple SLO Single SLI validation with ENHANCED metric-type-based validation
    if (formData?.sloType === 'simple') {
      if (!formData?.sliName?.trim()) {
        newErrors.sliName = 'SLI name is required for Simple SLOs';
      }
      if (!formData?.sliService?.trim()) {
        newErrors.sliService = 'SLI service is required for Simple SLOs';
      }
      if (!formData?.sliUrl?.trim()) {
        newErrors.sliUrl = 'SLI URL is required for Simple SLOs';
      } else {
        const sliUrlPattern = /^(GET|POST|PUT|DELETE|PATCH)\s+\/.+$/i;
        if (!sliUrlPattern?.test(formData?.sliUrl?.trim())) {
          newErrors.sliUrl = 'SLI URL format: METHOD /path (e.g., GET /api/health)';
        }
      }
      
      // REMOVED: SLI Target validation - no longer needed as we use SLO target
    }

    // Composite SLO validation with ENHANCED metric-type-based validation for each SLI
    if (formData?.sloType === 'composite') {
      if (!slis || slis?.length === 0) {
        newErrors.slis = 'Composite SLOs require at least one SLI to be defined';
      } else {
        // Validate each SLI with metric-type-specific rules
        const sliErrors = [];
        slis?.forEach((sli, index) => {
          if (!sli?.name?.trim()) {
            sliErrors?.push(`SLI #${index + 1}: Name is required`);
          }
          if (!sli?.service?.trim()) {
            sliErrors?.push(`SLI #${index + 1}: Service is required`);
          }
          if (!sli?.sliUrl?.trim()) {
            sliErrors?.push(`SLI #${index + 1}: SLI URL is required`);
          }
          
          // NEW: Metric-type-based threshold validation for composite SLI
          if (sli?.threshold !== undefined && sli?.threshold !== null && sli?.threshold !== '') {
            const thresholdError = validateSliTargetByMetricType(sli?.threshold, formData?.metricType);
            if (thresholdError) {
              sliErrors?.push(`SLI #${index + 1}: ${thresholdError}`);
            }
          }
        });
        
        if (sliErrors?.length > 0) {
          newErrors.slis = sliErrors?.join('; ');
        }
      }
    }

    // Alerting validation
    if (formData?.alertingEnabled && (!formData?.alertChannels || formData?.alertChannels?.length === 0)) {
      newErrors.alertChannels = 'At least one alert channel is required when alerting is enabled';
    }

    // Scheduling validation
    if (!formData?.effectiveDate) {
      newErrors.effectiveDate = 'Effective date is required';
    }
    if (!formData?.author?.trim()) {
      newErrors.author = 'Author is required';
    }
    if (!formData?.timezone) {
      newErrors.timezone = 'Timezone is required';
    }

    // ✅ FIXED: Cross-field validation - WARNING must be GREATER than TARGET (correct business logic)
    if (formData?.warningThreshold && formData?.targetPercentage) {
      const warning = parseFloat(formData?.warningThreshold);
      const target = parseFloat(formData?.targetPercentage);
      if (warning <= target) {
        newErrors.warningThreshold = `Warning percentage (${warning}%) must be greater than target percentage (${target}%). For SLO availability monitoring, warning alerts should trigger before target violations to allow proactive intervention.`;
      }
    }

    if (formData?.endDate && formData?.effectiveDate) {
      if (new Date(formData.endDate) <= new Date(formData.effectiveDate)) {
        newErrors.endDate = 'End date must be after effective date';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors)?.length === 0;
  };

  const handleSliChange = (updatedSlis) => {
    setSlis(updatedSlis);
  };

  const handleSaveDraft = async () => {
    if (!user) return;
    
    setIsSubmitting(true);
    
    try {
      const draftData = {
        ...formData,
        status: 'draft'
      };
      
      await sloService?.saveDraft(draftData);
      
      // Show success message and redirect
      navigate('/slo-management', { 
        state: { 
          message: 'SLO draft saved successfully',
          type: 'success'
        }
      });
    } catch (error) {
      console.error('Error saving draft:', error);
      setErrors({ submit: error?.message || 'Failed to save draft. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate('/slo-management');
  };

  const handleImportSLOs = (importedData) => {
    console.log('Importing SLOs:', importedData);
    
    // Process imported data and redirect to management page with success message
    navigate('/slo-management', { 
      state: { 
        message: `Successfully imported ${importedData?.length} SLO(s)`,
        type: 'success',
        importedData: importedData
      }
    });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="mt-2 text-muted-foreground">Loading...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
            <div className="mb-4 lg:mb-0">
              {/* APPLICATION NAME DISPLAY - ALWAYS PROMINENT */}
              <div className="mb-6">
                <div className="flex items-center space-x-3 px-6 py-4 bg-gradient-to-r from-primary/15 to-primary/10 border-2 border-primary/30 rounded-xl shadow-sm">
                  <Icon name="Building" size={24} className="text-primary" />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-primary uppercase tracking-wide mb-1">Application Context</p>
                    <div className="text-xl font-bold text-foreground">
                      {formData?.application ? (
                        <span className="text-primary">{formData?.application}</span>
                      ) : (
                        <span className="text-muted-foreground italic">Select Application First</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formData?.application 
                        ? 'SLO will be created under this application' :'Choose the application to define SLO scope and monitoring context'
                      }
                    </p>
                  </div>
                  {!formData?.application && (
                    <div className="flex items-center space-x-1 px-3 py-1 bg-warning/20 border border-warning/40 rounded-full">
                      <Icon name="AlertTriangle" size={14} className="text-warning" />
                      <span className="text-xs font-medium text-warning">Required</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-3xl font-bold text-foreground">Create New SLO</h1>
                {hasUnsavedChanges && (
                  <div className="flex items-center space-x-2 px-3 py-1 bg-warning/10 border border-warning/20 rounded-full">
                    <Icon name="AlertCircle" size={14} className="text-warning" />
                    <span className="text-xs font-medium text-warning">Unsaved changes</span>
                  </div>
                )}
              </div>
              <p className="text-muted-foreground mt-2">
                Follow the structured 4-step process to define comprehensive SLO monitoring.
                {formData?.sloType === 'composite' && (
                  <span className="block mt-1 font-medium text-primary">
                    Composite SLO: Configure multiple SLIs with detailed metric definitions and query building.
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                iconName="ArrowLeft"
                iconPosition="left"
                onClick={handleCancel}
              >
                Back to Management
              </Button>
              <Button
                variant="outline"
                iconName="Upload"
                iconPosition="left"
                onClick={() => setIsImportModalOpen(true)}
                className="hidden sm:flex"
              >
                Import SLOs
              </Button>
            </div>
          </div>

          {/* Success Message - Enhanced */}
          {successMessage && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg animate-pulse">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-green-800">
                    {successMessage}
                  </p>
                  {successMessage?.includes('🎉') && (
                    <p className="text-sm text-green-600 mt-1">
                      You will be redirected to SLO Management in a moment...
                    </p>
                  )}
                  {!successMessage?.includes('Creating') && !successMessage?.includes('🎉') && (
                    <p className="text-sm text-green-600 mt-1">
                      Each edit will automatically increment the version. No manual version management required.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Error Message - Enhanced */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start space-x-2">
                <Icon name="AlertCircle" size={16} className="text-red-500 mt-0.5" />
                <div className="flex-1">
                  <span className="text-sm text-red-800 font-medium">{error}</span>
                  <div className="mt-2">
                    <button 
                      onClick={() => setError('')}
                      className="text-xs text-red-600 hover:text-red-800 underline"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Form Validation Summary - New */}
          {Object.keys(errors)?.length > 0 && (
            <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <div className="flex items-start space-x-2">
                <Icon name="AlertTriangle" size={16} className="text-orange-500 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-orange-800 mb-2">
                    Please fix the following {Object.keys(errors)?.length} error(s) before creating the SLO:
                  </p>
                  <ul className="text-xs text-orange-700 space-y-1 list-disc list-inside">
                    {Object.entries(errors)?.map(([field, errorMsg]) => (
                      <li key={field}>
                        <strong>{field?.replace(/([A-Z])/g, ' $1')?.replace(/^./, str => str?.toUpperCase())}:</strong> {errorMsg}
                      </li>
                    ))}
                  </ul>
                  <button 
                    onClick={() => {
                      const firstErrorField = Object.keys(errors)?.[0];
                      const errorElement = document.querySelector(`[name="${firstErrorField}"]`);
                      if (errorElement) {
                        errorElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }}
                    className="mt-2 text-xs text-orange-600 hover:text-orange-800 underline"
                  >
                    Go to first error
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Composite SLO Error */}
          {errors?.slis && (
            <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <div className="flex items-start space-x-2">
                <Icon name="AlertTriangle" size={16} className="text-orange-500 mt-0.5" />
                <div>
                  <span className="text-sm text-orange-800 font-medium">SLI Configuration Issues:</span>
                  <p className="text-sm text-orange-700 mt-1">{errors?.slis}</p>
                </div>
              </div>
            </div>
          )}

          {/* Enhanced Process Guide */}
          <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <Icon name="Info" size={16} className="text-primary mt-0.5" />
              <div>
                <div className="text-sm font-medium text-primary mb-1">SLO Creation Process</div>
                <div className="text-sm text-muted-foreground">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
                    <div><strong>1. Service Level Objective:</strong> Basic SLO setup</div>
                    <div><strong>2. Service Level Indication:</strong> Define SLIs {formData?.sloType === 'composite' && '(Multiple)'}</div>
                    <div><strong>3. Alerting Configuration:</strong> Set up notifications</div>
                    <div><strong>4. Scheduling & Lifecycle:</strong> Timeline and automation</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Import Template Hint */}
          <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <Icon name="Info" size={16} className="text-primary mt-0.5" />
              <div>
                <div className="text-sm font-medium text-primary mb-1">Bulk Import Available</div>
                <div className="text-sm text-muted-foreground">
                  Need to import multiple SLOs? Use our{' '}
                  <button 
                    onClick={() => setIsImportModalOpen(true)}
                    className="text-primary hover:underline font-medium"
                  >
                    import templates
                  </button>{' '}
                  to upload CSV or JSON files with your SLO configurations.
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Main Form Content */}
            <div className="xl:col-span-2 space-y-8">
              <TemplateSelector 
                onTemplateSelect={handleTemplateSelect}
                selectedTemplate={selectedTemplate}
              />

              {/* 1. Service Level Objective */}
              <BasicInformationSection
                formData={formData}
                onChange={handleFormChange}
                errors={errors}
              />

              {/* 2a. Service Level Indication - Simple SLO (Single SLI) */}
              <SimpleSLISection
                sloType={formData?.sloType}
                formData={formData}
                onChange={handleFormChange}
                errors={errors}
              />

              {/* 2b. Service Level Indication - Composite SLO (Multiple SLIs) */}
              <SLIManagementSection
                sloType={formData?.sloType}
                slis={slis}
                onSliChange={handleSliChange}
              />

              {/* 3. Metric Query Configuration */}
              <MetricQueryBuilderSection
                formData={formData}
                onChange={handleFormChange}
                errors={errors}
                slis={formData?.sloType === 'composite' ? slis : 
                      formData?.sloType === 'simple' && formData?.sliName ? [{
                        name: formData?.sliName,
                        service: formData?.sliService,
                        sliUrl: formData?.sliUrl,
                        status: formData?.sliStatus || 'healthy',
                        isCritical: formData?.sliCritical || false,
                        threshold: parseFloat(formData?.targetPercentage || 95), // Use SLO target
                        weight: formData?.sliWeight || 1,
                        callType: formData?.sliCallType || 'parallel',
                        sequence: 1
                        // ❌ REMOVED: Non-existent fields that were causing schema errors
                      }] : []}
              />

              {/* 4. Alerting Configuration */}
              <AlertingConfigurationSection
                formData={formData}
                onChange={handleFormChange}
                errors={errors}
              />

              {/* 5. Scheduling & Lifecycle */}
              <SchedulingSection
                formData={formData}
                onChange={handleFormChange}
                errors={errors}
              />

              {/* Action Buttons - Enhanced with clearer states */}
              <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-border">
                <Button
                  variant="default"
                  size="lg"
                  onClick={handleSubmit}
                  loading={isSubmitting}
                  disabled={isSubmitting || !formData?.name || !formData?.application}
                  iconName={isSubmitting ? "Loader" : "Check"}
                  iconPosition="left"
                  className="flex-1 sm:flex-none"
                >
                  {isSubmitting ? 'Creating SLO...' : 'Create SLO'}
                </Button>
                
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleSaveDraft}
                  loading={isSubmitting}
                  disabled={isSubmitting || !formData?.name}
                  iconName={isSubmitting ? "Loader" : "Save"}
                  iconPosition="left"
                  className="flex-1 sm:flex-none"
                >
                  {isSubmitting ? 'Saving Draft...' : 'Save as Draft'}
                </Button>
                
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={handleCancel}
                  disabled={isSubmitting}
                  className="flex-1 sm:flex-none"
                >
                  Cancel
                </Button>
                
                {/* Form Status Indicator */}
                <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                  <div className="flex items-center space-x-1">
                    <div className={`w-2 h-2 rounded-full ${formData?.name && formData?.application ? 'bg-green-500' : 'bg-orange-400'}`}></div>
                    <span>Form {formData?.name && formData?.application ? 'Ready' : 'Incomplete'}</span>
                  </div>
                  {Object.keys(errors)?.length > 0 && (
                    <div className="flex items-center space-x-1">
                      <Icon name="AlertCircle" size={12} className="text-red-500" />
                      <span className="text-red-600">{Object.keys(errors)?.length} error(s)</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Preview Panel */}
            <div className="xl:col-span-1">
              <SLOPreviewPanel 
                formData={formData} 
                slis={formData?.sloType === 'composite' ? slis : 
                      formData?.sloType === 'simple' && formData?.sliName ? [{
                        name: formData?.sliName,
                        service: formData?.sliService,
                        sliUrl: formData?.sliUrl,
                        status: formData?.sliStatus || 'healthy',
                        isCritical: formData?.sliCritical || false,
                        threshold: formData?.targetPercentage // CHANGED: Use SLO target directly
                      }] : []} 
              />
            </div>
          </div>

          {/* Mobile Import Button */}
          <div className="fixed bottom-6 left-6 sm:hidden">
            <Button
              variant="default"
              size="lg"
              onClick={() => setIsImportModalOpen(true)}
              iconName="Upload"
              className="rounded-full shadow-elevation-3"
            />
          </div>
        </div>
      </main>
      {/* Import Modal */}
      <ImportTemplateModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSLOs}
      />
    </div>
  );
};

export default CreateSLO;
