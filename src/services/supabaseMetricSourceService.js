import { supabase } from '../lib/supabase';

/**
 * Supabase-specific metric source service for connecting to dummy_application_logs
 * This service handles the integration between the SLO system and Supabase's internal logs
 */
const supabaseMetricSourceService = {
  // Test connection to dummy_application_logs table
  async testConnection() {
    try {
      const { data, error } = await supabase?.rpc('test_supabase_dummy_logs_connection');
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error testing Supabase connection:', error);
      throw new Error(error?.message || 'Failed to test Supabase connection');
    }
  },

  // Get available log sources from Supabase
  async getAvailableLogSources() {
    try {
      const { data, error } = await supabase?.rpc('get_supabase_log_sources');
      
      if (error) throw error;
      
      return data?.map(source => ({
        tableName: source?.table_name,
        description: source?.description,
        rowCount: source?.row_count,
        columnsInfo: source?.columns_info,
        sampleData: source?.sample_data
      })) || [];
    } catch (error) {
      console.error('Error fetching Supabase log sources:', error);
      throw new Error(error?.message || 'Failed to fetch log sources');
    }
  },

  // Calculate SLO metrics from dummy_application_logs - FIXED VERSION
  async calculateSLOMetrics(serviceFilter = null, timeWindowMinutes = 60, metricType = 'availability') {
    try {
      // Use the new function that doesn't require UUIDs
      const { data, error } = await supabase?.rpc('calculate_dummy_logs_metrics', {
        service_name_filter: serviceFilter,
        application_name_filter: null // Can be extended to filter by application
      });
      
      if (error) throw error;
      
      if (!data || data?.length === 0) {
        return [{
          metricName: metricType,
          metricValue: 0,
          totalRequests: 0,
          successfulRequests: 0,
          errorRequests: 0,
          avgResponseTime: 0,
          p95ResponseTime: 0,
          p99ResponseTime: 0,
          timePeriodStart: new Date()?.toISOString(),
          timePeriodEnd: new Date()?.toISOString()
        }];
      }

      const metrics = data?.[0];
      return [{
        metricName: metricType,
        metricValue: metricType === 'availability' ? metrics?.success_rate : 
                    metricType === 'latency' ? metrics?.avg_response_time :
                    metricType === 'error_rate' ? metrics?.error_rate :
                    metrics?.total_requests,
        totalRequests: metrics?.total_requests,
        successfulRequests: Math.round(metrics?.total_requests * metrics?.success_rate / 100),
        errorRequests: Math.round(metrics?.total_requests * metrics?.error_rate / 100),
        avgResponseTime: metrics?.avg_response_time,
        p95ResponseTime: metrics?.p95_response_time,
        p99ResponseTime: metrics?.p99_response_time,
        timePeriodStart: new Date(Date.now() - timeWindowMinutes * 60000)?.toISOString(),
        timePeriodEnd: new Date()?.toISOString(),
        uniqueServices: metrics?.unique_services,
        uniqueApplications: metrics?.unique_applications
      }];
    } catch (error) {
      console.error('Error calculating Supabase SLO metrics:', error);
      throw new Error(error?.message || 'Failed to calculate metrics');
    }
  },

  // Get specific metric by type - SAFE VERSION
  async getMetricByType(metricType = 'availability', serviceFilter = null, applicationFilter = null) {
    try {
      let functionName;
      const params = {
        service_name_filter: serviceFilter,
        application_name_filter: applicationFilter,
        time_window_minutes: 60
      };

      switch (metricType) {
        case 'availability': case'success_rate':
          functionName = 'calculate_dummy_logs_success_rate';
          break;
        case 'error_rate':
          functionName = 'calculate_dummy_logs_error_rate';
          break;
        case 'latency': case'response_time':
          functionName = 'calculate_dummy_logs_avg_response_time';
          break;
        default:
          // Use comprehensive metrics function
          functionName = 'calculate_dummy_logs_metrics';
          delete params?.time_window_minutes; // This function doesn't use time window parameter
      }

      const { data, error } = await supabase?.rpc(functionName, 
        functionName === 'calculate_dummy_logs_metrics' ? 
        { service_name_filter: serviceFilter, application_name_filter: applicationFilter } : 
        params
      );
      
      if (error) throw error;
      
      return data || 0;
    } catch (error) {
      console.error(`Error fetching ${metricType} metric:`, error);
      return 0;
    }
  },

  // Get available services from dummy logs - SAFE VERSION
  async getAvailableServices() {
    try {
      const { data, error } = await supabase?.rpc('get_dummy_logs_services');
      
      if (error) throw error;
      
      return data?.map(service => ({
        serviceName: service?.service_name,
        applicationName: service?.application_name,
        requestCount: service?.request_count
      })) || [];
    } catch (error) {
      console.error('Error fetching available services:', error);
      return [];
    }
  },

  // Create a Supabase metric source for the current user
  async createSupabaseMetricSource(config = {}) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      const defaultConfig = {
        name: 'Supabase Internal - dummy_application_logs',
        provider: 'supabase',
        sourceType: 'logs',
        endpointUrl: 'supabase://dummy_application_logs',
        status: 'active',
        authMethod: 'none',
        configuration: {
          table_name: 'dummy_application_logs',
          supports_real_time: true,
          query_capabilities: ['availability', 'latency', 'error_rate', 'throughput'],
          time_column: 'Timestamp',
          service_column: 'ServiceName',
          application_column: 'ApplicationName',
          response_code_column: 'ResponseCode',
          duration_column: 'DurationMs',
          url_column: 'RequestURL',
          safe_functions: true, // Flag to indicate this uses safe functions
          functions: {
            success_rate: 'calculate_dummy_logs_success_rate',
            error_rate: 'calculate_dummy_logs_error_rate',
            avg_response_time: 'calculate_dummy_logs_avg_response_time',
            comprehensive_metrics: 'calculate_dummy_logs_metrics'
          }
        },
        description: 'Internal Supabase connection to dummy_application_logs table for SLO metrics calculation (UUID-safe)',
        tags: ['supabase', 'internal', 'logs', 'application-logs', 'uuid-safe'],
        isDefault: false,
        retentionDays: 365,
        samplingRate: 1.0,
        protocol: 'internal',
        ...config
      };

      const { data, error } = await supabase?.from('telemetry_data_sources')?.insert({
        name: defaultConfig?.name,
        provider: defaultConfig?.provider,
        source_type: defaultConfig?.sourceType,
        endpoint_url: defaultConfig?.endpointUrl,
        status: defaultConfig?.status,
        auth_method: defaultConfig?.authMethod,
        configuration: defaultConfig?.configuration,
        auth_credentials: {},
        description: defaultConfig?.description,
        health_check_url: null,
        health_check_interval: 300,
        connection_timeout: 5,
        max_concurrent_queries: 1,
        tags: defaultConfig?.tags,
        is_default: defaultConfig?.isDefault,
        retention_days: defaultConfig?.retentionDays,
        sampling_rate: defaultConfig?.samplingRate,
        protocol: defaultConfig?.protocol,
        user_id: user?.id
      })?.select()?.single();

      if (error) throw error;

      return {
        id: data?.id,
        name: data?.name,
        provider: data?.provider,
        sourceType: data?.source_type,
        endpointUrl: data?.endpoint_url,
        status: data?.status,
        createdAt: data?.created_at
      };
    } catch (error) {
      console.error('Error creating Supabase metric source:', error);
      throw new Error(error?.message || 'Failed to create Supabase metric source');
    }
  },

  // Get raw data from dummy_application_logs for analysis
  async getRawLogData(filters = {}) {
    try {
      let query = supabase?.from('dummy_application_logs')?.select('*');

      // Apply filters
      if (filters?.serviceName) {
        query = query?.ilike('ServiceName', `%${filters?.serviceName}%`);
      }
      
      if (filters?.applicationName) {
        query = query?.ilike('ApplicationName', `%${filters?.applicationName}%`);
      }
      
      if (filters?.responseCodeRange) {
        const [min, max] = filters?.responseCodeRange;
        query = query?.gte('ResponseCode', min)?.lte('ResponseCode', max);
      }
      
      if (filters?.urlPattern) {
        query = query?.ilike('RequestURL', `%${filters?.urlPattern}%`);
      }

      // Limit results for performance
      query = query?.limit(filters?.limit || 100);
      query = query?.order('Timestamp', { ascending: false });

      const { data, error } = await query;
      
      if (error) throw error;
      
      return data?.map(log => ({
        applicationName: log?.ApplicationName,
        durationMs: log?.DurationMs,
        requestUrl: log?.RequestURL,
        responseCode: log?.ResponseCode,
        serviceName: log?.ServiceName,
        timestamp: log?.Timestamp
      })) || [];
    } catch (error) {
      console.error('Error fetching raw log data:', error);
      throw new Error(error?.message || 'Failed to fetch log data');
    }
  },

  // Generate Supabase-specific metric queries - UPDATED FOR SAFE FUNCTIONS
  generateMetricQuery(metricType, serviceFilter = null, timeWindow = '1h') {
    const baseConditions = [];
    
    if (serviceFilter) {
      baseConditions?.push(`("ServiceName" ILIKE '%${serviceFilter}%' OR "ApplicationName" ILIKE '%${serviceFilter}%')`);
    }
    
    // Add time window condition (note: dummy data uses string timestamps)
    baseConditions?.push(`"Timestamp" IS NOT NULL`);
    
    const whereClause = baseConditions?.length > 0 ? `WHERE ${baseConditions?.join(' AND ')}` : '';
    
    switch (metricType) {
      case 'availability':
        return `
          SELECT calculate_dummy_logs_success_rate(
            ${serviceFilter ? `'${serviceFilter}'` : 'NULL'}, 
            NULL, 
            60
          ) as availability_percentage;
        `;
        
      case 'latency':
        return `
          SELECT calculate_dummy_logs_avg_response_time(
            ${serviceFilter ? `'${serviceFilter}'` : 'NULL'}, 
            NULL, 
            60
          ) as avg_latency_ms;
        `;
        
      case 'error_rate':
        return `
          SELECT calculate_dummy_logs_error_rate(
            ${serviceFilter ? `'${serviceFilter}'` : 'NULL'}, 
            NULL, 
            60
          ) as error_rate_percentage;
        `;
        
      case 'comprehensive':
        return `
          SELECT * FROM calculate_dummy_logs_metrics(
            ${serviceFilter ? `'${serviceFilter}'` : 'NULL'}, 
            NULL
          );
        `;
        
      default:
        return `
          SELECT * FROM calculate_dummy_logs_metrics(
            ${serviceFilter ? `'${serviceFilter}'` : 'NULL'}, 
            NULL
          );
        `;
    }
  },

  // Validate Supabase metric query
  async validateQuery(query) {
    try {
      // Basic validation
      const validation = {
        valid: true,
        syntaxErrors: [],
        warnings: [],
        suggestions: []
      };

      if (!query?.trim()) {
        validation.valid = false;
        validation?.syntaxErrors?.push('Query cannot be empty');
        return validation;
      }

      // Check for required elements
      if (!query?.toLowerCase()?.includes('select')) {
        validation?.syntaxErrors?.push('Query must contain a SELECT statement');
        validation.valid = false;
      }

      // Check if using safe functions
      const safeFunctions = [
        'calculate_dummy_logs_success_rate',
        'calculate_dummy_logs_error_rate', 
        'calculate_dummy_logs_avg_response_time',
        'calculate_dummy_logs_metrics'
      ];

      const usesSafeFunctions = safeFunctions?.some(func => query?.includes(func));
      
      if (!usesSafeFunctions && query?.toLowerCase()?.includes('dummy_application_logs')) {
        validation?.warnings?.push('Consider using safe functions like calculate_dummy_logs_success_rate() for better performance');
      }

      // Check for dangerous patterns
      if (query?.includes('calculate_slo_success_rate') && !query?.includes('safe_calculate')) {
        validation?.warnings?.push('Use safe_calculate_slo_success_rate() to avoid UUID errors');
      }

      // Check for common column names
      const availableColumns = ['ApplicationName', 'DurationMs', 'RequestURL', 'ResponseCode', 'ServiceName', 'Timestamp'];
      const referencedColumns = availableColumns?.filter(col => 
        query?.includes(`"${col}"`) || query?.includes(col?.toLowerCase())
      );

      if (referencedColumns?.length === 0 && !usesSafeFunctions) {
        validation?.warnings?.push('Query doesn\'t reference any known columns or safe functions');
      }

      // Suggestions for optimization
      if (usesSafeFunctions) {
        validation?.suggestions?.push('Great! Using safe functions prevents UUID errors and improves performance');
      }

      if (query?.toLowerCase()?.includes('response_code') && !query?.includes('"ResponseCode"')) {
        validation?.suggestions?.push('Use "ResponseCode" (with quotes) for the response code column');
      }

      if (query?.toLowerCase()?.includes('duration') && !query?.includes('"DurationMs"')) {
        validation?.suggestions?.push('Use "DurationMs" (with quotes) for the duration column');
      }

      return validation;
    } catch (error) {
      return {
        valid: false,
        syntaxErrors: [error?.message || 'Validation failed'],
        warnings: [],
        suggestions: []
      };
    }
  },

  // Get metric source statistics - ENHANCED WITH SAFE FUNCTIONS
  async getMetricSourceStats() {
    try {
      const [logSources, connectionTest, comprehensiveMetrics] = await Promise.all([
        this.getAvailableLogSources(),
        this.testConnection(),
        this.calculateSLOMetrics()
      ]);

      const firstSource = logSources?.[0];
      const metrics = comprehensiveMetrics?.[0];
      
      return {
        connected: connectionTest?.success || false,
        totalLogSources: logSources?.length || 0,
        totalRecords: metrics?.totalRequests || firstSource?.rowCount || 0,
        availableTables: logSources?.map(s => s?.tableName) || [],
        connectionStatus: connectionTest?.success ? 'active' : 'error',
        lastTestTime: new Date()?.toISOString(),
        capabilities: [
          'Real-time SLO calculation',
          'Historical data analysis', 
          'Multi-service monitoring',
          'Custom query support',
          'UUID-safe operations',
          'Performance optimized'
        ],
        metrics: metrics ? {
          successRate: metrics?.metricValue,
          totalRequests: metrics?.totalRequests,
          avgResponseTime: metrics?.avgResponseTime,
          uniqueServices: metrics?.uniqueServices,
          uniqueApplications: metrics?.uniqueApplications
        } : null
      };
    } catch (error) {
      console.error('Error getting metric source stats:', error);
      return {
        connected: false,
        totalLogSources: 0,
        totalRecords: 0,
        availableTables: [],
        connectionStatus: 'error',
        error: error?.message,
        capabilities: [
          'UUID-safe operations',
          'Error handling'
        ]
      };
    }
  }
};

export default supabaseMetricSourceService;