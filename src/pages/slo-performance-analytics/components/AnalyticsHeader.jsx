import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const AnalyticsHeader = ({ 
  selectedTimeRange, 
  onTimeRangeChange, 
  onExport, 
  onScheduleReport 
}) => {
  const timeRanges = [
    { value: '1h', label: '1 Hour' },
    { value: '24h', label: '24 Hours' },
    { value: '7d', label: '7 Days' },
    { value: '30d', label: '30 Days' },
    { value: '90d', label: '90 Days' },
    { value: 'custom', label: 'Custom Range' }
  ];

  return (
    <div className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground mb-2">
            SLO Performance Analytics
          </h1>
          <p className="text-muted-foreground">
            Comprehensive historical tracking and reporting for Service Level Objectives
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {/* Time Range Selector */}
          <div className="flex items-center space-x-2">
            <Icon name="Calendar" size={16} className="text-muted-foreground" />
            <select
              value={selectedTimeRange}
              onChange={(e) => onTimeRangeChange(e?.target?.value)}
              className="px-3 py-2 border border-border rounded-md text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {timeRanges?.map((range) => (
                <option key={range?.value} value={range?.value}>
                  {range?.label}
                </option>
              ))}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              iconName="Download"
              iconPosition="left"
              onClick={onExport}
            >
              Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconName="Clock"
              iconPosition="left"
              onClick={onScheduleReport}
            >
              Schedule
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconName="RefreshCw"
            >
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsHeader;