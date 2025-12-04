import React, { useState, useEffect } from 'react';
import Icon from '../../../components/ui/Icon';
import { supabase } from '../../../lib/supabase';

const SLOStats = ({ selectedApplication, className = "" }) => {
  const [stats, setStats] = useState({
    total: 0,
    healthy: 0,
    warning: 0,
    critical: 0,
    inactive: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch stats from slo_calculated_metrics table when selectedApplication changes
  useEffect(() => {
    fetchStatsFromDatabase();
  }, [selectedApplication]);

  const fetchStatsFromDatabase = async () => {
    try {
      setLoading(true);
      setError(null);

      // Build query based on whether an application is selected
      let query = supabase?.from('slo_calculated_metrics')?.select('slo_health_status, slo_id, application_name');

      // Filter by application name if provided
      if (selectedApplication && selectedApplication !== '') {
        query = query?.eq('application_name', selectedApplication);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) {
        console.error('Error fetching SLO stats:', fetchError);
        setError(fetchError?.message);
        return;
      }

      // Calculate stats from slo_calculated_metrics
      // Get unique SLO IDs to avoid double-counting
      const uniqueSlos = [...new Set(data?.map(item => item?.slo_id))] || [];
      
      // For each unique SLO, get the latest health status
      const latestHealthStatuses = uniqueSlos?.map(sloId => {
        const sloRecords = data?.filter(item => item?.slo_id === sloId);
        // Return the most recent record (assuming data is ordered by created_at desc)
        return sloRecords?.[0]?.slo_health_status;
      });

      const calculatedStats = {
        total: uniqueSlos?.length,
        healthy: latestHealthStatuses?.filter(status => status?.toLowerCase() === 'healthy')?.length,
        warning: latestHealthStatuses?.filter(status => status?.toLowerCase() === 'warning')?.length,
        critical: latestHealthStatuses?.filter(status => status?.toLowerCase() === 'critical')?.length,
        inactive: 0 // Inactive is not tracked in slo_calculated_metrics, default to 0
      };

      setStats(calculatedStats);
    } catch (err) {
      console.error('Failed to fetch SLO stats:', err);
      setError(err?.message || 'Failed to load stats');
    } finally {
      setLoading(false);
    }
  };

  const statItems = [
    {
      label: 'Total SLOs',
      value: stats?.total,
      icon: 'Target',
      color: 'text-foreground',
      bgColor: 'bg-muted'
    },
    {
      label: 'Healthy',
      value: stats?.healthy,
      icon: 'CheckCircle',
      color: 'text-success',
      bgColor: 'bg-success/10'
    },
    {
      label: 'Warning',
      value: stats?.warning,
      icon: 'AlertTriangle',
      color: 'text-warning',
      bgColor: 'bg-warning/10'
    },
    {
      label: 'Critical',
      value: stats?.critical,
      icon: 'AlertCircle',
      color: 'text-error',
      bgColor: 'bg-error/10'
    },
    {
      label: 'Inactive',
      value: stats?.inactive,
      icon: 'Pause',
      color: 'text-muted-foreground',
      bgColor: 'bg-muted'
    }
  ];

  const getPercentage = (value) => {
    return stats?.total > 0 ? ((value / stats?.total) * 100)?.toFixed(1) : '0';
  };

  // Show loading state
  if (loading) {
    return (
      <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-6 ${className}`}>
        {statItems?.map((item) => (
          <div key={item?.label} className="bg-card border border-border rounded-lg p-4 lg:p-6 animate-pulse">
            <div className="h-10 bg-muted rounded mb-3"></div>
            <div className="h-8 bg-muted rounded mb-2"></div>
            <div className="h-4 bg-muted rounded"></div>
          </div>
        ))}
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className={`bg-error/10 border border-error/20 rounded-lg p-4 ${className}`}>
        <p className="text-error text-sm">Failed to load SLO statistics: {error}</p>
      </div>
    );
  }

  return (
    <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-6 ${className}`}>
      {statItems?.map((item) => (
        <div key={item?.label} className="bg-card border border-border rounded-lg p-4 lg:p-6 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className={`flex items-center justify-center w-10 h-10 lg:w-12 lg:h-12 rounded-xl ${item?.bgColor}`}>
              <Icon name={item?.icon} size={20} className={item?.color} />
            </div>
            <div className="text-right">
              <span className="text-xs lg:text-sm text-muted-foreground font-medium">
                {getPercentage(item?.value)}%
              </span>
              <div className="w-8 lg:w-10 h-1 bg-muted rounded-full mt-1">
                <div 
                  className={`h-1 rounded-full ${item?.color?.includes('success') ? 'bg-success' : 
                    item?.color?.includes('warning') ? 'bg-warning' : 
                    item?.color?.includes('error') ? 'bg-error' : 'bg-muted-foreground'}`}
                  style={{ width: `${getPercentage(item?.value)}%` }}
                />
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-2xl lg:text-3xl font-bold text-foreground">
              {item?.value}
            </p>
            <p className="text-sm lg:text-base text-muted-foreground font-medium">
              {item?.label}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default SLOStats;