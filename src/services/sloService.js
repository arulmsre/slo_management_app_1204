import { supabase } from '../lib/supabase';

// Helper function to convert camelCase to snake_case
const toSnakeCase = (obj) => {
  const converted = {};
  
  // Define fields that should be treated as timestamp fields
  const timestampFields = ['effective_date', 'end_date', 'created_at', 'updated_at'];
  
  // Define specific field mappings that don't follow standard camelCase conversion
  const fieldMappings = {
    'warningThreshold': 'warning_percentage'  // Fix: Map warningThreshold to warning_percentage
  };
  
  for (const [key, value] of Object.entries(obj)) {
    // Use specific mapping if available, otherwise use standard conversion
    const snakeKey = fieldMappings?.[key] || key?.replace(/[A-Z]/g, letter => `_${letter?.toLowerCase()}`);
    
    // Convert empty strings to null for timestamp fields
    if (timestampFields?.includes(snakeKey) && value === '') {
      converted[snakeKey] = null;
    } else {
      // CRITICAL FIX: Ensure string values are not wrapped in extra quotes
      // This prevents enum values from being passed as '"active"' instead of 'active'
      let processedValue = value;
      
      // If value is a string that looks like a JSON string (starts and ends with quotes), 
      // extract the inner value
      if (typeof value === 'string' && value?.length >= 2 && value?.startsWith('"') && value?.endsWith('"')) {
        processedValue = value?.slice(1, -1); // Remove surrounding quotes
      }
      
      converted[snakeKey] = processedValue;
    }
  }
  return converted;
};

// Helper function to convert snake_case to camelCase
const toCamelCase = (obj) => {
  const converted = {};
  
  // Define specific field mappings for reverse conversion
  const fieldMappings = {
    'warning_percentage': 'warningThreshold'  // Fix: Map warning_percentage back to warningThreshold
  };
  
  for (const [key, value] of Object.entries(obj)) {
    // Use specific mapping if available, otherwise use standard conversion
    const camelKey = fieldMappings?.[key] || key?.replace(/_([a-z])/g, (match, letter) => letter?.toUpperCase());
    converted[camelKey] = value;
  }
  return converted;
};

