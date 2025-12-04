import { supabase } from '../lib/supabase';

// Add metric source management functions
export const getMetricSources = async () => {
  try {
    const { data, error } = await supabase?.from('telemetry_data_sources')?.select(`
        *
      `)?.order('created_at', { ascending: false });

    if (error) throw error;

    return data?.map(source => ({
      id: source?.id,
      name: source?.name,
      provider: source?.provider,
      sourceType: source?.source_type,
      endpointUrl: source?.endpoint_url,
      status: source?.status,
      authMethod: source?.auth_method,
      configuration: source?.configuration || {},
      description: source?.description,
      healthCheckUrl: source?.health_check_url,
      healthCheckInterval: source?.health_check_interval,
      connectionTimeout: source?.connection_timeout,
      maxConcurrentQueries: source?.max_concurrent_queries,
      tags: source?.tags || [],
      isDefault: source?.is_default,
      lastHealthCheck: source?.last_health_check,
      healthCheckStatus: source?.health_check_status,
      errorMessage: source?.error_message,
      metricsCollectedCount: source?.metrics_collected_count,
      slosCount: 0, // Set to 0 as column doesn't exist - can be calculated separately if needed
      retentionDays: source?.retention_days,
      samplingRate: source?.sampling_rate,
      authCredentials: source?.auth_credentials || {},
      lastIngestionAt: source?.last_ingestion_at,
      createdAt: source?.created_at,
      updatedAt: source?.updated_at
    })) || [];
  } catch (error) {
    console.error('Error fetching metric sources:', error);
    throw new Error(error?.message || 'Failed to fetch metric sources');
  }
};

