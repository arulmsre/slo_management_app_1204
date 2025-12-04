import { supabase } from '../lib/supabase';

export const telemetryService = {
  // Data Sources Management
  async getDataSources() {
    const { data, error } = await supabase?.from('telemetry_data_sources')?.select(`
        *,
        ingestion_pipelines (
          id,
          name,
          status,
          last_run_at,
          success_count,
          error_count
        )
      `)?.order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async createDataSource(dataSource) {
    const { data: { user } } = await supabase?.auth?.getUser();
    
    const { data, error } = await supabase?.from('telemetry_data_sources')?.insert([{
        ...dataSource,
        user_id: user?.id
      }])?.select()?.single();

    if (error) throw error;
    return data;
  },

  async updateDataSource(id, updates) {
    const { data, error } = await supabase?.from('telemetry_data_sources')?.update(updates)?.eq('id', id)?.select()?.single();

    if (error) throw error;
    return data;
  },

  async deleteDataSource(id) {
    const { error } = await supabase?.from('telemetry_data_sources')?.delete()?.eq('id', id);

    if (error) throw error;
  },

  async testDataSourceConnection(dataSource) {
    try {
      // Simulate connection test based on protocol and endpoint
      const response = await fetch(`${dataSource?.endpoint_url}/health`, {
        method: 'GET',
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          ...(dataSource?.auth_method === 'api_key' && dataSource?.auth_credentials?.api_key ? {
            'Authorization': `Bearer ${dataSource?.auth_credentials?.api_key}`
          } : {})
        }
      });

      return {
        success: response?.ok,
        status: response?.status,
        latency: Date.now() - performance.now(),
        message: response?.ok ? 'Connection successful' : 'Connection failed'
      };
    } catch (error) {
      return {
        success: false,
        status: 0,
        latency: null,
        message: error?.message || 'Connection test failed'
      };
    }
  },

  // Ingestion Pipelines Management
  async getIngestionPipelines() {
    const { data, error } = await supabase?.from('ingestion_pipelines')?.select(`
        *,
        telemetry_data_sources (
          id,
          name,
          source_type,
          endpoint_url,
          status
        ),
        data_transformation_rules (
          id,
          rule_name,
          rule_type,
          is_active
        )
      `)?.order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async createIngestionPipeline(pipeline) {
    const { data: { user } } = await supabase?.auth?.getUser();
    
    const { data, error } = await supabase?.from('ingestion_pipelines')?.insert([{
        ...pipeline,
        user_id: user?.id
      }])?.select()?.single();

    if (error) throw error;
    return data;
  },

  async updatePipelineStatus(id, status) {
    const { data, error } = await supabase?.from('ingestion_pipelines')?.update({ 
        status,
        last_run_at: new Date()?.toISOString()
      })?.eq('id', id)?.select()?.single();

    if (error) throw error;
    return data;
  },

  // Metrics Data Management
  async getTelemetryMetrics(filters = {}) {
    let query = supabase?.from('telemetry_metrics')?.select(`
        *,
        telemetry_data_sources (
          name,
          source_type
        )
      `);

    if (filters?.dataSourceId) {
      query = query?.eq('data_source_id', filters?.dataSourceId);
    }

    if (filters?.metricName) {
      query = query?.eq('metric_name', filters?.metricName);
    }

    if (filters?.timeRange) {
      const { start, end } = filters?.timeRange;
      query = query?.gte('timestamp', start)?.lte('timestamp', end);
    }

    query = query?.order('timestamp', { ascending: false })?.limit(1000);

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async insertMetrics(metrics) {
    const { data, error } = await supabase?.from('telemetry_metrics')?.insert(metrics)?.select();

    if (error) throw error;
    return data;
  },

  // SLO Metric Definitions Management
  async getSLOMetricDefinitions() {
    const { data, error } = await supabase?.from('slo_metric_definitions')?.select('*')?.order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async createSLOMetricDefinition(definition) {
    const { data: { user } } = await supabase?.auth?.getUser();
    
    const { data, error } = await supabase?.from('slo_metric_definitions')?.insert([{
        ...definition,
        user_id: user?.id
      }])?.select()?.single();

    if (error) throw error;
    return data;
  },

  async updateSLOMetricDefinition(id, updates) {
    const { data, error } = await supabase?.from('slo_metric_definitions')?.update(updates)?.eq('id', id)?.select()?.single();

    if (error) throw error;
    return data;
  },

  async validateMetricQuery(query, dataSources) {
    try {
      // Simulate query validation
      const validation = {
        valid: true,
        syntax_errors: [],
        warnings: [],
        estimated_result_count: Math.floor(Math.random() * 1000) + 100,
        data_coverage: Math.random() * 0.3 + 0.7 // 70-100%
      };

      // Basic syntax validation
      if (!query?.trim()) {
        validation.valid = false;
        validation?.syntax_errors?.push('Query cannot be empty');
      }

      if (!dataSources || dataSources?.length === 0) {
        validation.valid = false;
        validation?.syntax_errors?.push('At least one data source must be specified');
      }

      return validation;
    } catch (error) {
      return {
        valid: false,
        syntax_errors: [error?.message],
        warnings: [],
        estimated_result_count: 0,
        data_coverage: 0
      };
    }
  },

  // Transformation Rules Management
  async getTransformationRules(pipelineId) {
    const { data, error } = await supabase?.from('data_transformation_rules')?.select('*')?.eq('pipeline_id', pipelineId)?.order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async createTransformationRule(rule) {
    const { data, error } = await supabase?.from('data_transformation_rules')?.insert([rule])?.select()?.single();

    if (error) throw error;
    return data;
  },

  // Real-time Data Streaming
  async subscribeToMetrics(callback, filters = {}) {
    const channel = supabase?.channel('telemetry_metrics_changes')?.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'telemetry_metrics',
          ...(filters?.dataSourceId && { filter: `data_source_id=eq.${filters?.dataSourceId}` })
        },
        callback
      )?.subscribe();

    return channel;
  },

  async unsubscribeFromMetrics(channel) {
    await supabase?.removeChannel(channel);
  },

  // Data Export and Backup
  async exportTelemetryData(filters = {}) {
    const { data, error } = await supabase?.from('telemetry_metrics')?.select(`
        *,
        telemetry_data_sources (
          name,
          source_type,
          endpoint_url
        )
      `)?.order('timestamp', { ascending: false });

    if (error) throw error;
    
    return {
      export_timestamp: new Date()?.toISOString(),
      total_records: data?.length,
      data: data
    };
  }
};