export const sloService = {
  // Get all SLOs for current user
  async getAll() {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // FIXED: Use correct PostgREST join syntax - remove !slo_id
    const { data, error } = await supabase?.from('slos')?.select(`
        *,
        slis (*)
      `)?.eq('user_id', user?.id)?.order('created_at', { ascending: false });

    if (error) throw error;
    
    return data?.map(slo => ({
      ...toCamelCase(slo),
      slis: slo?.slis?.map(sli => toCamelCase(sli)) || []
    })) || [];
  },

  // Get SLO by ID
  async getById(id) {
    try {
      // FIXED: Validate UUID format before making the request
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!id || !uuidRegex?.test(id)) {
        throw new Error('Invalid SLO ID format');
      }

      // CRITICAL FIX: Get authenticated user to filter by user_id
      const { data: { user } } = await supabase?.auth?.getUser();
      if (!user) {
        throw new Error('Not authenticated. Please log in to view SLO details.');
      }

      console.log('🔍 Fetching SLO:', {
        id,
        userId: user?.id,
        timestamp: new Date()?.toISOString()
      });

      const { data: slo, error: sloError } = await supabase?.from('slos')?.select(`
          *,
          slis (*)
        `)
        ?.eq('id', id)
        ?.eq('user_id', user?.id) // CRITICAL FIX: Filter by user_id for security
        ?.single();

      if (sloError) {
        console.error('❌ Supabase error fetching SLO:', {
          error: sloError,
          code: sloError?.code,
          message: sloError?.message,
          details: sloError?.details
        });

        // Handle specific Supabase errors
        if (sloError?.code === 'PGRST116') {
          throw new Error('SLO not found or you do not have permission to access it');
        }
        throw new Error(`Database error: ${sloError?.message}`);
      }

      if (!slo) {
        console.warn('⚠️ No SLO found with ID:', id);
        throw new Error('SLO not found or you do not have permission to access it');
      }

      console.log('✅ SLO fetched successfully:', {
        id: slo?.id,
        name: slo?.name,
        application: slo?.application,
        sliCount: slo?.slis?.length || 0
      });

      // Enhanced conversion with ALL database fields mapped to camelCase
      const convertedSlo = {
        // Basic fields
        id: slo?.id,
        name: slo?.name,
        description: slo?.description,
        application: slo?.application,
        author: slo?.author,
        status: slo?.status,
        version: slo?.version,
        
        // SLO Configuration - snake_case to camelCase conversion
        sloType: slo?.slo_type,
        targetPercentage: slo?.target_percentage,
        warningThreshold: slo?.warning_percentage,
        evaluationWindow: slo?.evaluation_window,
        metricSource: slo?.metric_source,
        metricQuery: slo?.metric_query,
        sloCategory: slo?.slo_category,  // NEW: Map slo_category (replaces serviceName)
        
        // Current status and performance
        currentPercentage: slo?.current_percentage,
        errorBudget: slo?.error_budget,
        sloHealthStatus: slo?.slo_health_status,
        
        // Scheduling fields - convert snake_case to camelCase
        effectiveDate: slo?.effective_date,
        endDate: slo?.end_date,
        timezone: slo?.timezone,
        autoActivate: slo?.auto_activate,
        archiveOnExpiration: slo?.archive_on_expiration,
        
        // Alerting fields - convert snake_case to camelCase
        alertingEnabled: slo?.alerting_enabled,
        alertSeverity: slo?.alert_severity,
        alertRecipients: slo?.alert_recipients,
        alertChannels: slo?.alert_channels,
        customAlertMessage: slo?.custom_alert_message,
        escalationTimeout: slo?.escalation_timeout,
        lifecycleNotifications: slo?.lifecycle_notifications,
        
        // Burn Rate fields - convert snake_case to camelCase
        burnRateAlerting: slo?.burn_rate_alerting,
        fastBurnThreshold: slo?.fast_burn_threshold,
        slowBurnThreshold: slo?.slow_burn_threshold,
        burnRateFastWindow: slo?.burn_rate_fast_window,
        burnRateSlowWindow: slo?.burn_rate_slow_window,
        
        // API Integration fields - convert snake_case to camelCase
        apiBaseUrl: slo?.api_base_url,
        apiPort: slo?.api_port,
        apiKey: slo?.api_key,
        apiToken: slo?.api_token,
        apiUsername: slo?.api_username,
        apiPassword: slo?.api_password,
        apiTimeout: slo?.api_timeout,
        authMethod: slo?.auth_method,
        customHeaderName: slo?.custom_header_name,
        customHeaderValue: slo?.custom_header_value,
        customHeaders: slo?.custom_headers,
        userAgent: slo?.user_agent,
        rateLimit: slo?.rate_limit,
        retryAttempts: slo?.retry_attempts,
        
        // Technical fields - convert snake_case to camelCase
        criticalSlo: slo?.critical_slo,
        qualifier: slo?.qualifier,
        sliUrl: slo?.sli_url,
        
        // Metadata
        userId: slo?.user_id,
        createdAt: slo?.created_at,
        updatedAt: slo?.updated_at,
        
        // ENHANCED: Always include SLIs array, even if empty
        slis: slo?.slis ? slo?.slis?.map(sli => ({
          id: sli?.id,
          name: sli?.name,
          service: sli?.service,
          sliUrl: sli?.sli_url,
          isCritical: sli?.is_critical,
          callType: sli?.call_type,
          sequence: sli?.sequence,
          status: sli?.status,
          weight: sli?.weight,
          errorBudgetAllocated: sli?.error_budget_allocated,
          errorBudgetConsumed: sli?.error_budget_consumed,
          sloId: sli?.slo_id,
          createdAt: sli?.created_at,
          updatedAt: sli?.updated_at
        })) : []
      };

      // NEW: Calculate average actual percentage for this specific SLO (for details page)
      try {
        const { data: avgPercentage, error: avgError } = await supabase?.rpc(
          'calculate_average_actual_percentage',
          { 
            slo_uuid: slo?.id,
            window_period: slo?.evaluation_window || '30d'
          }
        );

        if (avgError) {
          console.warn('⚠️ Failed to calculate average actual percentage (non-critical):', {
            error: avgError,
            code: avgError?.code,
            message: avgError?.message
          });
          
          // CRITICAL FIX: Don't throw error, just use fallback value
          // This prevents the "PGRST116" error from breaking the SLO details page
          convertedSlo.actualPercentage = parseFloat(slo?.current_percentage || 0)?.toFixed(2);
        } else if (avgPercentage !== null && avgPercentage !== undefined) {
          // Use calculated average as actual percentage
          convertedSlo.actualPercentage = parseFloat(avgPercentage)?.toFixed(2);
          console.log('✅ Calculated average actual percentage:', convertedSlo?.actualPercentage);
        } else {
          // Fallback to current_percentage if RPC returns null
          convertedSlo.actualPercentage = parseFloat(slo?.current_percentage || 0)?.toFixed(2);
          console.log('ℹ️ Using current_percentage as fallback:', convertedSlo?.actualPercentage);
        }
      } catch (avgCalcError) {
        // CRITICAL FIX: Catch any unexpected errors from average calculation
        console.warn('⚠️ Error calculating average actual percentage (using fallback):', avgCalcError);
        convertedSlo.actualPercentage = parseFloat(slo?.current_percentage || 0)?.toFixed(2);
      }

      return convertedSlo;
    } catch (error) {
      console.error('❌ Error in getById:', {
        error: error,
        message: error?.message,
        stack: error?.stack
      });
      
      // Re-throw with more context
      throw new Error(`Failed to fetch SLO: ${error?.message || 'Unknown error'}`);
    }
  },

  // Create new SLO - FIXED: Accept user parameter instead of fetching auth state
  async create(sloData, userId = null) {
    try {
      // CRITICAL FIX: Allow passing userId from context, fallback to getUser()
      let authenticatedUserId = userId;
      
      if (!authenticatedUserId) {
        const { data: { user } } = await supabase?.auth?.getUser();
        if (!user) {
          // Enhanced error with session details
          const { data: { session } } = await supabase?.auth?.getSession();
          throw new Error(
            session 
              ? 'User authentication failed. Please try logging out and logging back in.' :'No active session found. Please log in again.'
          );
        }
        authenticatedUserId = user?.id;
      }

      console.log('✅ Creating SLO with authenticated user ID:', authenticatedUserId);
      
      // CRITICAL FIX: Validate Supabase client is available
      if (!supabase) {
        throw new Error('Supabase client is not initialized. Please check your environment configuration.');
      }

      // ENHANCED: Validate and truncate overly long fields to prevent database errors
      const validateFieldLength = (value, maxLength, fieldName) => {
        if (!value) return value;
        const stringValue = String(value);
        if (stringValue?.length > maxLength) {
          console.warn(`⚠️ Truncating ${fieldName} from ${stringValue?.length} to ${maxLength} characters`);
          return stringValue?.substring(0, maxLength);
        }
        return stringValue;
      };

      // Process SLI data for composite SLOs - Convert camelCase to snake_case
      const processedSlis = sloData?.slis ? sloData?.slis?.map(sli => {
        // REMOVED: threshold validation - this field doesn't exist in database
        
        // Remove frontend-only fields and convert camelCase to snake_case
        const processedSli = {
          name: validateFieldLength(sli?.name, 100, 'SLI name'),
          service: validateFieldLength(sli?.service, 100, 'SLI service'),
          sli_url: validateFieldLength(sli?.sliUrl, 500, 'SLI URL'), // Convert camelCase to snake_case
          is_critical: sli?.isCritical, // Convert camelCase to snake_case
          call_type: sli?.callType, // Convert camelCase to snake_case
          sequence: sli?.sequence,
          status: sli?.status,
          // REMOVED: threshold field - this column doesn't exist in slis table
          weight: sli?.weight ? parseInt(sli?.weight) : 1,
          error_budget_allocated: sli?.errorBudgetAllocated || 0, // Convert camelCase to snake_case
          error_budget_consumed: sli?.errorBudgetConsumed || 0 // Convert camelCase to snake_case
        };

        // Remove frontend tracking fields that shouldn't be sent to database
        delete processedSli?.frontendId;
        delete processedSli?.id; // Remove temporary IDs

        console.log(`✅ Processed SLI "${processedSli?.name}"`);
        
        return processedSli;
      }) : [];

      // Create SLO data with field validation
      const sloPayload = {
        name: validateFieldLength(sloData?.name, 200, 'SLO name'),
        description: validateFieldLength(sloData?.description, 1000, 'SLO description'),
        application: validateFieldLength(sloData?.application, 100, 'application'),
        slo_type: this.ensureValidSloType(sloData?.sloType), // CRITICAL FIX: Ensure slo_type is never null
        target_percentage: sloData?.targetPercentage, // Convert camelCase to snake_case
        warning_percentage: sloData?.warningThreshold, // Map warningThreshold to warning_percentage
        evaluation_window: validateFieldLength(sloData?.evaluationWindow, 50, 'evaluation window'), // Convert camelCase to snake_case
        metric_source: sloData?.metricSource, // Convert camelCase to snake_case
        metric_query: validateFieldLength(sloData?.metricQuery, 2000, 'metric query'), // Convert camelCase to snake_case
        slo_category: sloData?.sloCategory || 'Latency', // NEW: Map sloCategory with default (replaces service_name)
        
        // Scheduling fields - convert camelCase to snake_case
        effective_date: sloData?.effectiveDate,
        end_date: sloData?.endDate,
        timezone: validateFieldLength(sloData?.timezone, 50, 'timezone'),
        auto_activate: sloData?.autoActivate, // Convert camelCase to snake_case
        archive_on_expiration: sloData?.archiveOnExpiration, // Convert camelCase to snake_case,
        
        // Alerting fields - convert camelCase to snake_case
        alerting_enabled: sloData?.alertingEnabled, // Convert camelCase to snake_case
        alert_severity: sloData?.alertSeverity, // Convert camelCase to snake_case
        alert_recipients: validateFieldLength(sloData?.alertRecipients, 500, 'alert recipients'), // Convert camelCase to snake_case
        alert_channels: sloData?.alertChannels, // Convert camelCase to snake_case
        custom_alert_message: validateFieldLength(sloData?.customAlertMessage, 1000, 'custom alert message'), // Convert camelCase to snake_case
        burn_rate_alerting: sloData?.burnRateAlerting, // Convert camelCase to snake_case
        fast_burn_threshold: sloData?.fastBurnThreshold, // Convert camelCase to snake_case
        slow_burn_threshold: sloData?.slowBurnThreshold, // Convert camelCase to snake_case
        burn_rate_fast_window: validateFieldLength(sloData?.burnRateFastWindow, 20, 'burn rate fast window'), // Convert camelCase to snake_case
        burn_rate_slow_window: validateFieldLength(sloData?.burnRateSlowWindow, 20, 'burn rate slow window'), // Convert camelCase to snake_case
        escalation_timeout: validateFieldLength(sloData?.escalationTimeout, 20, 'escalation timeout'), // Convert camelCase to snake_case
        lifecycle_notifications: sloData?.lifecycleNotifications, // Convert camelCase to snake_case,
        
        // Technical fields - convert camelCase to snake_case
        critical_slo: sloData?.criticalSlo, // Convert camelCase to snake_case
        qualifier: validateFieldLength(sloData?.qualifier, 100, 'qualifier'),
        
        // API Integration fields - convert camelCase to snake_case
        sli_url: validateFieldLength(sloData?.sliUrl, 500, 'SLI URL'), // Convert camelCase to snake_case,
        
        // Status and metadata
        status: sloData?.status || 'draft',
        author: validateFieldLength(sloData?.author, 100, 'author'),
        user_id: authenticatedUserId // FIXED: Use authenticated user ID
      };

      console.log('📋 Processed SLO payload (with field validation):', {
        ...sloPayload,
        user_id: '***REDACTED***' // Don't log sensitive user ID
      });

      // CRITICAL FIX: Enhanced error handling for network failures
      console.log('🚀 Attempting to insert SLO into Supabase...');
      let insertResult;
      
      try {
        insertResult = await supabase?.from('slos')?.insert([sloPayload])?.select()?.single();
      } catch (networkError) {
        console.error('❌ Network error during Supabase insert:', networkError);
        
        // Enhanced error messages for different network failure scenarios
        if (networkError?.message?.includes('fetch')) {
          throw new Error(
            'Network connection failed. Please check:\n' + '1. Your internet connection\n'+ '2. Supabase project is running\n'+ '3. Firewall/CORS settings allow requests to ' + import.meta.env.VITE_SUPABASE_URL
          );
        }
        
        throw new Error(`Network request failed: ${networkError.message}`);
      }
      
      const { data: createdSlo, error: sloError } = insertResult;

      if (sloError) {
        console.error('❌ Supabase returned error:', sloError);
        console.error('Error details:', {
          message: sloError?.message,
          code: sloError?.code,
          details: sloError?.details,
          hint: sloError?.hint
        });
        
        // Enhanced error messages for common issues
        if (sloError?.code === '22001') {
          throw new Error(`Data too long for database field. Please shorten your input values. Details: ${sloError.message}`);
        } else if (sloError?.message?.includes('character varying')) {
          throw new Error(`One of your input fields is too long. Please use shorter text for names, descriptions, and other fields. Details: ${sloError.message}`);
        } else if (sloError?.code === '23505') {
          throw new Error('A similar SLO already exists. Please use a different name or application.');
        }
        
        throw new Error(`Failed to create SLO: ${sloError.message}`);
      }

      if (!createdSlo) {
        throw new Error('SLO creation returned no data. Please try again.');
      }

      console.log('✅ SLO created successfully:', createdSlo?.id);

      // Insert SLIs for both composite AND simple SLOs
      if (processedSlis?.length > 0) {
        const slisWithSloId = processedSlis?.map(sli => ({
          ...sli,
          slo_id: createdSlo?.id // Convert camelCase to snake_case
        }));

        console.log(`📋 Inserting ${slisWithSloId?.length} SLI(s)...`);

        const { data: createdSlis, error: sliError } = await supabase?.from('slis')?.insert(slisWithSloId)?.select();

        if (sliError) {
          console.error('❌ Error creating SLIs:', sliError);
          // Try to cleanup the created SLO
          console.log('🧹 Attempting to cleanup created SLO...');
          await supabase?.from('slos')?.delete()?.eq('id', createdSlo?.id);
          throw new Error(`Failed to create SLIs: ${sliError.message}`);
        }

        console.log(`✅ Created ${createdSlis?.length} SLI(s) successfully`);
      }

      // 🚨 NEW: Create initial alerts if alerting is enabled
      if (sloData?.alertingEnabled && (createdSlo?.status === 'active' || sloData?.autoActivate)) {
        try {
          console.log('🔔 Creating initial alerts for SLO:', createdSlo?.id);
          
          const { data: alertResults, error: alertError } = await supabase?.rpc(
            'create_initial_slo_alerts', 
            { slo_uuid: createdSlo?.id }
          );

          if (alertError) {
            console.warn('⚠️ Failed to create initial alerts (non-critical):', alertError);
          } else {
            console.log('✅ Alert creation results:', alertResults);
          }
        } catch (alertErr) {
          console.warn('⚠️ Alert creation failed (non-blocking):', alertErr);
          // Don't fail SLO creation if alert creation fails
        }
      }

      return createdSlo;
    } catch (error) {
      console.error('❌ SLO creation failed with error:', error);
      console.error('Error stack:', error?.stack);
      throw error;
    }
  },

  // NEW: Helper function to ensure slo_type is never null
  ensureValidSloType(sloType) {
    // Handle all possible falsy values
    if (
      !sloType || 
      sloType === '' || 
      sloType === null || 
      sloType === undefined ||
      typeof sloType !== 'string' ||
      sloType?.trim() === ''
    ) {
      console.log('⚠️ sloType was falsy in sloService.create, defaulting to "simple":', sloType);
      return 'simple';
    }

    // Normalize and validate enum value
    const normalizedType = sloType?.toString()?.toLowerCase()?.trim();
    if (!['simple', 'composite']?.includes(normalizedType)) {
      console.log('⚠️ sloType was invalid enum value in sloService.create, defaulting to "simple":', sloType);
      return 'simple';
    }

    return normalizedType;
  },

  // Update SLO - Enhanced with auto-versioning and percentage validation
  async update(id, updates) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const dbData = toSnakeCase(updates);
    delete dbData?.user_id; // Don't allow changing user_id
    
    // CRITICAL: Don't set version manually
    // The database trigger will auto-increment it
    delete dbData?.version;

    // Apply same percentage validation as in create method
    const validatePercentage = (value, fieldName) => {
      if (value === null || value === undefined || value === '') {
        return null;
      }
      
      const numValue = parseFloat(value);
      if (isNaN(numValue)) {
        throw new Error(`Invalid ${fieldName}: must be a valid number`);
      }
      
      // Clamp to valid percentage range (0-100)
      const clampedValue = Math.max(0, Math.min(numValue, 100));
      
      // Round to 3 decimal places to fit numeric(6,3) constraint
      return Math.round(clampedValue * 1000) / 1000;
    };

    // Validate percentage fields if they're being updated
    if (dbData?.target_percentage !== undefined) {
      dbData.target_percentage = validatePercentage(dbData?.target_percentage, 'target_percentage');
    }

    if (dbData?.warning_percentage !== undefined) {
      dbData.warning_percentage = validatePercentage(dbData?.warning_percentage, 'warning_percentage');
    }

    if (dbData?.fast_burn_threshold !== undefined) {
      dbData.fast_burn_threshold = validatePercentage(dbData?.fast_burn_threshold, 'fast_burn_threshold');
    }

    if (dbData?.slow_burn_threshold !== undefined) {
      dbData.slow_burn_threshold = validatePercentage(dbData?.slow_burn_threshold, 'slow_burn_threshold');
    }

    try {
      const { data, error } = await supabase?.from('slos')?.update(dbData)?.eq('id', id)?.eq('user_id', user?.id)?.select()?.single();

      if (error) {
        // Enhanced error handling for constraint violations during updates
        if (error?.code === '22003') {
          throw new Error('Percentage values must be between 0 and 100. Please check your target and warning percentages.');
        } else if (error?.code === '23514') {
          // Check constraint violation
          if (error?.message?.includes('check_warning_greater_than_target')) {
            throw new Error('Warning percentage must be greater than or equal to target percentage.');
          }
        }
        throw error;
      }
      
      return toCamelCase(data);
    } catch (error) {
      // Provide user-friendly error messages
      if (error?.message?.includes('numeric field overflow')) {
        throw new Error('Invalid percentage value: must be between 0 and 100%');
      }
      throw error;
    }
  },

  // Delete SLO - Enhanced with cascade delete for related SLIs
  async delete(id) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // First, delete related SLIs (cascade delete)
    const { error: sliError } = await supabase?.from('slis')?.delete()?.eq('slo_id', id);
    if (sliError) {
      console.warn('Warning: Failed to delete related SLIs:', sliError);
      // Continue with SLO deletion even if SLI deletion fails
      // The database foreign key constraints should handle this
    }

    // Then delete the SLO
    const { error } = await supabase?.from('slos')?.delete()?.eq('id', id)?.eq('user_id', user?.id);

    if (error) {
      // Provide more specific error messages
      if (error?.code === 'PGRST116') {
        throw new Error('SLO not found or you do not have permission to delete it');
      }
      throw new Error(error.message || 'Failed to delete SLO');
    }

    return true;
  },

  // Save as draft
  async saveDraft(sloData) {
    return this.create({
      ...sloData,
      status: 'draft'
    });
  },

  // Get SLO statistics
  async getStats() {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase?.from('slos')?.select('status, slo_type, critical_slo')?.eq('user_id', user?.id);

    if (error) throw error;

    const stats = {
      total: data?.length,
      active: data?.filter(slo => slo?.status === 'active')?.length,
      draft: data?.filter(slo => slo?.status === 'draft')?.length,
      archived: data?.filter(slo => slo?.status === 'archived')?.length,
      inactive: data?.filter(slo => slo?.status === 'inactive')?.length,
      critical: data?.filter(slo => slo?.critical_slo)?.length,
      simple: data?.filter(slo => slo?.slo_type === 'simple')?.length,
      composite: data?.filter(slo => slo?.slo_type === 'composite')?.length
    };

    return stats;
  },

  // Bulk delete multiple SLOs
  async bulkDelete(ids) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    if (!ids || ids?.length === 0) {
      throw new Error('No SLO IDs provided for deletion');
    }

    // Delete SLIs for all SLOs first
    const { error: sliError } = await supabase?.from('slis')?.delete()?.in('slo_id', ids);
    if (sliError) {
      console.warn('Warning: Failed to delete some related SLIs:', sliError);
    }

    // Delete the SLOs
    const { error } = await supabase?.from('slos')?.delete()?.in('id', ids)?.eq('user_id', user?.id);

    if (error) {
      throw new Error(error.message || 'Failed to delete SLOs');
    }

    return true;
  },

  // Bulk update multiple SLOs - Enhanced with auto-versioning
  async bulkUpdate(ids, updates) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    if (!ids || ids?.length === 0) {
      throw new Error('No SLO IDs provided for update');
    }

    const dbData = toSnakeCase(updates);
    delete dbData?.user_id; // Don't allow changing user_id
    
    // CRITICAL: Don't set version manually for bulk updates
    // Each SLO will get its version auto-incremented by the trigger
    delete dbData?.version;

    const { data, error } = await supabase?.from('slos')?.update(dbData)?.in('id', ids)?.eq('user_id', user?.id)?.select();

    if (error) {
      throw new Error(error.message || 'Failed to update SLOs');
    }

    return data?.map(slo => toCamelCase(slo)) || [];
  },

  // NEW: Get version history for an SLO
  async getVersionHistory(sloId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase?.from('slo_version_history')?.select(`
        *,
        slos!inner(user_id)
      `)?.eq('slo_id', sloId)?.eq('slos.user_id', user?.id)?.order('created_at', { ascending: false });

    if (error) throw error;
    
    return data?.map(history => toCamelCase(history)) || [];
  },

  // NEW: Get specific version of an SLO
  async getVersion(sloId, version) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase?.from('slo_version_history')?.select(`
        *,
        slos!inner(user_id)
      `)?.eq('slo_id', sloId)?.eq('version', version)?.eq('slos.user_id', user?.id)?.single();

    if (error) throw error;
    if (!data) return null;

    return toCamelCase(data);
  },

  // NEW: Compare two versions of an SLO
  async compareVersions(sloId, version1, version2) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase?.from('slo_version_history')?.select(`
        *,
        slos!inner(user_id)
      `)?.eq('slo_id', sloId)?.in('version', [version1, version2])?.eq('slos.user_id', user?.id);

    if (error) throw error;
    
    const versions = data?.map(history => toCamelCase(history)) || [];
    
    return {
      version1: versions?.find(v => v?.version === version1),
      version2: versions?.find(v => v?.version === version2),
      changes: this.calculateChanges(
        versions?.find(v => v?.version === version1)?.sloData,
        versions?.find(v => v?.version === version2)?.sloData
      )
    };
  },

  // NEW: Calculate changes between two SLO versions
  calculateChanges(oldData, newData) {
    if (!oldData || !newData) return [];
    
    const changes = [];
    const allKeys = new Set([...Object.keys(oldData), ...Object.keys(newData)]);
    
    for (const key of allKeys) {
      if (oldData?.[key] !== newData?.[key]) {
        changes?.push({
          field: key,
          oldValue: oldData?.[key],
          newValue: newData?.[key],
          changeType: oldData?.[key] === undefined ? 'added' : 
                     newData?.[key] === undefined ? 'removed' : 'modified'
        });
      }
    }
    
    return changes;
  },

  // NEW: Get current version number for an SLO
  async getCurrentVersion(sloId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase?.from('slos')?.select('version')?.eq('id', sloId)?.eq('user_id', user?.id)?.single();

    if (error) throw error;
    return data?.version || 'v1.0';
  },

  // NEW: Get unique applications for dropdown - Enhanced to use applications table
  async getApplications() {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // First try to get from applications table
    const { data: appsData, error: appsError } = await supabase
      ?.from('applications')
      ?.select('name, display_name, status')
      ?.eq('owner_id', user?.id)
      ?.eq('status', 'active')
      ?.order('display_name');

    if (appsError) {
      console.warn('Failed to fetch from applications table, falling back to SLOs:', appsError);
    }

    if (appsData && appsData?.length > 0) {
      // Use applications table data (preferred) - REMOVED description field
      return appsData?.map(app => ({
        value: app?.name,
        label: app?.display_name || app?.name
      }));
    }

    // Fallback to existing logic (get unique from slos table)
    const { data: sloData, error: sloError } = await supabase
      ?.from('slos')
      ?.select('application')
      ?.eq('user_id', user?.id)
      ?.not('application', 'is', null);

    if (sloError) throw sloError;

    // Get unique applications and format for dropdown
    const uniqueApps = [...new Set(sloData?.map(slo => slo?.application)?.filter(Boolean))];
    
    return uniqueApps?.map(app => ({
      value: app,
      label: app?.split('-')?.map(word => 
        word?.charAt(0)?.toUpperCase() + word?.slice(1)
      )?.join(' ') || app
    }))?.sort((a, b) => a?.label?.localeCompare(b?.label)) || [];
  },

  // Enhanced helper method for error budget calculations with better validation
  calculateErrorBudgetRounded(targetPercentage, precision = 2) {
    // Enhanced validation for percentage values
    const target = parseFloat(targetPercentage);
    if (!targetPercentage || isNaN(target) || target <= 0 || target > 100) {
      return '0.00';
    }
    
    const errorBudget = 100 - target;
    // Ensure the result is properly rounded and clamped
    const rounded = Math.max(0, Math.min(errorBudget, 100));
    return rounded?.toFixed(precision);
  },

  // Enhanced getAll method with rounded error budget calculation
  async getAll(filters = {}) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // FIXED: Use correct PostgREST join syntax - remove !slo_id
    let query = supabase?.from('slos')?.select(`
        *,
        slis (*)
      `)?.eq('user_id', user?.id);

    // Apply application filter if provided
    if (filters?.application && filters?.application !== 'all') {
      query = query?.eq('application', filters?.application);
    }

    // Apply status filter if provided
    if (filters?.status && filters?.status !== 'all') {
      query = query?.eq('status', filters?.status);
    }

    // Apply criticality filter
    if (filters?.criticality && filters?.criticality !== 'all') {
      const isCritical = filters?.criticality === 'critical';
      query = query?.eq('critical_slo', isCritical);
    }

    // Apply search filter
    if (filters?.search && filters?.search?.trim()) {
      query = query?.or(`name.ilike.%${filters?.search}%,application.ilike.%${filters?.search}%,description.ilike.%${filters?.search}%`);
    }

    query = query?.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) throw error;
    
    // Convert to camelCase and add calculated fields with average actual percentage
    const slosWithAverages = await Promise.all(
      (data || [])?.map(async (slo) => {
        const camelCaseSlo = {
          ...toCamelCase(slo),
          slis: slo?.slis?.map(sli => toCamelCase(sli)) || []
        };
        
        // NEW: Calculate average actual percentage from slo_metrics for the evaluation window
        try {
          const { data: avgPercentage, error: avgError } = await supabase?.rpc(
            'calculate_average_actual_percentage',
            { 
              slo_uuid: slo?.id,
              window_period: slo?.evaluation_window || '30d'
            }
          );

          if (avgError) {
            console.warn(`Failed to calculate average for SLO ${slo?.id}:`, avgError);
          }

          // Use calculated average as actual percentage, fallback to current_percentage
          const actualPercentage = avgPercentage !== null && avgPercentage !== undefined 
            ? parseFloat(avgPercentage)?.toFixed(2)
            : parseFloat(slo?.current_percentage || 0)?.toFixed(2);

          return {
            ...camelCaseSlo,
            actualPercentage,
            healthStatus: slo?.slo_health_status || 'unknown',
            errorBudget: this.calculateErrorBudgetRounded(slo?.target_percentage)
          };
        } catch (error) {
          console.warn(`Error calculating average for SLO ${slo?.id}:`, error);
          // Fallback to current_percentage on error
          return {
            ...camelCaseSlo,
            actualPercentage: parseFloat(slo?.current_percentage || 0)?.toFixed(2),
            healthStatus: slo?.slo_health_status || 'unknown',
            errorBudget: this.calculateErrorBudgetRounded(slo?.target_percentage)
          };
        }
      })
    );
    
    return slosWithAverages;
  },

  // Enhanced getStats method with application filtering
  async getStats(filters = {}) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    let query = supabase?.from('slos')?.select('status, slo_type, critical_slo, application')?.eq('user_id', user?.id);

    // Apply application filter if provided
    if (filters?.application && filters?.application !== 'all') {
      query = query?.eq('application', filters?.application);
    }

    const { data, error } = await query;

    if (error) throw error;

    const stats = {
      total: data?.length,
      active: data?.filter(slo => slo?.status === 'active')?.length,
      draft: data?.filter(slo => slo?.status === 'draft')?.length,
      archived: data?.filter(slo => slo?.status === 'archived')?.length,
      inactive: data?.filter(slo => slo?.status === 'inactive')?.length,
      critical: data?.filter(slo => slo?.critical_slo)?.length,
      simple: data?.filter(slo => slo?.slo_type === 'simple')?.length,
      composite: data?.filter(slo => slo?.slo_type === 'composite')?.length,
      // NEW: Add filtered application info for debugging
      filteredApplication: filters?.application || 'all'
    };

    return stats;
  },

  // NEW: Calculate SLO percentage
  async calculateSLOPercentage(sloId, windowMinutes = 5) {
    const { data, error } = await supabase?.rpc('calculate_slo_percentage', {
      slo_uuid: sloId,
      window_minutes: windowMinutes
    });

    if (error) throw error;
    return data || 0;
  },

  // NEW: Update SLO current status
  async updateSLOStatus(sloId) {
    const { error } = await supabase?.rpc('update_slo_current_status', {
      slo_uuid: sloId
    });

    if (error) throw error;
    return true;
  },

  // NEW: Update all SLO statuses
  async updateAllSLOStatus() {
    const { error } = await supabase?.rpc('update_all_slo_status');

    if (error) throw error;
    return true;
  },

  // NEW: Get SLO metrics history
  async getSLOMetrics(sloId, limit = 50) {
    const { data, error } = await supabase
      ?.from('slo_metrics')
      ?.select('*')
      ?.eq('slo_id', sloId)
      ?.order('measurement_timestamp', { ascending: false })
      ?.limit(limit);

    if (error) throw error;
    
    return data?.map(metric => ({
      ...toCamelCase(metric),
      actualPercentage: parseFloat(metric?.actual_percentage || 0)?.toFixed(2)
    })) || [];
  },

  // NEW: Get SLO health status with color coding
  getSLOHealthColor(actualPercentage, targetPercentage, warningThreshold) {
    const warning = warningThreshold || (targetPercentage + 2);
    
    if (actualPercentage >= warning) {
      return {
        status: 'healthy',
        color: 'text-green-600 bg-green-100',
        badgeColor: 'bg-green-500'
      };
    } else if (actualPercentage >= targetPercentage) {
      return {
        status: 'warning',
        color: 'text-yellow-600 bg-yellow-100',
        badgeColor: 'bg-yellow-500'
      };
    } else {
      return {
        status: 'critical',
        color: 'text-red-600 bg-red-100',
        badgeColor: 'bg-red-500'
      };
    }
  },

  // NEW: Get SLO calculated metrics with time range filtering
  async getSLOCalculatedMetrics(sloId, daysBack = 30) {
    try {
      const { data: { user } } = await supabase?.auth?.getUser();
      if (!user) throw new Error('Not authenticated');

      // Calculate date range - EXCLUDE today, start from yesterday
      const endDate = new Date();
      endDate?.setDate(endDate?.getDate() - 1); // Yesterday
      endDate?.setHours(23, 59, 59, 999); // End of yesterday
      
      const startDate = new Date(endDate);
      startDate?.setDate(startDate?.getDate() - (daysBack - 1)); // Go back daysBack days from yesterday
      startDate?.setHours(0, 0, 0, 0); // Start of day

      console.log('📊 Fetching SLO calculated metrics:', {
        sloId,
        daysBack,
        startDate: startDate?.toISOString(),
        endDate: endDate?.toISOString(),
        dateRange: `${startDate?.toISOString()?.split('T')?.[0]} to ${endDate?.toISOString()?.split('T')?.[0]}`
      });

      const { data, error } = await supabase
        ?.from('slo_calculated_metrics')
        ?.select('*')
        ?.eq('slo_id', sloId)
        ?.gte('calculated_date', startDate?.toISOString()?.split('T')?.[0])
        ?.lte('calculated_date', endDate?.toISOString()?.split('T')?.[0])
        ?.order('calculated_date', { ascending: true }); // Sort in ascending order

      if (error) {
        console.error('❌ Error fetching SLO calculated metrics:', error);
        throw error;
      }

      console.log('✅ Fetched calculated metrics:', {
        count: data?.length || 0,
        dateRange: data?.length > 0 
          ? `${data?.[0]?.calculated_date} to ${data?.[data?.length - 1]?.calculated_date}`
          : 'No data',
        sample: data?.[0] || 'No data'
      });

      return data?.map(metric => ({
        id: metric?.id,
        sloId: metric?.slo_id,
        sloName: metric?.slo_name,
        applicationName: metric?.application_name,
        category: metric?.category,
        actualPercentage: parseFloat(metric?.actual_percentage || 0),
        targetPercentage: parseFloat(metric?.target_percentage || 0),
        warningPercentage: parseFloat(metric?.warning_percentage || 0),
        errorBudgetAllowed: parseFloat(metric?.error_budget_allowed || 0),
        errorBudgetUtilized: parseFloat(metric?.error_budget_utilized || 0),
        errorBudgetRemaining: parseFloat(metric?.error_budget_remaining || 0),
        sloHealthStatus: metric?.slo_health_status,
        calculatedDate: metric?.calculated_date,
        calculatedAt: metric?.calculated_at,
        createdAt: metric?.created_at,
        updatedAt: metric?.updated_at
      })) || [];
    } catch (error) {
      console.error('Error in getSLOCalculatedMetrics:', error);
      throw error;
    }
  },

  // NEW: Get latest SLO calculated metrics (for current values)
  /*async getLatestSLOCalculatedMetrics(sloId) {
    try {
      const { data: { user } } = await supabase?.auth?.getUser();
      if (!user) throw new Error('Not authenticated');

      console.log('📊 Fetching latest SLO calculated metrics for:', sloId);

      const { data, error } = await supabase
        ?.from('slo_calculated_metrics')
        ?.select('*')
        ?.eq('slo_id', sloId)
        ?.order('calculated_date', { ascending: false })
        ?.limit(1)
        ?.single();

      if (error) {
        // Handle no data found gracefully
        if (error?.code === 'PGRST116') {
          console.warn('⚠️ No calculated metrics found for SLO:', sloId);
          return null;
        }
        console.error('❌ Error fetching latest SLO calculated metrics:', error);
        throw error;
      }

      if (!data) {
        console.warn('⚠️ No calculated metrics data for SLO:', sloId);
        return null;
      }

      console.log('✅ Fetched latest calculated metrics:', {
        sloId: data?.slo_id,
        calculatedDate: data?.calculated_date,
        actualPercentage: data?.actual_percentage,
        errorBudgetRemaining: data?.error_budget_remaining
      });

      return {
        id: data?.id,
        sloId: data?.slo_id,
        sloName: data?.slo_name,
        applicationName: data?.application_name,
        category: data?.category,
        actualPercentage: parseFloat(data?.actual_percentage || 0),
        targetPercentage: parseFloat(data?.target_percentage || 0),
        warningPercentage: parseFloat(data?.warning_percentage || 0),
        errorBudgetAllowed: parseFloat(data?.error_budget_allowed || 0),
        errorBudgetUtilized: parseFloat(data?.error_budget_utilized || 0),
        errorBudgetRemaining: parseFloat(data?.error_budget_remaining || 0),
        sloHealthStatus: data?.slo_health_status,
        calculatedDate: data?.calculated_date,
        calculatedAt: data?.calculated_at,
        createdAt: data?.created_at,
        updatedAt: data?.updated_at
      };
    } catch (error) {
      console.error('Error in getLatestSLOCalculatedMetrics:', error);
      throw error;
    }
  }, */

