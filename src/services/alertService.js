import { supabase } from '../lib/supabase';

// Helper function to convert camelCase to snake_case
const toSnakeCase = (obj) => {
  const converted = {};
  for (const [key, value] of Object.entries(obj)) {
    const snakeKey = key?.replace(/[A-Z]/g, letter => `_${letter?.toLowerCase()}`);
    converted[snakeKey] = value;
  }
  return converted;
};

// Helper function to convert snake_case to camelCase
const toCamelCase = (obj) => {
  const converted = {};
  for (const [key, value] of Object.entries(obj)) {
    const camelKey = key?.replace(/_([a-z])/g, (match, letter) => letter?.toUpperCase());
    converted[camelKey] = value;
  }
  return converted;
};

export const alertService = {
  // Get all alerts for current user
  async getAll(filters = {}) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    let query = supabase?.from('alerts')?.select(`
        *,
        slos!inner (
          id, name, application, user_id, target_percentage, warning_percentage, status
        )
      `)?.eq('slos.user_id', user?.id);

    // Apply filters
    if (filters?.status && filters?.status !== 'all') {
      query = query?.eq('alert_status', filters?.status);
    }

    if (filters?.priority && filters?.priority !== 'all') {
      query = query?.eq('alert_priority', filters?.priority);
    }

    if (filters?.application && filters?.application !== 'all') {
      query = query?.eq('application_name', filters?.application);
    }

    if (filters?.sloId) {
      query = query?.eq('slo_id', filters?.sloId);
    }

    if (filters?.search && filters?.search?.trim()) {
      query = query?.or(`alert_name.ilike.%${filters?.search}%,alert_message.ilike.%${filters?.search}%,application_name.ilike.%${filters?.search}%`);
    }

    query = query?.order('triggered_at', { ascending: false });

    const { data, error } = await query;

    if (error) throw error;
    
    return data?.map(alert => ({
      ...toCamelCase(alert),
      slo: alert?.slos ? toCamelCase(alert?.slos) : null
    })) || [];
  },

  // Get alert by ID
  async getById(id) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase?.from('alerts')?.select(`
        *,
        slos!inner (
          id, name, application, user_id, target_percentage, warning_percentage, 
          status, metric_source, evaluation_window, alerting_enabled
        )
      `)?.eq('id', id)?.eq('slos.user_id', user?.id)?.single();

    if (error) {
      if (error?.code === 'PGRST116') {
        throw new Error('Alert not found');
      }
      throw error;
    }

    return {
      ...toCamelCase(data),
      slo: data?.slos ? toCamelCase(data?.slos) : null
    };
  },

  // Resolve an alert
  async resolve(alertId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      ?.from('alerts')
      ?.update({
        alert_status: 'resolved',
        resolved_at: new Date()?.toISOString(),
        resolved_by: user?.id,
        updated_at: new Date()?.toISOString()
      })
      ?.eq('id', alertId)
      ?.select(`
        *,
        slos!inner (id, name, application, user_id)
      `)
      ?.eq('slos.user_id', user?.id)
      ?.single();

    if (error) throw error;

    return {
      ...toCamelCase(data),
      slo: data?.slos ? toCamelCase(data?.slos) : null
    };
  },

  // Acknowledge an alert
  async acknowledge(alertId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      ?.from('alerts')
      ?.update({
        alert_status: 'acknowledged',
        acknowledged_at: new Date()?.toISOString(),
        acknowledged_by: user?.id,
        updated_at: new Date()?.toISOString()
      })
      ?.eq('id', alertId)
      ?.select(`
        *,
        slos!inner (id, name, application, user_id)
      `)
      ?.eq('slos.user_id', user?.id)
      ?.single();

    if (error) throw error;

    return {
      ...toCamelCase(data),
      slo: data?.slos ? toCamelCase(data?.slos) : null
    };
  },

  // Suppress an alert
  async suppress(alertId, suppressionReason = 'Manually suppressed by user') {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      ?.from('alerts')
      ?.update({
        alert_status: 'suppressed',
        updated_at: new Date()?.toISOString(),
        metadata: supabase?.raw(`
          COALESCE(metadata, '{}'::jsonb) || '{"suppression_reason": "${suppressionReason}", "suppressed_by": "${user?.id}", "suppressed_at": "${new Date()?.toISOString()}"}'::jsonb
        `)
      })
      ?.eq('id', alertId)
      ?.select(`
        *,
        slos!inner (id, name, application, user_id)
      `)
      ?.eq('slos.user_id', user?.id)
      ?.single();

    if (error) throw error;

    return {
      ...toCamelCase(data),
      slo: data?.slos ? toCamelCase(data?.slos) : null
    };
  },

  // Bulk operations
  async bulkResolve(alertIds) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    if (!alertIds || alertIds?.length === 0) {
      throw new Error('No alert IDs provided');
    }

    const { data, error } = await supabase
      ?.from('alerts')
      ?.update({
        alert_status: 'resolved',
        resolved_at: new Date()?.toISOString(),
        resolved_by: user?.id,
        updated_at: new Date()?.toISOString()
      })
      ?.in('id', alertIds)
      ?.select(`
        *,
        slos!inner (id, name, application, user_id)
      `)
      ?.eq('slos.user_id', user?.id);

    if (error) throw error;

    return data?.map(alert => ({
      ...toCamelCase(alert),
      slo: alert?.slos ? toCamelCase(alert?.slos) : null
    })) || [];
  },

  async bulkAcknowledge(alertIds) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    if (!alertIds || alertIds?.length === 0) {
      throw new Error('No alert IDs provided');
    }

    const { data, error } = await supabase
      ?.from('alerts')
      ?.update({
        alert_status: 'acknowledged',
        acknowledged_at: new Date()?.toISOString(),
        acknowledged_by: user?.id,
        updated_at: new Date()?.toISOString()
      })
      ?.in('id', alertIds)
      ?.select(`
        *,
        slos!inner (id, name, application, user_id)
      `)
      ?.eq('slos.user_id', user?.id);

    if (error) throw error;

    return data?.map(alert => ({
      ...toCamelCase(alert),
      slo: alert?.slos ? toCamelCase(alert?.slos) : null
    })) || [];
  },

  // Get alert statistics
  async getStats(filters = {}) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    let query = supabase?.from('alerts')?.select(`
        alert_status, alert_priority, application_name, triggered_at,
        slos!inner (user_id)
      `)?.eq('slos.user_id', user?.id);

    // Apply application filter if provided
    if (filters?.application && filters?.application !== 'all') {
      query = query?.eq('application_name', filters?.application);
    }

    const { data, error } = await query;

    if (error) throw error;

    // Calculate time-based stats
    const now = new Date();
    const last24Hours = new Date(now?.getTime() - 24 * 60 * 60 * 1000);
    const last7Days = new Date(now?.getTime() - 7 * 24 * 60 * 60 * 1000);

    const stats = {
      total: data?.length,
      active: data?.filter(alert => alert?.alert_status === 'active')?.length,
      acknowledged: data?.filter(alert => alert?.alert_status === 'acknowledged')?.length,
      resolved: data?.filter(alert => alert?.alert_status === 'resolved')?.length,
      suppressed: data?.filter(alert => alert?.alert_status === 'suppressed')?.length,
      critical: data?.filter(alert => alert?.alert_priority === 'critical')?.length,
      high: data?.filter(alert => alert?.alert_priority === 'high')?.length,
      medium: data?.filter(alert => alert?.alert_priority === 'medium')?.length,
      low: data?.filter(alert => alert?.alert_priority === 'low')?.length,
      last24Hours: data?.filter(alert => new Date(alert?.triggered_at) >= last24Hours)?.length,
      last7Days: data?.filter(alert => new Date(alert?.triggered_at) >= last7Days)?.length
    };

    return stats;
  },

  // Create manual alert
  async create(alertData) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // Validate required fields
    if (!alertData?.sloId) {
      throw new Error('SLO ID is required');
    }
    if (!alertData?.alertName) {
      throw new Error('Alert name is required');
    }
    if (!alertData?.alertMessage) {
      throw new Error('Alert message is required');
    }

    // Verify SLO ownership
    const { data: sloData, error: sloError } = await supabase
      ?.from('slos')
      ?.select('id, name, application, user_id')
      ?.eq('id', alertData?.sloId)
      ?.eq('user_id', user?.id)
      ?.single();

    if (sloError || !sloData) {
      throw new Error('SLO not found or access denied');
    }

    const alertPayload = {
      slo_id: alertData?.sloId,
      alert_name: alertData?.alertName,
      alert_message: alertData?.alertMessage,
      alert_priority: alertData?.alertPriority || 'medium',
      alert_status: 'active',
      application_name: sloData?.application,
      trigger_condition: alertData?.triggerCondition || 'manual_alert',
      trigger_threshold: alertData?.triggerThreshold || null,
      current_value: alertData?.currentValue || null,
      error_budget_impact: alertData?.errorBudgetImpact || 0,
      escalation_level: alertData?.escalationLevel || 1,
      notification_channels: alertData?.notificationChannels || [],
      created_by: user?.id,
      tags: alertData?.tags || ['manual'],
      metadata: alertData?.metadata || {}
    };

    const { data, error } = await supabase
      ?.from('alerts')
      ?.insert([alertPayload])
      ?.select(`
        *,
        slos!inner (id, name, application, user_id)
      `)
      ?.single();

    if (error) throw error;

    return {
      ...toCamelCase(data),
      slo: data?.slos ? toCamelCase(data?.slos) : null
    };
  },

  // Delete alert (only for manual alerts)
  async delete(alertId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    // Only allow deletion of manual alerts or resolved alerts
    const { data, error } = await supabase
      ?.from('alerts')
      ?.delete()
      ?.eq('id', alertId)
      ?.eq('created_by', user?.id)
      ?.or('trigger_condition.eq.manual_alert,alert_status.eq.resolved')
      ?.select()
      ?.single();

    if (error) {
      if (error?.code === 'PGRST116') {
        throw new Error('Alert not found or cannot be deleted');
      }
      throw error;
    }

    return toCamelCase(data);
  },

  // Get teams from assigned_team field in alerts for current user
  async getTeams() {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      ?.from('alerts')
      ?.select(`
        assigned_team,
        slos!inner (user_id)
      `)
      ?.eq('slos.user_id', user?.id)
      ?.not('assigned_team', 'is', null);

    if (error) throw error;

    // Extract unique team names and format them
    const uniqueTeams = [...new Set(data
      ?.map(alert => alert?.assigned_team)
      ?.filter(team => team && team?.trim() !== '')
    )];

    // Return teams in the expected format for the dropdown
    return uniqueTeams?.map(team => ({
      id: team,
      name: team,
      value: team
    })) || [];
  }
};