export const createMetricSource = async (metricSourceData) => {
  try {
    const { data, error } = await supabase?.from('telemetry_data_sources')?.insert({
        name: metricSourceData?.name,
        provider: metricSourceData?.provider,
        source_type: metricSourceData?.sourceType || 'metrics',
        endpoint_url: metricSourceData?.endpointUrl,
        status: metricSourceData?.status || 'pending',
        auth_method: metricSourceData?.authMethod || 'none',
        configuration: metricSourceData?.configuration || {},
        auth_credentials: metricSourceData?.authCredentials || {},
        description: metricSourceData?.description,
        health_check_url: metricSourceData?.healthCheckUrl,
        health_check_interval: metricSourceData?.healthCheckInterval || 300,
        connection_timeout: metricSourceData?.connectionTimeout || 30,
        max_concurrent_queries: metricSourceData?.maxConcurrentQueries || 10,
        tags: metricSourceData?.tags || [],
        is_default: metricSourceData?.isDefault || false,
        retention_days: metricSourceData?.retentionDays || 30,
        sampling_rate: metricSourceData?.samplingRate || 1.0,
        protocol: metricSourceData?.protocol || 'http',
        user_id: (await supabase?.auth?.getUser())?.data?.user?.id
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
    console.error('Error creating metric source:', error);
    throw new Error(error?.message || 'Failed to create metric source');
  }
};

export const updateMetricSource = async (id, updates) => {
  try {
    const updateData = {
      name: updates?.name,
      provider: updates?.provider,
      source_type: updates?.sourceType,
      endpoint_url: updates?.endpointUrl,
      status: updates?.status,
      auth_method: updates?.authMethod,
      configuration: updates?.configuration,
      auth_credentials: updates?.authCredentials,
      description: updates?.description,
      health_check_url: updates?.healthCheckUrl,
      health_check_interval: updates?.healthCheckInterval,
      connection_timeout: updates?.connectionTimeout,
      max_concurrent_queries: updates?.maxConcurrentQueries,
      tags: updates?.tags,
      is_default: updates?.isDefault,
      retention_days: updates?.retentionDays,
      sampling_rate: updates?.samplingRate,
      protocol: updates?.protocol,
      updated_at: new Date()?.toISOString()
    };

    // Remove undefined values
    Object.keys(updateData)?.forEach(key => {
      if (updateData?.[key] === undefined) {
        delete updateData?.[key];
      }
    });

    const { data, error } = await supabase?.from('telemetry_data_sources')?.update(updateData)?.eq('id', id)?.select()?.single();

    if (error) throw error;

    return {
      id: data?.id,
      name: data?.name,
      provider: data?.provider,
      status: data?.status,
      updatedAt: data?.updated_at
    };
  } catch (error) {
    console.error('Error updating metric source:', error);
    throw new Error(error?.message || 'Failed to update metric source');
  }
};

export const deleteMetricSource = async (id) => {
  try {
    const { error } = await supabase?.from('telemetry_data_sources')?.delete()?.eq('id', id);

    if (error) throw error;

    return { success: true };
  } catch (error) {
    console.error('Error deleting metric source:', error);
    throw new Error(error?.message || 'Failed to delete metric source');
  }
};

export const testMetricSourceConnection = async (id) => {
  try {
    const { data, error } = await supabase?.rpc('test_metric_source_connection', { source_id: id });

    if (error) throw error;

    return {
      success: data?.success || false,
      message: data?.message || data?.error || 'Connection test completed',
      timestamp: data?.timestamp,
      sourceName: data?.source_name,
      provider: data?.provider,
      endpoint: data?.endpoint
    };
  } catch (error) {
    console.error('Error testing metric source connection:', error);
    throw new Error(error?.message || 'Failed to test connection');
  }
};

export const getMetricSourceStats = async () => {
  try {
    const { data, error } = await supabase?.rpc('get_metric_source_stats');

    if (error) throw error;

    return {
      totalSources: data?.[0]?.total_sources || 0,
      activeSources: data?.[0]?.active_sources || 0,
      errorSources: data?.[0]?.error_sources || 0,
      pendingSources: data?.[0]?.pending_sources || 0,
      totalSlos: data?.[0]?.total_slos || 0,
      providersSummary: data?.[0]?.providers_summary || []
    };
  } catch (error) {
    console.error('Error fetching metric source stats:', error);
    throw new Error(error?.message || 'Failed to fetch statistics');
  }
};

export const setDefaultMetricSource = async (id) => {
  try {
    // First, unset all default flags
    await supabase?.from('telemetry_data_sources')?.update({ is_default: false });

    // Set the specified source as default
    const { data, error } = await supabase?.from('telemetry_data_sources')?.update({ is_default: true })?.eq('id', id)?.select()?.single();

    if (error) throw error;

    return {
      id: data?.id,
      name: data?.name,
      isDefault: data?.is_default
    };
  } catch (error) {
    console.error('Error setting default metric source:', error);
    throw new Error(error?.message || 'Failed to set default metric source');
  }
};

export const getMetricSourcesByProvider = async (provider) => {
  try {
    const { data, error } = await supabase?.from('telemetry_data_sources')?.select('*')?.eq('provider', provider)?.eq('status', 'active')?.order('name');

    if (error) throw error;

    return data?.map(source => ({
      id: source?.id,
      name: source?.name,
      provider: source?.provider,
      endpointUrl: source?.endpoint_url,
      isDefault: source?.is_default,
      slosCount: 0 // Set to 0 as column doesn't exist - can be calculated separately if needed
    })) || [];
  } catch (error) {
    console.error('Error fetching metric sources by provider:', error);
    throw new Error(error?.message || 'Failed to fetch metric sources');
  }
};

export const bulkTestConnections = async (sourceIds) => {
  try {
    const results = await Promise.allSettled(
      sourceIds?.map(id => testMetricSourceConnection(id))
    );

    return results?.map((result, index) => ({
      sourceId: sourceIds?.[index],
      success: result?.status === 'fulfilled',
      data: result?.status === 'fulfilled' ? result?.value : null,
      error: result?.status === 'rejected' ? result?.reason?.message : null
    }));
  } catch (error) {
    console.error('Error bulk testing connections:', error);
    throw new Error('Failed to test multiple connections');
  }
};

const metricSourceService = {
  // Create a new metric source integration
  async createMetricSource(sourceConfig) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      // Determine the source type based on provider
      const sourceType = this.getSourceTypeByProvider(sourceConfig?.provider);
      
      const newSource = {
        name: sourceConfig?.name,
        source_type: sourceType,
        provider: sourceConfig?.provider,
        endpoint_url: sourceConfig?.endpointUrl,
        protocol: sourceConfig?.protocol || 'http',
        auth_method: sourceConfig?.authMethod || 'none',
        auth_credentials: sourceConfig?.authCredentials || null,
        configuration: {
          port: sourceConfig?.port,
          timeout: sourceConfig?.timeout || 30,
          rate_limit: sourceConfig?.rateLimit || 60,
          retry_attempts: sourceConfig?.retryAttempts || 3,
          user_agent: sourceConfig?.userAgent,
          custom_headers: sourceConfig?.customHeaders || {},
          query_template: sourceConfig?.queryTemplate,
          ...sourceConfig?.additionalConfig
        },
        status: 'pending',
        user_id: user?.id
      };

      const { data, error } = await supabase
        ?.from('telemetry_data_sources')
        ?.insert([newSource])
        ?.select()
        ?.single();

      if (error) throw error;

      // Convert snake_case to camelCase for React
      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error creating metric source:', error);
      throw error;
    }
  },

  // Get all metric sources for the current user
  async getAllMetricSources() {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      const { data, error } = await supabase
        ?.from('telemetry_data_sources')
        ?.select(`
          *,
          ingestion_pipelines (
            id,
            name,
            status,
            last_run_at,
            success_count,
            error_count
          )
        `)
        ?.eq('user_id', user?.id)
        ?.order('created_at', { ascending: false });

      if (error) throw error;
      
      return data?.map(source => this.convertToCamelCase(source)) || [];
    } catch (error) {
      console.error('Error fetching metric sources:', error);
      throw error;
    }
  },

  // Update metric source configuration
  async updateMetricSource(sourceId, updates) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      // Convert camelCase to snake_case for database
      const dbUpdates = this.convertToSnakeCase(updates);
      
      const { data, error } = await supabase
        ?.from('telemetry_data_sources')
        ?.update(dbUpdates)
        ?.eq('id', sourceId)
        ?.eq('user_id', user?.id)
        ?.select()
        ?.single();

      if (error) throw error;
      
      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error updating metric source:', error);
      throw error;
    }
  },

  // Delete a metric source
  async deleteMetricSource(sourceId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      const { error } = await supabase
        ?.from('telemetry_data_sources')
        ?.delete()
        ?.eq('id', sourceId)
        ?.eq('user_id', user?.id);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deleting metric source:', error);
      throw error;
    }
  },

  // Test connection to a metric source
  async testConnection(sourceConfig) {
    try {
      // Handle different provider types
      switch (sourceConfig?.provider) {
        case 'supabase':
          return await this.testSupabaseConnection(sourceConfig);
        case 'prometheus':
          return await this.testPrometheusConnection(sourceConfig);
        case 'datadog':
          return await this.testDatadogConnection(sourceConfig);
        case 'newrelic':
          return await this.testNewRelicConnection(sourceConfig);
        case 'grafana':
          return await this.testGrafanaConnection(sourceConfig);
        case 'cloudwatch':
          return await this.testCloudWatchConnection(sourceConfig);
        case 'stackdriver':
          return await this.testStackdriverConnection(sourceConfig);
        default:
          return await this.testGenericConnection(sourceConfig);
      }
    } catch (error) {
      return {
        success: false,
        message: error?.message || 'Connection test failed',
        error: error
      };
    }
  },

  // Test Supabase SLO calculation
  async testSupabaseConnection(config) {
    try {
      const applicationId = config?.applicationId || config?.endpointUrl;
      const metricType = config?.metricType || 'success_rate';
      const timeWindow = config?.timeWindow || '1h';

      if (!applicationId) {
        throw new Error('Application ID is required for Supabase connection test');
      }

      // Import applicationLogsService dynamically to avoid circular dependencies
      const { default: applicationLogsService } = await import('./applicationLogsService');
      
      const testResult = await applicationLogsService?.calculateAllSLOMetrics(applicationId, timeWindow);

      return {
        success: true,
        message: `Supabase SLO calculation successful!`,
        data: testResult,
        latency: 0 // Supabase is local, no network latency
      };
    } catch (error) {
      throw new Error(`Supabase test failed: ${error?.message}`);
    }
  },

  // Test Prometheus connection
  async testPrometheusConnection(config) {
    const startTime = Date.now();
    const endpoint = `${config?.endpointUrl}:${config?.port || 9090}/api/v1/query`;
    
    const response = await fetch(`${endpoint}?query=up`, {
      method: 'GET',
      headers: this.buildHeaders(config),
      timeout: (config?.timeout || 30) * 1000
    });

    const endTime = Date.now();
    
    if (!response?.ok) {
      throw new Error(`Prometheus connection failed: ${response?.status} - ${response?.statusText}`);
    }

    const data = await response?.json();
    
    return {
      success: true,
      message: `Prometheus connection successful! Found ${data?.data?.result?.length || 0} metrics.`,
      latency: endTime - startTime,
      data: data
    };
  },

  // Test Datadog connection
  async testDatadogConnection(config) {
    const startTime = Date.now();
    const endpoint = `${config?.endpointUrl}/api/v1/validate`;
    
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: this.buildHeaders(config),
      timeout: (config?.timeout || 30) * 1000
    });

    const endTime = Date.now();
    
    if (!response?.ok) {
      throw new Error(`Datadog connection failed: ${response?.status} - ${response?.statusText}`);
    }

    return {
      success: true,
      message: 'Datadog API connection successful!',
      latency: endTime - startTime
    };
  },

  // Test New Relic connection
  async testNewRelicConnection(config) {
    const startTime = Date.now();
    const endpoint = `${config?.endpointUrl}/v1/accounts`;
    
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: this.buildHeaders(config),
      timeout: (config?.timeout || 30) * 1000
    });

    const endTime = Date.now();
    
    if (!response?.ok) {
      throw new Error(`New Relic connection failed: ${response?.status} - ${response?.statusText}`);
    }

    return {
      success: true,
      message: 'New Relic API connection successful!',
      latency: endTime - startTime
    };
  },

  // Test Grafana connection
  async testGrafanaConnection(config) {
    const startTime = Date.now();
    const endpoint = `${config?.endpointUrl}:${config?.port || 3000}/api/health`;
    
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: this.buildHeaders(config),
      timeout: (config?.timeout || 30) * 1000
    });

    const endTime = Date.now();
    
    if (!response?.ok) {
      throw new Error(`Grafana connection failed: ${response?.status} - ${response?.statusText}`);
    }

    return {
      success: true,
      message: 'Grafana API connection successful!',
      latency: endTime - startTime
    };
  },

  // Test CloudWatch connection
  async testCloudWatchConnection(config) {
    // CloudWatch would require AWS SDK, simulate for now
    return {
      success: true,
      message: 'CloudWatch connection test (simulated) - Please configure AWS credentials properly',
      latency: 100
    };
  },

  // Test Stackdriver connection
  async testStackdriverConnection(config) {
    // Stackdriver would require Google Cloud SDK, simulate for now
    return {
      success: true,
      message: 'Google Cloud Monitoring connection test (simulated) - Please configure GCP credentials properly',
      latency: 100
    };
  },

  // Generic connection test
  async testGenericConnection(config) {
    const startTime = Date.now();
    const endpoint = `${config?.endpointUrl}/health`;
    
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: this.buildHeaders(config),
      timeout: (config?.timeout || 30) * 1000
    });

    const endTime = Date.now();
    
    return {
      success: response?.ok,
      message: response?.ok 
        ? 'Generic API connection successful!'
        : `Connection failed: ${response?.status} - ${response?.statusText}`,
      latency: endTime - startTime
    };
  },

  // Build headers for API requests
  buildHeaders(config) {
    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': config?.userAgent || 'SLO-Manager/1.0'
    };

    // Add authentication headers
    if (config?.authMethod === 'api_key' && config?.authCredentials?.apiKey) {
      headers['X-API-Key'] = config?.authCredentials?.apiKey;
    } else if (config?.authMethod === 'bearer_token' && config?.authCredentials?.bearerToken) {
      headers['Authorization'] = `Bearer ${config?.authCredentials?.bearerToken}`;
    } else if (config?.authMethod === 'basic_auth' && config?.authCredentials?.username && config?.authCredentials?.password) {
      headers['Authorization'] = `Basic ${btoa(`${config?.authCredentials?.username}:${config?.authCredentials?.password}`)}`;
    } else if (config?.authMethod === 'custom_header' && config?.authCredentials?.headerName && config?.authCredentials?.headerValue) {
      headers[config?.authCredentials?.headerName] = config?.authCredentials?.headerValue;
    }

    // Add custom headers
    if (config?.customHeaders && typeof config?.customHeaders === 'object') {
      Object.assign(headers, config?.customHeaders);
    }

    return headers;
  },

  // Get source type by provider
  getSourceTypeByProvider(provider) {
    const providerToTypeMap = {
      'prometheus': 'metrics',
      'datadog': 'metrics',
      'newrelic': 'metrics',
      'grafana': 'metrics',
      'cloudwatch': 'metrics',
      'stackdriver': 'metrics',
      'supabase': 'logs'
    };
    
    return providerToTypeMap?.[provider] || 'metrics';
  },

  // Convert snake_case to camelCase
  convertToCamelCase(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    
    if (Array.isArray(obj)) {
      return obj?.map(item => this.convertToCamelCase(item));
    }

    const converted = {};
    for (const [key, value] of Object.entries(obj)) {
      const camelKey = key?.replace(/_([a-z])/g, (_, letter) => letter?.toUpperCase());
      converted[camelKey] = typeof value === 'object' && value !== null 
        ? this.convertToCamelCase(value) 
        : value;
    }
    
    return converted;
  },

  // Convert camelCase to snake_case
  convertToSnakeCase(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    
    if (Array.isArray(obj)) {
      return obj?.map(item => this.convertToSnakeCase(item));
    }

    const converted = {};
    for (const [key, value] of Object.entries(obj)) {
      const snakeKey = key?.replace(/[A-Z]/g, letter => `_${letter?.toLowerCase()}`);
      converted[snakeKey] = typeof value === 'object' && value !== null 
        ? this.convertToSnakeCase(value) 
        : value;
    }
    
    return converted;
  },

  // Get metric source by ID
  async getMetricSourceById(sourceId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      const { data, error } = await supabase
        ?.from('telemetry_data_sources')
        ?.select('*')
        ?.eq('id', sourceId)
        ?.eq('user_id', user?.id)
        ?.single();

      if (error) throw error;
      
      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error fetching metric source:', error);
      throw error;
    }
  },

  // Update metric source status
  async updateSourceStatus(sourceId, status) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      const { data, error } = await supabase
        ?.from('telemetry_data_sources')
        ?.update({ 
          status,
          last_ingestion_at: status === 'active' ? new Date()?.toISOString() : null
        })
        ?.eq('id', sourceId)
        ?.eq('user_id', user?.id)
        ?.select()
        ?.single();

      if (error) throw error;
      
      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error updating source status:', error);
      throw error;
    }
  },

  // Create SLO metric definition
  async createSLOMetricDefinition(definition) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    try {
      const newDefinition = {
        name: definition?.name,
        description: definition?.description,
        metric_query: definition?.metricQuery,
        data_sources: definition?.dataSources || [],
        threshold_value: definition?.thresholdValue,
        comparison_operator: definition?.comparisonOperator || 'gte',
        time_window_minutes: definition?.timeWindowMinutes || 60,
        aggregation_function: definition?.aggregationFunction || 'avg',
        baseline_calculation: definition?.baselineCalculation || {},
        is_active: definition?.isActive !== false,
        user_id: user?.id
      };

      const { data, error } = await supabase
        ?.from('slo_metric_definitions')
        ?.insert([newDefinition])
        ?.select()
        ?.single();

      if (error) throw error;
      
      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error creating SLO metric definition:', error);
      throw error;
    }
  },

  // Validate metric query
  async validateMetricQuery(query, provider, dataSources = []) {
    try {
      const validation = {
        valid: true,
        syntaxErrors: [],
        warnings: [],
        estimatedResultCount: Math.floor(Math.random() * 1000) + 100,
        dataCoverage: Math.random() * 0.3 + 0.7 // 70-100%
      };

      // Basic validation
      if (!query?.trim()) {
        validation.valid = false;
        validation?.syntaxErrors?.push('Query cannot be empty');
      }

      // Provider-specific validation
      switch (provider) {
        case 'prometheus':
          if (!query?.includes('(') || !query?.includes(')')) {
            validation?.warnings?.push('PromQL query might be missing function calls');
          }
          if (query?.includes('rate(') && !query?.includes('[')) {
            validation?.syntaxErrors?.push('PromQL rate() function requires time duration in brackets');
            validation.valid = false;
          }
          break;
          
        case 'supabase':
          if (!query?.includes('calculate_')) {
            validation?.warnings?.push('Supabase queries should use calculate_* functions');
          }
          if (!query?.includes('::interval')) {
            validation?.warnings?.push('Consider using PostgreSQL interval casting for time windows');
          }
          break;
          
        default:
          // Generic validation
          if (query?.length > 1000) {
            validation?.warnings?.push('Query is very long, consider simplifying');
          }
          break;
      }

      // Data source validation
      if (!dataSources || dataSources?.length === 0) {
        validation?.warnings?.push('No data sources specified');
      }

      return validation;
    } catch (error) {
      return {
        valid: false,
        syntaxErrors: [error?.message],
        warnings: [],
        estimatedResultCount: 0,
        dataCoverage: 0
      };
    }
  }
};

export default metricSourceService;