async getLatestSLOCalculatedMetrics(sloId, daysBack = 30) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    console.log("📊 Fetching daily SLO metrics for:", sloId);

    // ✅ 1. Fetch SLO thresholds
    const { data: slo, error: sloError } = await supabase
      .from("slos")
      .select("id, name, application, slo_category, target_percentage, warning_percentage")
      .eq("id", sloId)
      .single();

    if (sloError) throw sloError;

    // ✅ 2. Fetch daily aggregated actual percentages from slo_metrics
    const { data: daily, error: dailyError } = await supabase.rpc(
      "get_daily_slo_metrics", // optional RPC, or inline SQL below
      { slo_id_input: sloId, days_back_input: daysBack }
    );

    if (dailyError) throw dailyError;

    // ✅ 3. Merge thresholds into each datapoint
    const result = daily.map(d => ({
      day: d.day,
      actualPercentage: Number(d.daily_actual_percentage),
      targetPercentage: Number(slo.target_percentage),
      warningPercentage: Number(slo.warning_percentage),
      sloId: slo.id,
      sloName: slo.name,
      applicationName: slo.application,
      category: slo.slo_category
    }));

    console.log("✅ Daily SLO datapoints:", result.length);

    return result;

  } catch (error) {
    console.error("❌ Error in getLatestSLOCalculatedMetrics:", error);
    throw error;
  }
},
  // Test API connection
  async testConnection(connectionConfig) {
    try {
      const { apiBaseUrl, apiPort, authMethod, metricSource } = connectionConfig;
      
      if (!apiBaseUrl) {
        throw new Error('API Base URL is required');
      }

      // Construct the full URL
      const baseUrl = apiPort ? `${apiBaseUrl}:${apiPort}` : apiBaseUrl;
      
      // Build headers based on authentication method
      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };

      // Add authentication headers based on method
      switch (authMethod) {
        case 'api_key':
          if (connectionConfig?.apiKey) {
            headers['X-API-Key'] = connectionConfig?.apiKey;
          }
          break;
        case 'bearer_token':
          if (connectionConfig?.apiToken) {
            headers['Authorization'] = `Bearer ${connectionConfig?.apiToken}`;
          }
          break;
        case 'basic_auth':
          if (connectionConfig?.apiUsername && connectionConfig?.apiPassword) {
            headers['Authorization'] = `Basic ${btoa(`${connectionConfig?.apiUsername}:${connectionConfig?.apiPassword}`)}`;
          }
          break;
        case 'custom_header':
          if (connectionConfig?.customHeaderName && connectionConfig?.customHeaderValue) {
            headers[connectionConfig.customHeaderName] = connectionConfig?.customHeaderValue;
          }
          break;
      }

      // Add custom headers if provided
      if (connectionConfig?.customHeaders) {
        try {
          const customHeaders = JSON.parse(connectionConfig?.customHeaders);
          Object.assign(headers, customHeaders);
        } catch (error) {
          console.warn('Invalid custom headers JSON:', error);
        }
      }

      // Add custom user agent
      if (connectionConfig?.userAgent) {
        headers['User-Agent'] = connectionConfig?.userAgent;
      }

      // Determine the test endpoint based on metric source
      const testEndpoints = {
        prometheus: '/api/v1/query?query=up',
        datadog: '/api/v1/validate',
        newrelic: '/v2/applications.json',
        grafana: '/api/health',
        cloudwatch: '/mturk/listHITs',  // Basic AWS endpoint
        stackdriver: '/v3/projects'     // Basic GCP endpoint
      };

      const testEndpoint = testEndpoints?.[metricSource] || '/health';
      const fullUrl = `${baseUrl}${testEndpoint}`;

      // Make the test request with timeout
      const timeout = parseInt(connectionConfig?.apiTimeout || '30') * 1000;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller?.abort(), timeout);

      const response = await fetch(fullUrl, {
        method: 'GET',
        headers,
        signal: controller?.signal
      });

      clearTimeout(timeoutId);

      if (!response?.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return {
        success: true,
        message: 'Connection successful! API endpoint is responding correctly.',
        statusCode: response?.status,
        responseTime: Date.now() - performance.now()
      };

    } catch (error) {
      if (error?.name === 'AbortError') {
        return {
          success: false,
          message: 'Connection test timed out. Please check your endpoint URL and network connectivity.'
        };
      }

      return {
        success: false,
        message: `Connection failed: ${error?.message}`
      };
    }
  },

  // Validate API configuration
  validateApiConfig(config) {
    const errors = {};

    if (!config?.metricSource) {
      errors.metricSource = 'Metric source is required';
    }

    if (!config?.apiBaseUrl) {
      errors.apiBaseUrl = 'API Base URL is required';
    } else {
      try {
        new URL(config.apiBaseUrl);
      } catch {
        errors.apiBaseUrl = 'Invalid URL format';
      }
    }

    if (config?.apiPort && (isNaN(config?.apiPort) || config?.apiPort < 1 || config?.apiPort > 65535)) {
      errors.apiPort = 'Port must be between 1 and 65535';
    }

    if (config?.authMethod === 'api_key' && !config?.apiKey) {
      errors.apiKey = 'API Key is required for API Key authentication';
    }

    if (config?.authMethod === 'bearer_token' && !config?.apiToken) {
      errors.apiToken = 'Bearer Token is required for Bearer Token authentication';
    }

    if (config?.authMethod === 'basic_auth') {
      if (!config?.apiUsername) {
        errors.apiUsername = 'Username is required for Basic Authentication';
      }
      if (!config?.apiPassword) {
        errors.apiPassword = 'Password is required for Basic Authentication';
      }
    }

    if (config?.authMethod === 'custom_header') {
      if (!config?.customHeaderName) {
        errors.customHeaderName = 'Header name is required for Custom Header authentication';
      }
      if (!config?.customHeaderValue) {
        errors.customHeaderValue = 'Header value is required for Custom Header authentication';
      }
    }

    if (config?.customHeaders) {
      try {
        JSON.parse(config?.customHeaders);
      } catch {
        errors.customHeaders = 'Custom headers must be valid JSON';
      }
    }

    if (config?.apiTimeout && (isNaN(config?.apiTimeout) || config?.apiTimeout < 5 || config?.apiTimeout > 300)) {
      errors.apiTimeout = 'Timeout must be between 5 and 300 seconds';
    }

    if (config?.rateLimit && (isNaN(config?.rateLimit) || config?.rateLimit < 1 || config?.rateLimit > 1000)) {
      errors.rateLimit = 'Rate limit must be between 1 and 1000 requests per minute';
    }

    if (config?.retryAttempts && (isNaN(config?.retryAttempts) || config?.retryAttempts < 0 || config?.retryAttempts > 10)) {
      errors.retryAttempts = 'Retry attempts must be between 0 and 10';
    }

    return {
      isValid: Object.keys(errors)?.length === 0,
      errors
    };
  },

  // NEW: Validate percentage values before API calls
  validatePercentageValues(data) {
    const errors = {};

    // Validate target_percentage
    if (data?.targetPercentage !== undefined && data?.targetPercentage !== null && data?.targetPercentage !== '') {
      const target = parseFloat(data?.targetPercentage);
      if (isNaN(target) || target < 0 || target > 100) {
        errors.targetPercentage = 'Target percentage must be between 0 and 100';
      }
    }

    // Validate warning_percentage  
    if (data?.warningThreshold !== undefined && data?.warningThreshold !== null && data?.warningThreshold !== '') {
      const warning = parseFloat(data?.warningThreshold);
      if (isNaN(warning) || warning < 0 || warning > 100) {
        errors.warningThreshold = 'Warning threshold must be between 0 and 100';
      }
      
      // Check if warning >= target
      if (data?.targetPercentage && !isNaN(parseFloat(data?.targetPercentage))) {
        const target = parseFloat(data?.targetPercentage);
        if (warning < target) {
          errors.warningThreshold = 'Warning threshold must be greater than or equal to target percentage';
        }
      }
    }

    return {
      isValid: Object.keys(errors)?.length === 0,
      errors
    };
  },

  // NEW: Manually trigger alert creation for an existing SLO
  async createAlertsForSLO(sloId) {
    try {
      const { data: alertResults, error: alertError } = await supabase?.rpc(
        'create_initial_slo_alerts', 
        { slo_uuid: sloId }
      );

      if (alertError) {
        throw new Error(`Failed to create alerts: ${alertError.message}`);
      }

      return {
        success: true,
        results: alertResults,
        message: alertResults?.[0] || 'Alerts processed successfully'
      };
    } catch (error) {
      console.error('Manual alert creation failed:', error);
      throw error;
    }
  },

  // NEW: Get alerts for a specific SLO
  async getSLOAlerts(sloId, limit = 20) {
    try {
      const { data, error } = await supabase
        ?.from('alerts')
        ?.select('*')
        ?.eq('slo_id', sloId)
        ?.order('triggered_at', { ascending: false })
        ?.limit(limit);

      if (error) throw error;

      return data?.map(alert => toCamelCase(alert)) || [];
    } catch (error) {
      console.error('Error fetching SLO alerts:', error);
      throw error;
    }
  },

  // NEW: Resolve an alert
  async resolveAlert(alertId, userId) {
    try {
      const { data, error } = await supabase
        ?.from('alerts')
        ?.update({
          alert_status: 'resolved',
          resolved_at: new Date()?.toISOString(),
          resolved_by: userId,
          updated_at: new Date()?.toISOString()
        })
        ?.eq('id', alertId)
        ?.select()
        ?.single();

      if (error) throw error;

      return toCamelCase(data);
    } catch (error) {
      console.error('Error resolving alert:', error);
      throw error;
    }
  },

  // NEW: Acknowledge an alert
  async acknowledgeAlert(alertId, userId) {
    try {
      const { data, error } = await supabase
        ?.from('alerts')
        ?.update({
          alert_status: 'acknowledged',
          acknowledged_at: new Date()?.toISOString(),
          acknowledged_by: userId,
          updated_at: new Date()?.toISOString()
        })
        ?.eq('id', alertId)
        ?.select()
        ?.single();

      if (error) throw error;

      return toCamelCase(data);
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      throw error;
    }
  },

  // NEW: Recalculates health metrics for a specific SLO
  async recalculateSLOHealthMetrics(sloId) {
    try {
      // Trigger recalculation by updating the current_percentage field
      // This will fire the update_slo_health_status_trigger
      const { data, error } = await supabase?.from('slos')?.update({
          updated_at: new Date()?.toISOString()
        })?.eq('id', sloId)?.select()?.single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error recalculating SLO health metrics:', error);
      throw error;
    }
  },

  // NEW: Batch recalculate health metrics for multiple SLOs
  async batchRecalculateSLOHealthMetrics(sloIds) {
    try {
      const { data, error } = await supabase?.from('slos')?.update({
          updated_at: new Date()?.toISOString()
        })?.in('id', sloIds)?.select();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error batch recalculating SLO health metrics:', error);
      throw error;
    }
  }
};

