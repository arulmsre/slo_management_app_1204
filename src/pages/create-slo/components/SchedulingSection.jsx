import React from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';

const SchedulingSection = ({ formData, onChange, errors }) => {
  const timezoneOptions = [
    { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
    { value: 'America/New_York', label: 'Eastern Time (ET)' },
    { value: 'America/Chicago', label: 'Central Time (CT)' },
    { value: 'America/Denver', label: 'Mountain Time (MT)' },
    { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
    { value: 'Europe/London', label: 'Greenwich Mean Time (GMT)' },
    { value: 'Europe/Berlin', label: 'Central European Time (CET)' },
    { value: 'Asia/Tokyo', label: 'Japan Standard Time (JST)' },
    { value: 'Asia/Shanghai', label: 'China Standard Time (CST)' },
    { value: 'Australia/Sydney', label: 'Australian Eastern Time (AET)' }
  ];

  const handleInputChange = (field, value) => {
    onChange(field, value);
  };

  const formatDateForInput = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date?.toISOString()?.slice(0, 16);
  };

  const handleDateChange = (field, value) => {
    if (value) {
      const date = new Date(value);
      onChange(field, date?.toISOString());
    } else {
      onChange(field, null);
    }
  };

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
          <span className="text-primary font-semibold text-sm">5</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">Scheduling & Lifecycle</h3>
          <p className="text-sm text-muted-foreground">
            Configure SLO timeline, activation schedule, and lifecycle management policies
          </p>
        </div>
      </div>
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <Input
              label="Effective Date"
              type="datetime-local"
              value={formatDateForInput(formData?.effectiveDate)}
              onChange={(e) => handleDateChange('effectiveDate', e?.target?.value)}
              error={errors?.effectiveDate}
              required
              description="When this SLO becomes active and monitoring begins"
            />
          </div>

          <div>
            <Input
              label="End Date (Optional)"
              type="datetime-local"
              value={formatDateForInput(formData?.endDate)}
              onChange={(e) => handleDateChange('endDate', e?.target?.value)}
              error={errors?.endDate}
              description="When this SLO expires (leave empty for indefinite)"
            />
          </div>

          <div>
            <Select
              label="Timezone"
              placeholder="Select timezone"
              options={timezoneOptions}
              value={formData?.timezone}
              onChange={(value) => handleInputChange('timezone', value)}
              error={errors?.timezone}
              required
              searchable
              description="Timezone for SLO evaluation and reporting"
            />
          </div>

          <div>
            <Input
              label="Author"
              type="text"
              placeholder="Enter your name or team identifier"
              value={formData?.author}
              onChange={(e) => handleInputChange('author', e?.target?.value)}
              error={errors?.author}
              required
              description="Person or team responsible for this SLO"
            />
          </div>
        </div>

        <div className="space-y-4">
          <Checkbox
            label="Auto-activate on Effective Date"
            description="Automatically enable monitoring when the effective date is reached"
            checked={formData?.autoActivate}
            onChange={(e) => handleInputChange('autoActivate', e?.target?.checked)}
          />

          <Checkbox
            label="Send Lifecycle Notifications"
            description="Notify stakeholders about SLO activation, expiration, and status changes"
            checked={formData?.lifecycleNotifications}
            onChange={(e) => handleInputChange('lifecycleNotifications', e?.target?.checked)}
          />

          <Checkbox
            label="Archive on Expiration"
            description="Automatically archive this SLO when the end date is reached"
            checked={formData?.archiveOnExpiration}
            onChange={(e) => handleInputChange('archiveOnExpiration', e?.target?.checked)}
          />
        </div>

        <div className="bg-muted/50 rounded-lg p-4 border border-border">
          <h4 className="text-sm font-medium text-foreground mb-3">Lifecycle Summary</h4>
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Status:</span>
              <span className="font-medium">
                {formData?.effectiveDate && new Date(formData.effectiveDate) > new Date() 
                  ? 'Scheduled' 
                  : formData?.active 
                    ? 'Active' :'Draft'}
              </span>
            </div>
            
            {formData?.effectiveDate && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Becomes Active:</span>
                <span className="font-medium">
                  {new Date(formData.effectiveDate)?.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            )}

            {formData?.endDate && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Expires:</span>
                <span className="font-medium">
                  {new Date(formData.endDate)?.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Duration:</span>
              <span className="font-medium">
                {formData?.effectiveDate && formData?.endDate 
                  ? `${Math.ceil((new Date(formData.endDate) - new Date(formData.effectiveDate)) / (1000 * 60 * 60 * 24))} days`
                  : formData?.effectiveDate && !formData?.endDate
                    ? 'Indefinite' :'Not calculated'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SchedulingSection;