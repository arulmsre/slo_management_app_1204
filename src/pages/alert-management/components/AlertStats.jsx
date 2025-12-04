import React from 'react';
import Icon from '../../../components/AppIcon';

const AlertStats = ({ stats, isLoading, className }) => {
  const statsItems = [
    {
      title: "Total Alerts",
      value: stats?.total || 0,
      subtitle: "All time",
      icon: "Bell",
      color: "text-foreground"
    },
    {
      title: "Active Alerts",
      value: stats?.active || 0,
      subtitle: "Requiring attention",
      icon: "AlertTriangle",
      color: "text-error"
    },
    {
      title: "Acknowledged",
      value: stats?.acknowledged || 0,
      subtitle: "Being handled",
      icon: "Clock",
      color: "text-warning"
    },
    {
      title: "Resolved",
      value: stats?.resolved || 0,
      subtitle: "Completed",
      icon: "CheckCircle",
      color: "text-success"
    }
  ];

  const priorityStats = [
    {
      label: "Critical",
      count: stats?.critical || 0,
      color: "text-error bg-error/10"
    },
    {
      label: "High",
      count: stats?.high || 0,
      color: "text-warning bg-warning/10"
    },
    {
      label: "Medium",
      count: stats?.medium || 0,
      color: "text-info bg-info/10"
    },
    {
      label: "Low",
      count: stats?.low || 0,
      color: "text-muted-foreground bg-muted/10"
    }
  ];

  if (isLoading) {
    return (
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 ${className}`}>
        {Array.from({ length: 4 })?.map((_, index) => (
          <div key={index} className="bg-card border border-border rounded-lg p-4 lg:p-6">
            <div className="animate-pulse">
              <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
              <div className="h-8 bg-muted rounded w-1/2 mb-2"></div>
              <div className="h-3 bg-muted rounded w-full"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={className}>
      {/* Enhanced desktop-optimized main stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-8">
        {statsItems?.map((item, index) => (
          <div key={index} className="bg-card border border-border rounded-lg p-4 lg:p-6 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-2 lg:p-3 rounded-lg bg-muted/50 ${item?.color}`}>
                <Icon name={item?.icon} size={24} />
              </div>
              <div className="text-right">
                <div className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
                  {item?.subtitle}
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-muted-foreground">{item?.title}</h3>
              <p className="text-2xl lg:text-3xl font-bold text-foreground">{item?.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop-optimized priority and metrics section */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 lg:gap-8">
        {/* Priority Breakdown - spans 2 columns on desktop */}
        <div className="xl:col-span-2 bg-card border border-border rounded-lg p-6 lg:p-8">
          <h3 className="text-lg lg:text-xl font-semibold text-foreground mb-6">Alert Priority Breakdown</h3>
          
          {/* Enhanced desktop priority grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
            {priorityStats?.map((priority, index) => (
              <div key={index} className="text-center p-4 rounded-lg bg-muted/25 hover:bg-muted/40 transition-colors">
                <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium mb-3 ${priority?.color}`}>
                  {priority?.label}
                </div>
                <div className="text-2xl lg:text-3xl font-bold text-foreground mb-1">{priority?.count}</div>
                <div className="text-sm text-muted-foreground">alerts</div>
              </div>
            ))}
          </div>

          {/* Priority distribution chart placeholder */}
          <div className="mt-8 p-6 bg-muted/10 rounded-lg border-2 border-dashed border-muted">
            <div className="text-center">
              <Icon name="BarChart3" size={32} className="mx-auto text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">Priority Distribution Chart</p>
              <p className="text-xs text-muted-foreground">Visual representation coming soon</p>
            </div>
          </div>
        </div>

        {/* Key metrics sidebar */}
        <div className="xl:col-span-1 space-y-6">
          {/* Today's activity */}
          <div className="bg-card border border-border rounded-lg p-6">
            <h4 className="text-base font-semibold text-foreground mb-4">Today's Activity</h4>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-lg bg-info/10 text-info">
                    <Icon name="TrendingUp" size={16} />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-foreground">Triggered</div>
                    <div className="text-xs text-muted-foreground">New alerts</div>
                  </div>
                </div>
                <div className="text-xl font-bold text-foreground">{stats?.triggeredToday || 0}</div>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-lg bg-success/10 text-success">
                    <Icon name="CheckCircle" size={16} />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-foreground">Resolved</div>
                    <div className="text-xs text-muted-foreground">Today</div>
                  </div>
                </div>
                <div className="text-xl font-bold text-foreground">{stats?.resolvedToday || 0}</div>
              </div>
            </div>
          </div>

          {/* Performance metrics */}
          <div className="bg-card border border-border rounded-lg p-6">
            <h4 className="text-base font-semibold text-foreground mb-4">Performance</h4>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-foreground">Resolution Rate</span>
                  <span className="text-sm font-bold text-foreground">
                    {stats?.total > 0 ? `${Math.round((stats?.resolved / stats?.total) * 100)}%` : '0%'}
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div 
                    className="bg-success h-2 rounded-full transition-all duration-300" 
                    style={{ width: stats?.total > 0 ? `${Math.round((stats?.resolved / stats?.total) * 100)}%` : '0%' }}
                  ></div>
                </div>
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-foreground">Response Time</span>
                  <span className="text-sm font-bold text-foreground">
                    {stats?.avgResponseTime || '< 1m'}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">Average acknowledgment time</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AlertStats;