export const sliService = {
  // Get SLIs for a specific SLO
  async getBySloId(sloId) {
    const { data, error } = await supabase?.from('slis')?.select('*')?.eq('slo_id', sloId)?.order('sequence');

    if (error) throw error;
    return data?.map(sli => toCamelCase(sli)) || [];
  },

  // Create new SLI
  async create(sliData) {
    const dbData = toSnakeCase(sliData);

    const { data, error } = await supabase?.from('slis')?.insert(dbData)?.select()?.single();

    if (error) throw error;
    return toCamelCase(data);
  },

  // Update SLI
  async update(id, updates) {
    const dbData = toSnakeCase(updates);

    const { data, error } = await supabase?.from('slis')?.update(dbData)?.eq('id', id)?.select()?.single();

    if (error) throw error;
    return toCamelCase(data);
  },

  // Delete SLI
  async delete(id) {
    const { error } = await supabase?.from('slis')?.delete()?.eq('id', id);

    if (error) throw error;
    return true;
  },

  // Reorder SLIs
  async reorder(sliId, newSequence) {
    const { data, error } = await supabase?.from('slis')?.update({ sequence: newSequence })?.eq('id', sliId)?.select()?.single();

    if (error) throw error;
    return toCamelCase(data);
  }
};

// NEW: Applications service for managing applications
export const applicationsService = {
  // Get all applications for current user
  async getAll() {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      ?.from('applications')
      ?.select('*')
      ?.eq('owner_id', user?.id)
      ?.order('created_at', { ascending: false });

    if (error) throw error;
    
    return data?.map(app => toCamelCase(app)) || [];
  },

  // Create new application
  async create(applicationData) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // Convert to snake_case and add owner_id
    const dbData = {
      ...toSnakeCase(applicationData),
      owner_id: user?.id
    };

    const { data, error } = await supabase
      ?.from('applications')
      ?.insert(dbData)
      ?.select()
      ?.single();

    if (error) throw error;
    return toCamelCase(data);
  },

  // Update application
  async update(id, updates) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const dbData = toSnakeCase(updates);
    delete dbData?.owner_id; // Don't allow changing owner

    const { data, error } = await supabase
      ?.from('applications')
      ?.update(dbData)
      ?.eq('id', id)
      ?.eq('owner_id', user?.id)
      ?.select()
      ?.single();

    if (error) throw error;
    return toCamelCase(data);
  },

  // Delete application
  async delete(id) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // Check if application is used in any SLOs
    const { data: slosUsingApp } = await supabase
      ?.from('slos')
      ?.select('id')
      ?.eq('user_id', user?.id);

    if (slosUsingApp?.length > 0) {
      // Get application name for the check
      const { data: appData } = await supabase
        ?.from('applications')
        ?.select('name')
        ?.eq('id', id)
        ?.single();

      const slosCount = slosUsingApp?.filter(slo => slo?.application === appData?.name)?.length;
      if (slosCount > 0) {
        throw new Error(`Cannot delete application. ${slosCount} SLO(s) are using this application.`);
      }
    }

    const { error } = await supabase
      ?.from('applications')
      ?.delete()
      ?.eq('id', id)
      ?.eq('owner_id', user?.id);

    if (error) throw error;
    return true;
  },

  // Validate application data
  validateApplication(data) {
    const errors = {};

    if (!data?.name?.trim()) {
      errors.name = 'Application name is required';
    } else if (!/^[a-z0-9-]+$/?.test(data?.name)) {
      errors.name = 'Application name must contain only lowercase letters, numbers, and hyphens';
    }

    if (!data?.displayName?.trim()) {
      errors.displayName = 'Display name is required';
    }

    if (data?.environment && !['development', 'staging', 'production']?.includes(data?.environment)) {
      errors.environment = 'Environment must be development, staging, or production';
    }

    return {
      isValid: Object.keys(errors)?.length === 0,
      errors
    };
  },

  // Check if application name is available
  async checkNameAvailability(name) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      ?.from('applications')
      ?.select('id')
      ?.eq('name', name)
      ?.eq('owner_id', user?.id)
      ?.single();

    if (error && error?.code !== 'PGRST116') {
      throw error;
    }

    return !data; // Returns true if name is available
  }
};

