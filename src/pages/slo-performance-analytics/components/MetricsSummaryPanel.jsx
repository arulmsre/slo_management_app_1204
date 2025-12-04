import React from 'react';
import Icon from '../../../components/AppIcon';

const MetricsSummaryPanel = ({ metricsData }) => {
  const summaryCards = [
    {
      title: 'Average Compliance',
      value: metricsData?.averageCompliance,
      unit: '%',
      trend: metricsData?.complianceTrend,
      icon: 'Target',
      color: 'text-success',
      bgColor: 'bg-success/10'
    },
    {
      title: 'Error Budget Utilization',
      value: metricsData?.errorBudgetUtilization,
      unit: '%',
      trend: metricsData?.budgetTrend,
      icon: 'TrendingDown',
      color: 'text-warning',
      bgColor: 'bg-warning/10'
    },
    {
      title: 'Violation Frequency',
      value: metricsData?.violationFrequency,
      unit: '/week',
      trend: metricsData?.violationTrend,
      icon: 'AlertTriangle',
      color: 'text-error',
      bgColor: 'bg-error/10'
    },
    {
      title: 'Active SLOs',
      value: metricsData?.activeSLOs,
      unit: '',
      trend: metricsData?.sloTrend,
      icon: 'Activity',
      color: 'text-primary',
      bgColor: 'bg-primary/10'
    }
  ];

  const getTrendIcon = (trend) => {
    if (trend > 0) return 'TrendingUp';
    if (trend < 0) return 'TrendingDown';
    return 'Minus';
  };

  const getTrendColor = (trend, isPositiveGood = true) => {
    if (trend === 0) return 'text-muted-foreground';
    if (isPositiveGood) {
      return trend > 0 ? 'text-success' : 'text-error';
    } else {
      return trend > 0 ? 'text-error' : 'text-success';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
      {summaryCards?.map((card, index) => (
        <div key={index} className="bg-card border border-border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className={`p-3 rounded-lg ${card?.bgColor}`}>
              <Icon name={card?.icon} size={24} className={card?.color} />
            </div>
            <div className="flex items-center space-x-1">
              <Icon 
                name={getTrendIcon(card?.trend)} 
                size={16} 
                className={getTrendColor(card?.trend, index !== 1 && index !== 2)}
              />
              <span className={`text-sm font-medium ${getTrendColor(card?.trend, index !== 1 && index !== 2)}`}>
                {Math.abs(card?.trend)}%
              </span>
            </div>
          </div>
          
          <div>
            <div className="flex items-baseline space-x-1 mb-1">
              <span className="text-2xl font-bold text-foreground">
                {card?.value}
              </span>
              <span className="text-sm text-muted-foreground">
                {card?.unit}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              {card?.title}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default MetricsSummaryPanel;