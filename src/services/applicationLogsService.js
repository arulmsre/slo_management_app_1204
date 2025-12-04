import { supabase } from '../lib/supabase';

const applicationLogsService = {
  // Get all logs with filtering options
  async getAll(filters = {}) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    let query = supabase?.from('dummy_application_logs')?.select('*')?.order('Timestamp', { ascending: false });

    // Apply filters
    if (filters?.serviceName) {
      query = query?.eq('ServiceName', filters?.serviceName);
    }
    if (filters?.applicationName) {
      query = query?.eq('ApplicationName', filters?.applicationName);
    }
    if (filters?.startDate) {
      query = query?.gte('Timestamp', filters?.startDate);
    }
    if (filters?.endDate) {
      query = query?.lte('Timestamp', filters?.endDate);
    }
    if (filters?.limit) {
      query = query?.limit(filters?.limit);
    }

    const { data, error } = await query;
    if (error) throw error;

    // Convert PascalCase to camelCase for consistent API
    return data?.map(row => ({
      id: row?.id,
      timestamp: row?.Timestamp,
      serviceName: row?.ServiceName,
      applicationName: row?.ApplicationName,
      requestUrl: row?.RequestURL,
      responseCode: row?.ResponseCode,
      durationMs: row?.DurationMs
    }));
  },

  // Create a new log entry
  async create(logData) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase?.from('dummy_application_logs')?.insert({
        Timestamp: logData?.timestamp || new Date()?.toISOString(),
        ServiceName: logData?.serviceName,
        ApplicationName: logData?.applicationName,
        RequestURL: logData?.requestUrl,
        ResponseCode: logData?.responseCode,
        DurationMs: logData?.durationMs
      })?.select()?.single();

    if (error) throw error;

    // Convert back to camelCase
    return {
      id: data?.id,
      timestamp: data?.Timestamp,
      serviceName: data?.ServiceName,
      applicationName: data?.ApplicationName,
      requestUrl: data?.RequestURL,
      responseCode: data?.ResponseCode,
      durationMs: data?.DurationMs
    };
  },

  // Get SLO metrics for an application
  async getSLOMetrics(applicationName, timeWindow = '1 hour') {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const [successRateResult, errorRateResult, avgResponseTimeResult] = await Promise.all([
      supabase?.rpc('calculate_slo_success_rate', { 
        app_identifier: applicationName, 
        time_window: timeWindow 
      }),
      supabase?.rpc('calculate_error_rate', { 
        app_identifier: applicationName, 
        time_window: timeWindow 
      }),
      supabase?.rpc('calculate_avg_response_time', { 
        app_identifier: applicationName, 
        time_window: timeWindow 
      })
    ]);

    if (successRateResult?.error) throw successRateResult?.error;
    if (errorRateResult?.error) throw errorRateResult?.error;
    if (avgResponseTimeResult?.error) throw avgResponseTimeResult?.error;

    return {
      successRate: parseFloat(successRateResult?.data) || 0,
      errorRate: parseFloat(errorRateResult?.data) || 0,
      avgResponseTime: parseFloat(avgResponseTimeResult?.data) || 0,
      timeWindow: timeWindow
    };
  },

  // Get log statistics
  async getLogStatistics(applicationName, timeWindow = '24 hours') {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const startTime = new Date();
    startTime?.setHours(startTime?.getHours() - parseInt(timeWindow));

    const { data, error } = await supabase?.from('dummy_application_logs')?.select('ResponseCode, ServiceName')?.eq('ApplicationName', applicationName)?.gte('Timestamp', startTime?.toISOString());

    if (error) throw error;

    // Calculate statistics
    const stats = {
      total: data?.length,
      byResponseCode: {},
      byService: {}
    };

    data?.forEach(log => {
      // Count by response code
      stats.byResponseCode[log.ResponseCode] = (stats?.byResponseCode?.[log?.ResponseCode] || 0) + 1;
      // Count by service
      stats.byService[log.ServiceName] = (stats?.byService?.[log?.ServiceName] || 0) + 1;
    });

    return stats;
  },

  // Delete log entry
  async delete(logId) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    const { error } = await supabase?.from('dummy_application_logs')?.delete()?.eq('id', logId);

    if (error) throw error;
    return true;
  },

  // Bulk delete logs by criteria
  async bulkDelete(criteria) {
    const { data: { user } } = await supabase?.auth?.getUser();
    if (!user) throw new Error('Not authenticated');

    let query = supabase?.from('dummy_application_logs')?.delete();

    if (criteria?.applicationName) {
      query = query?.eq('ApplicationName', criteria?.applicationName);
    }
    if (criteria?.beforeDate) {
      query = query?.lt('Timestamp', criteria?.beforeDate);
    }
    if (criteria?.serviceName) {
      query = query?.eq('ServiceName', criteria?.serviceName);
    }

    const { error } = await query;
    if (error) throw error;
    return true;
  },

  // Add SLO calculation methods using existing database functions
  async calculateSLOSuccessRate(applicationName, timeWindow = '1h') {
    try {
      const { data, error } = await supabase?.rpc('calculate_slo_success_rate', {
        app_identifier: applicationName,
        time_window: `${timeWindow}::interval`
      });

      if (error) throw error;
      return {
        metric: 'success_rate',
        value: data || 0,
        unit: '%',
        timeWindow,
        calculatedAt: new Date()?.toISOString()
      };
    } catch (error) {
      console.error('Error calculating SLO success rate:', error);
      throw error;
    }
  },

  async calculateSLOErrorRate(applicationName, timeWindow = '1h') {
    try {
      const { data, error } = await supabase?.rpc('calculate_error_rate', {
        app_identifier: applicationName,
        time_window: `${timeWindow}::interval`
      });

      if (error) throw error;
      return {
        metric: 'error_rate',
        value: data || 0,
        unit: '%',
        timeWindow,
        calculatedAt: new Date()?.toISOString()
      };
    } catch (error) {
      console.error('Error calculating SLO error rate:', error);
      throw error;
    }
  },

  async calculateSLOAvgResponseTime(applicationName, timeWindow = '1h') {
    try {
      const { data, error } = await supabase?.rpc('calculate_avg_response_time', {
        app_identifier: applicationName,
        time_window: `${timeWindow}::interval`
      });

      if (error) throw error;
      return {
        metric: 'avg_response_time',
        value: data || 0,
        unit: 'ms',
        timeWindow,
        calculatedAt: new Date()?.toISOString()
      };
    } catch (error) {
      console.error('Error calculating SLO average response time:', error);
      throw error;
    }
  },

  async calculateAllSLOMetrics(applicationName, timeWindow = '1h') {
    try {
      const [successRate, errorRate, avgResponseTime] = await Promise.all([
        this.calculateSLOSuccessRate(applicationName, timeWindow),
        this.calculateSLOErrorRate(applicationName, timeWindow),
        this.calculateSLOAvgResponseTime(applicationName, timeWindow)
      ]);

      return {
        applicationName,
        timeWindow,
        calculatedAt: new Date()?.toISOString(),
        metrics: {
          successRate,
          errorRate,
          avgResponseTime
        },
        summary: {
          totalRequests: successRate?.value > 0 ? 'Available in logs' : 'No data',
          healthStatus: this.calculateHealthStatus(successRate?.value, errorRate?.value),
          sloCompliance: this.calculateSLOCompliance(successRate?.value, 95.0) // Default 95% target
        }
      };
    } catch (error) {
      console.error('Error calculating all SLO metrics:', error);
      throw error;
    }
  },

  calculateHealthStatus(successRate, errorRate) {
    if (successRate >= 99.0 && errorRate <= 1.0) return 'excellent';
    if (successRate >= 95.0 && errorRate <= 5.0) return 'good';
    if (successRate >= 90.0 && errorRate <= 10.0) return 'warning';
    return 'critical';
  },

  calculateSLOCompliance(actualValue, targetValue) {
    const compliance = (actualValue / targetValue) * 100;
    return {
      percentage: Math.min(compliance, 100),
      status: actualValue >= targetValue ? 'compliant' : 'breach',
      gap: targetValue - actualValue
    };
  },

  // Enhanced log statistics for SLO insights
  async getSLOInsights(applicationName, timeWindow = '24h') {
    try {
      const { data: { user } } = await supabase?.auth?.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        ?.from('dummy_application_logs')
        ?.select(`
          ResponseCode,
          DurationMs,
          Timestamp,
          RequestURL,
          ServiceName
        `)
        ?.eq('ApplicationName', applicationName)
        ?.gte('Timestamp', new Date(Date.now() - this.parseTimeWindow(timeWindow))?.toISOString())
        ?.order('Timestamp', { ascending: false });

      if (error) throw error;

      // Process data for SLO insights
      const insights = this.processSLOInsights(data || []);
      const sloMetrics = await this.calculateAllSLOMetrics(applicationName, timeWindow);

      return {
        ...sloMetrics,
        insights,
        recommendations: this.generateSLORecommendations(insights, sloMetrics?.metrics)
      };
    } catch (error) {
      console.error('Error getting SLO insights:', error);
      throw error;
    }
  },

  processSLOInsights(logs) {
    if (!logs?.length) return null;

    const totalLogs = logs?.length;
    const errorLogs = logs?.filter(log => log?.ResponseCode >= 500);
    const successfulRequests = logs?.filter(log => 
      log?.ResponseCode >= 200 && log?.ResponseCode < 300
    );

    const endpointStats = logs?.reduce((acc, log) => {
      if (!log?.RequestURL) return acc;
      
      if (!acc?.[log?.RequestURL]) {
        acc[log.RequestURL] = { total: 0, errors: 0, avgResponseTime: 0, responseTimes: [] };
      }
      
      acc[log.RequestURL].total++;
      if (log?.ResponseCode >= 500) {
        acc[log.RequestURL].errors++;
      }
      if (log?.DurationMs) {
        acc?.[log?.RequestURL]?.responseTimes?.push(log?.DurationMs);
      }
      
      return acc;
    }, {});

    // Calculate average response times for each endpoint
    Object.keys(endpointStats)?.forEach(endpoint => {
      const times = endpointStats?.[endpoint]?.responseTimes;
      if (times?.length > 0) {
        endpointStats[endpoint].avgResponseTime = 
          times?.reduce((sum, time) => sum + time, 0) / times?.length;
      }
    });

    return {
      totalLogs,
      errorCount: errorLogs?.length,
      successCount: successfulRequests?.length,
      errorRate: (errorLogs?.length / totalLogs) * 100,
      successRate: (successfulRequests?.length / totalLogs) * 100,
      endpointStats,
      timeRange: {
        earliest: logs?.[logs?.length - 1]?.Timestamp,
        latest: logs?.[0]?.Timestamp
      }
    };
  },

  generateSLORecommendations(insights, metrics) {
    const recommendations = [];

    // Success rate recommendations
    if (metrics?.successRate?.value < 95) {
      recommendations?.push({
        type: 'success_rate',
        severity: 'high',
        message: `Success rate (${metrics?.successRate?.value?.toFixed(2)}%) is below recommended 95%`,
        action: 'Investigate failing endpoints and implement error handling improvements'
      });
    }

    // Error rate recommendations
    if (metrics?.errorRate?.value > 5) {
      recommendations?.push({
        type: 'error_rate',
        severity: 'high',
        message: `Error rate (${metrics?.errorRate?.value?.toFixed(2)}%) exceeds recommended 5%`,
        action: 'Review error logs and implement better error prevention measures'
      });
    }

    // Response time recommendations
    if (metrics?.avgResponseTime?.value > 1000) {
      recommendations?.push({
        type: 'response_time',
        severity: 'medium',
        message: `Average response time (${metrics?.avgResponseTime?.value?.toFixed(0)}ms) is above 1 second`,
        action: 'Optimize slow endpoints and consider caching strategies'
      });
    }

    // Endpoint-specific recommendations
    if (insights?.endpointStats) {
      Object.entries(insights?.endpointStats)?.forEach(([endpoint, stats]) => {
        const endpointErrorRate = (stats?.errors / stats?.total) * 100;
        if (endpointErrorRate > 10) {
          recommendations?.push({
            type: 'endpoint_specific',
            severity: 'medium',
            message: `Endpoint ${endpoint} has high error rate (${endpointErrorRate?.toFixed(1)}%)`,
            action: `Focus on improving reliability for ${endpoint}`
          });
        }
      });
    }

    return recommendations;
  },

  parseTimeWindow(timeWindow) {
    const value = parseInt(timeWindow);
    const unit = timeWindow?.replace(value?.toString(), '');
    
    switch (unit) {
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      case 'm': return value * 60 * 1000;
      case 's': return value * 1000;
      default: return 60 * 60 * 1000; // Default 1 hour
    }
  }
};

export default applicationLogsService;