export const getSLOs = async (filters = {}) => {
  try {
    let query = supabase?.from('slos')?.select('*')?.eq('user_id', (await supabase?.auth?.getUser())?.data?.user?.id);

    // Apply search filter
    if (filters?.search) {
      query = query?.or(`name.ilike.%${filters?.search}%,description.ilike.%${filters?.search}%`);
    }

    // Apply status filter
    if (filters?.status) {
      query = query?.eq('status', filters?.status);
    }

    // Apply SLO type filter
    if (filters?.sloType) {
      query = query?.eq('slo_type', filters?.sloType);
    }

    // Apply SLO category filter (Golden Signals)
    if (filters?.sloCategory) {
      query = query?.eq('slo_category', filters?.sloCategory);
    }

    // Apply author filter
    if (filters?.author) {
      query = query?.eq('author', filters?.author);
    }

    // Apply target range filter
    if (filters?.targetMin) {
      query = query?.gte('target_percentage', parseFloat(filters?.targetMin));
    }
    if (filters?.targetMax) {
      query = query?.lte('target_percentage', parseFloat(filters?.targetMax));
    }

    // Apply critical only filter
    if (filters?.criticalOnly) {
      query = query?.eq('critical_slo', true);
    }

    // Apply recently modified filter (last 7 days)
    if (filters?.recentlyModified) {
      const sevenDaysAgo = new Date();
      sevenDaysAgo?.setDate(sevenDaysAgo?.getDate() - 7);
      query = query?.gte('updated_at', sevenDaysAgo?.toISOString());
    }

    // Apply sorting
    if (filters?.sortBy) {
      const direction = filters?.sortDirection === 'desc';
      query = query?.order(filters?.sortBy, { ascending: !direction });
    } else {
      query = query?.order('created_at', { ascending: false });
    }

    const { data, error } = await query;

    if (error) throw error;

    return data?.map(slo => ({
      id: slo?.id,
      name: slo?.name,
      description: slo?.description,
      targetPercentage: slo?.target_percentage,
      warningThreshold: slo?.warning_percentage,
      currentPercentage: slo?.current_percentage,
      actualPercentage: slo?.current_percentage,
      errorBudget: slo?.error_budget,
      status: slo?.status,
      sloType: slo?.slo_type,
      sloCategory: slo?.slo_category,
      application: slo?.application,
      metricSource: slo?.metric_source,
      metricQuery: slo?.metric_query,
      author: slo?.author,
      criticalSlo: slo?.critical_slo,
      effectiveDate: slo?.effective_date,
      evaluationWindow: slo?.evaluation_window,
      alertingEnabled: slo?.alerting_enabled,
      createdAt: slo?.created_at,
      updatedAt: slo?.updated_at
    })) || [];
  } catch (error) {
    console.error('Error fetching SLOs:', error);
    throw error;
  }
};

