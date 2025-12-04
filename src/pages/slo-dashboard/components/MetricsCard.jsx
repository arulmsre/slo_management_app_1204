import React from 'react';
import Icon from '../../../components/AppIcon';

const MetricsCard = ({ title, value, subtitle, icon, trend, status = 'default', onClick }) => {
  const getStatusStyles = () => {
    switch (status) {
      case 'success':
        return 'border-l-4 border-l-success bg-success/5';
      case 'warning':
        return 'border-l-4 border-l-warning bg-warning/5';
      case 'error':
        return 'border-l-4 border-l-error bg-error/5';
      default:
        return 'border-l-4 border-l-primary bg-primary/5';
    }
  };

  const getTrendColor = () => {
    if (!trend) return 'text-muted-foreground';
    return trend?.direction === 'up' ? (trend?.isPositive ?'text-success' : 'text-error')
      : (trend?.isPositive ? 'text-error' : 'text-success');
  };

  return (
    <div 
      className={`bg-card rounded-lg p-6 shadow-elevation-1 hover:shadow-elevation-2 transition-smooth cursor-pointer ${getStatusStyles()}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <Icon name={icon} size={20} className="text-muted-foreground" />
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              {title}
            </h3>
          </div>
          
          <div className="space-y-1">
            <div className="text-2xl font-bold text-foreground">
              {value}
            </div>
            {subtitle && (
              <div className="text-sm text-muted-foreground">
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {trend && (
          <div className={`flex items-center space-x-1 text-sm font-medium ${getTrendColor()}`}>
            <Icon 
              name={trend?.direction === 'up' ? 'TrendingUp' : 'TrendingDown'} 
              size={16} 
            />
            <span>{trend?.value}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default MetricsCard;