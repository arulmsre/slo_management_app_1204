import React from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';

const AlertingConfigurationSection = ({ formData, onChange, errors }) => {
  const alertChannelOptions = [
    { value: 'email', label: 'Email', description: 'Send alerts via email' },
    { value: 'slack', label: 'Slack', description: 'Post to Slack channels' },
    { value: 'pagerduty', label: 'PagerDuty', description: 'Create PagerDuty incidents' },
    { value: 'webhook', label: 'Webhook', description: 'HTTP webhook notifications' },
    { value: 'teams', label: 'Microsoft Teams', description: 'Post to Teams channels' },
    { value: 'opsgenie', label: 'Opsgenie', description: 'Create Opsgenie alerts' }
  ];

  const severityOptions = [
    { value: 'low', label: 'Low', description: 'Informational alerts' },
    { value: 'medium', label: 'Medium', description: 'Warning level alerts' },
    { value: 'high', label: 'High', description: 'Critical alerts requiring attention' },
    { value: 'critical', label: 'Critical', description: 'Emergency alerts requiring immediate action' }
  ];

  const escalationOptions = [
    { value: '5m', label: '5 Minutes' },
    { value: '15m', label: '15 Minutes' },
    { value: '30m', label: '30 Minutes' },
    { value: '1h', label: '1 Hour' },
    { value: '2h', label: '2 Hours' }
  ];

  const handleInputChange = (field, value) => {
    onChange(field, value);
  };

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
          <span className="text-primary font-semibold text-sm">4</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">Alerting Configuration</h3>
          <p className="text-sm text-muted-foreground">
            Configure alert channels, thresholds, and notification policies for SLO violations
          </p>
        </div>
      </div>
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <Checkbox
              label="Enable Alerting"
              description="Activate alert notifications for this SLO"
              checked={formData?.alertingEnabled}
              onChange={(e) => handleInputChange('alertingEnabled', e?.target?.checked)}
            />
          </div>

          <div>
            <Checkbox
              label="Burn Rate Alerting"
              description="Enable error budget burn rate alerts"
              checked={formData?.burnRateAlerting}
              onChange={(e) => handleInputChange('burnRateAlerting', e?.target?.checked)}
            />
          </div>
        </div>

        {formData?.alertingEnabled && (
          <div className="space-y-6 pt-4 border-t border-border">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Select
                  label="Alert Channels"
                  placeholder="Select notification channels"
                  options={alertChannelOptions}
                  value={formData?.alertChannels}
                  onChange={(value) => handleInputChange('alertChannels', value)}
                  error={errors?.alertChannels}
                  multiple
                  searchable
                  description="Choose how alerts will be delivered"
                />
              </div>

              <div>
                <Select
                  label="Alert Severity"
                  placeholder="Select severity level"
                  options={severityOptions}
                  value={formData?.alertSeverity}
                  onChange={(value) => handleInputChange('alertSeverity', value)}
                  error={errors?.alertSeverity}
                  description="Default severity for SLO violation alerts"
                />
              </div>

              <div>
                <Input
                  label="Alert Recipients"
                  type="text"
                  placeholder="team-sre@company.com, oncall-team"
                  value={formData?.alertRecipients}
                  onChange={(e) => handleInputChange('alertRecipients', e?.target?.value)}
                  error={errors?.alertRecipients}
                  description="Comma-separated list of email addresses or team identifiers"
                />
              </div>

              <div>
                <Select
                  label="Escalation Timeout"
                  placeholder="Select escalation time"
                  options={escalationOptions}
                  value={formData?.escalationTimeout}
                  onChange={(value) => handleInputChange('escalationTimeout', value)}
                  error={errors?.escalationTimeout}
                  description="Time before escalating unacknowledged alerts"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <Input
                  label="Burn Rate Fast Window"
                  type="text"
                  placeholder="1h"
                  value={formData?.burnRateFastWindow}
                  onChange={(e) => handleInputChange('burnRateFastWindow', e?.target?.value)}
                  error={errors?.burnRateFastWindow}
                  description="Short window for fast burn rate detection"
                />
              </div>

              <div>
                <Input
                  label="Burn Rate Slow Window"
                  type="text"
                  placeholder="6h"
                  value={formData?.burnRateSlowWindow}
                  onChange={(e) => handleInputChange('burnRateSlowWindow', e?.target?.value)}
                  error={errors?.burnRateSlowWindow}
                  description="Long window for slow burn rate detection"
                />
              </div>

              <div>
                <Input
                  label="Fast Burn Threshold"
                  type="number"
                  placeholder="14.4"
                  min="0"
                  step="0.1"
                  value={formData?.fastBurnThreshold}
                  onChange={(e) => handleInputChange('fastBurnThreshold', e?.target?.value)}
                  error={errors?.fastBurnThreshold}
                  description="Multiplier for fast error budget consumption"
                />
              </div>

              <div>
                <Input
                  label="Slow Burn Threshold"
                  type="number"
                  placeholder="1.0"
                  min="0"
                  step="0.1"
                  value={formData?.slowBurnThreshold}
                  onChange={(e) => handleInputChange('slowBurnThreshold', e?.target?.value)}
                  error={errors?.slowBurnThreshold}
                  description="Multiplier for slow error budget consumption"
                />
              </div>
            </div>

            <div>
              <Input
                label="Custom Alert Message"
                type="text"
                placeholder="SLO violation detected for {{slo_name}} - Error budget at {{error_budget_remaining}}%"
                value={formData?.customAlertMessage}
                onChange={(e) => handleInputChange('customAlertMessage', e?.target?.value)}
                error={errors?.customAlertMessage}
                description="Custom message template for alerts (supports variables: {{slo_name}}, {{error_budget_remaining}})"
              />
            </div>

            <div className="bg-muted/50 rounded-lg p-4 border border-border">
              <h4 className="text-sm font-medium text-foreground mb-2">Alert Configuration Preview</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Channels:</span>
                  <span className="font-medium">
                    {Array.isArray(formData?.alertChannels) && formData?.alertChannels?.length > 0 
                      ? formData?.alertChannels?.join(', ') 
                      : 'None selected'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Severity:</span>
                  <span className="font-medium">{formData?.alertSeverity || 'Not set'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Escalation:</span>
                  <span className="font-medium">{formData?.escalationTimeout || 'Not set'}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AlertingConfigurationSection;