export const createSLO = async (sloData) => {
  try {
    // Transform camelCase to snake_case for database
    const dbData = {
      name: sloData?.name,
      description: sloData?.description,
      application: sloData?.application,
      slo_category: sloData?.sloCategory || 'Latency', // NEW: Include slo_category (replaces service_name)
      author: sloData?.author,
      status: sloData?.status || 'active',
      slo_type: sloData?.sloType || 'simple',
      target_percentage: sloData?.targetPercentage,
      warning_percentage: sloData?.warningPercentage,
      evaluation_window: sloData?.evaluationWindow,
      metric_query: sloData?.metricQuery,
      metric_source: sloData?.metricSource,
      alerting_enabled: sloData?.alertingEnabled !== undefined ? sloData?.alertingEnabled : true,
      alert_severity: sloData?.alertSeverity || 'medium',
      alert_recipients: sloData?.alertRecipients,
      alert_channels: sloData?.alertChannels || [],
      user_id: sloData?.userId,
      effective_date: sloData?.effectiveDate || new Date()?.toISOString(),
      version: sloData?.version || 'v1.0'
    };

    // ENHANCED: Validate and truncate overly long fields to prevent database errors
    const validateFieldLength = (value, maxLength, fieldName) => {
      if (!value) return value;
      const stringValue = String(value);
      if (stringValue?.length > maxLength) {
        console.warn(`⚠️ Truncating ${fieldName} from ${stringValue?.length} to ${maxLength} characters`);
        return stringValue?.substring(0, maxLength);
      }
      return stringValue;
    };

    // Process SLI data for composite SLOs - Convert camelCase to snake_case
    const processedSlis = sloData?.slis ? sloData?.slis?.map(sli => {
      // REMOVED: threshold validation - this field doesn't exist in database
      
      // Remove frontend-only fields and convert camelCase to snake_case
      const processedSli = {
        name: validateFieldLength(sli?.name, 100, 'SLI name'),
        service: validateFieldLength(sli?.service, 100, 'SLI service'),
        sli_url: validateFieldLength(sli?.sliUrl, 500, 'SLI URL'), // Convert camelCase to snake_case
        is_critical: sli?.isCritical, // Convert camelCase to snake_case
        call_type: sli?.callType, // Convert camelCase to snake_case
        sequence: sli?.sequence,
        status: sli?.status,
        // REMOVED: threshold field - this column doesn't exist in slis table
        weight: sli?.weight ? parseInt(sli?.weight) : 1,
        error_budget_allocated: sli?.errorBudgetAllocated || 0, // Convert camelCase to snake_case
        error_budget_consumed: sli?.errorBudgetConsumed || 0 // Convert camelCase to snake_case
      };

      // Remove frontend tracking fields that shouldn't be sent to database
      delete processedSli?.frontendId;
      delete processedSli?.id; // Remove temporary IDs

      console.log(`✅ Processed SLI "${processedSli?.name}"`);
      
      return processedSli;
    }) : [];

    // Create SLO data with field validation
    const sloPayload = {
      name: validateFieldLength(sloData?.name, 200, 'SLO name'),
      description: validateFieldLength(sloData?.description, 1000, 'SLO description'),
      application: validateFieldLength(sloData?.application, 100, 'application'),
      slo_type: this.ensureValidSloType(sloData?.sloType), // CRITICAL FIX: Ensure slo_type is never null
      target_percentage: sloData?.targetPercentage, // Convert camelCase to snake_case
      warning_percentage: sloData?.warningThreshold, // Map warningThreshold to warning_percentage
      evaluation_window: validateFieldLength(sloData?.evaluationWindow, 50, 'evaluation window'), // Convert camelCase to snake_case
      metric_source: sloData?.metricSource, // Convert camelCase to snake_case
      metric_query: validateFieldLength(sloData?.metricQuery, 2000, 'metric query'), // Convert camelCase to snake_case
      slo_category: sloData?.sloCategory || 'Latency', // NEW: Map sloCategory with default (replaces service_name)
      
      // Scheduling fields - convert camelCase to snake_case
      effective_date: sloData?.effectiveDate,
      end_date: sloData?.endDate,
      timezone: validateFieldLength(sloData?.timezone, 50, 'timezone'),
      auto_activate: sloData?.autoActivate, // Convert camelCase to snake_case
      archive_on_expiration: sloData?.archiveOnExpiration, // Convert camelCase to snake_case,
      
      // Alerting fields - convert camelCase to snake_case
      alerting_enabled: sloData?.alertingEnabled, // Convert camelCase to snake_case
      alert_severity: sloData?.alertSeverity, // Convert camelCase to snake_case
      alert_recipients: validateFieldLength(sloData?.alertRecipients, 500, 'alert recipients'), // Convert camelCase to snake_case
      alert_channels: sloData?.alertChannels, // Convert camelCase to snake_case
      custom_alert_message: validateFieldLength(sloData?.customAlertMessage, 1000, 'custom alert message'), // Convert camelCase to snake_case
      burn_rate_alerting: sloData?.burnRateAlerting, // Convert camelCase to snake_case
      fast_burn_threshold: sloData?.fastBurnThreshold, // Convert camelCase to snake_case
      slow_burn_threshold: sloData?.slowBurnThreshold, // Convert camelCase to snake_case
      burn_rate_fast_window: validateFieldLength(sloData?.burnRateFastWindow, 20, 'burn rate fast window'), // Convert camelCase to snake_case
      burn_rate_slow_window: validateFieldLength(sloData?.burnRateSlowWindow, 20, 'burn rate slow window'), // Convert camelCase to snake_case
      escalation_timeout: validateFieldLength(sloData?.escalationTimeout, 20, 'escalation timeout'), // Convert camelCase to snake_case
      lifecycle_notifications: sloData?.lifecycleNotifications, // Convert camelCase to snake_case,
      
      // Technical fields - convert camelCase to snake_case
      critical_slo: sloData?.criticalSlo, // Convert camelCase to snake_case
      qualifier: validateFieldLength(sloData?.qualifier, 100, 'qualifier'),
      
      // API Integration fields - convert camelCase to snake_case
      sli_url: validateFieldLength(sloData?.sliUrl, 500, 'SLI URL'), // Convert camelCase to snake_case,
      
      // Status and metadata
      status: sloData?.status || 'draft',
      author: validateFieldLength(sloData?.author, 100, 'author'),
      user_id: sloData?.userId // Convert camelCase to snake_case
    };

    console.log('Processed SLO payload (with field validation):', sloPayload);

    // Insert SLO
    const { data: createdSlo, error: sloError } = await supabase?.from('slos')?.insert([sloPayload])?.select()?.single();

    if (sloError) {
      console.error('Error creating SLO:', sloError);
      
      // Enhanced error messages for common issues
      if (sloError?.code === '22001') {
        throw new Error(`Data too long for database field. Please shorten your input values. Details: ${sloError.message}`);
      } else if (sloError?.message?.includes('character varying')) {
        throw new Error(`One of your input fields is too long. Please use shorter text for names, descriptions, and other fields. Details: ${sloError.message}`);
      }
      
      throw new Error(`Failed to create SLO: ${sloError.message}`);
    }

    console.log('✅ SLO created successfully:', createdSlo);

    // Insert SLIs for both composite AND simple SLOs
    if (processedSlis?.length > 0) {
      const slisWithSloId = processedSlis?.map(sli => ({
        ...sli,
        slo_id: createdSlo?.id // Convert camelCase to snake_case
      }));

      console.log('Inserting SLIs:', slisWithSloId);

      const { data: createdSlis, error: sliError } = await supabase?.from('slis')?.insert(slisWithSloId)?.select();

      if (sliError) {
        console.error('Error creating SLIs:', sliError);
        // Try to cleanup the created SLO
        await supabase?.from('slos')?.delete()?.eq('id', createdSlo?.id);
        throw new Error(`Failed to create SLIs: ${sliError.message}`);
      }

      console.log('Created SLIs:', createdSlis);
    }

    // 🚨 NEW: Create initial alerts if alerting is enabled
    if (sloData?.alertingEnabled && (createdSlo?.status === 'active' || sloData?.autoActivate)) {
      try {
        console.log('Creating initial alerts for SLO:', createdSlo?.id);
        
        const { data: alertResults, error: alertError } = await supabase?.rpc(
          'create_initial_slo_alerts', 
          { slo_uuid: createdSlo?.id }
        );

        if (alertError) {
          console.warn('Failed to create initial alerts:', alertError);
        } else {
          console.log('Alert creation results:', alertResults);
        }
      } catch (alertErr) {
        console.warn('Alert creation failed (non-blocking):', alertErr);
        // Don't fail SLO creation if alert creation fails
      }
    }

    return createdSlo;
  } catch (error) {
    console.error('SLO creation failed:', error);
    throw error;
  }
};

export const updateSLO = async (sloId, sloData) => {
  try {
    // Transform camelCase to snake_case for database
    const dbData = {
      name: sloData?.name,
      description: sloData?.description,
      application: sloData?.application,
      slo_category: sloData?.sloCategory, // NEW: Include slo_category in updates (replaces service_name)
      author: sloData?.author,
      status: sloData?.status,
      slo_type: sloData?.sloType,
      target_percentage: sloData?.targetPercentage,
      warning_percentage: sloData?.warningPercentage,
      evaluation_window: sloData?.evaluationWindow,
      metric_query: sloData?.metricQuery,
      metric_source: sloData?.metricSource,
      alerting_enabled: sloData?.alertingEnabled,
      alert_severity: sloData?.alertSeverity,
      alert_recipients: sloData?.alertRecipients,
      alert_channels: sloData?.alertChannels,
      updated_at: new Date()?.toISOString()
    };

    // Apply same percentage validation as in create method
    const validatePercentage = (value, fieldName) => {
      if (value === null || value === undefined || value === '') {
        return null;
      }
      
      const numValue = parseFloat(value);
      if (isNaN(numValue)) {
        throw new Error(`Invalid ${fieldName}: must be a valid number`);
      }
      
      // Clamp to valid percentage range (0-100)
      const clampedValue = Math.max(0, Math.min(numValue, 100));
      
      // Round to 3 decimal places to fit numeric(6,3) constraint
      return Math.round(clampedValue * 1000) / 1000;
    };

    // Validate percentage fields if they're being updated
    if (dbData?.target_percentage !== undefined) {
      dbData.target_percentage = validatePercentage(dbData?.target_percentage, 'target_percentage');
    }

    if (dbData?.warning_percentage !== undefined) {
      dbData.warning_percentage = validatePercentage(dbData?.warning_percentage, 'warning_percentage');
    }

    if (dbData?.fast_burn_threshold !== undefined) {
      dbData.fast_burn_threshold = validatePercentage(dbData?.fast_burn_threshold, 'fast_burn_threshold');
    }

    if (dbData?.slow_burn_threshold !== undefined) {
      dbData.slow_burn_threshold = validatePercentage(dbData?.slow_burn_threshold, 'slow_burn_threshold');
    }

    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const dbDataSnake = toSnakeCase(dbData);
    delete dbDataSnake?.user_id; // Don't allow changing user_id
    
    // CRITICAL: Don't set version manually
    // The database trigger will auto-increment it
    delete dbDataSnake?.version;

    try {
      const { data, error } = await supabase?.from('slos')?.update(dbDataSnake)?.eq('id', sloId)?.eq('user_id', user?.id)?.select()?.single();

      if (error) {
        // Enhanced error handling for constraint violations during updates
        if (error?.code === '22003') {
          throw new Error('Percentage values must be between 0 and 100. Please check your target and warning percentages.');
        } else if (error?.code === '23514') {
          // Check constraint violation
          if (error?.message?.includes('check_warning_greater_than_target')) {
            throw new Error('Warning percentage must be greater than or equal to target percentage.');
          }
        }
        throw error;
      }
      
      return toCamelCase(data);
    } catch (error) {
      // Provide user-friendly error messages
      if (error?.message?.includes('numeric field overflow')) {
        throw new Error('Invalid percentage value: must be between 0 and 100%');
      }
      throw error;
    }
  } catch (error) {
    console.error('Error updating SLO:', error);
    throw error;
  }
};

// NEW: Helper function to get unique SLO categories for filter dropdown
export const getSLOCategories = () => {
  return [
    { value: 'Latency', label: 'Latency' },
    { value: 'ErrorRate', label: 'Error Rate' },
    { value: 'Throughput', label: 'Throughput' },
    { value: 'Saturation', label: 'Saturation' }
  ];
};

/**
 * Get list of applications that have SLOs
 * @returns {Promise<Array>} Array of application options
 */
async function getApplications() {
  try {
    // 🔥 NEW: Get distinct applications from slos table
    const { data, error } = await supabase?.from('slos')?.select('application')?.not('application', 'is', null)?.order('application');
    
    if (error) throw error;
    
    // Get unique application names
    const uniqueApps = [...new Set(data?.map(s => s?.application))];
    
    return uniqueApps?.map(app => ({
      value: app,
      label: app
    }));
  } catch (error) {
    console.error('Error fetching applications:', error);
    throw error;
  }
}
