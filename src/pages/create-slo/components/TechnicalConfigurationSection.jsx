import React from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

const TechnicalConfigurationSection = ({ formData, onChange, errors }) => {
  const metricSourceOptions = [
    { value: 'prometheus', label: 'Prometheus', description: 'Time-series monitoring system' },
    { value: 'datadog', label: 'Datadog', description: 'Cloud monitoring platform' },
    { value: 'newrelic', label: 'New Relic', description: 'Application performance monitoring' },
    { value: 'grafana', label: 'Grafana', description: 'Analytics and monitoring platform' },
    { value: 'cloudwatch', label: 'AWS CloudWatch', description: 'Amazon Web Services monitoring' },
    { value: 'stackdriver', label: 'Google Cloud Monitoring', description: 'Google Cloud Platform monitoring' }
  ];

  const evaluationWindowOptions = [
    { value: '1h', label: '1 Hour', description: 'Short-term monitoring' },
    { value: '4h', label: '4 Hours', description: 'Extended monitoring window' },
    { value: '1d', label: '1 Day', description: 'Daily evaluation period' },
    { value: '7d', label: '7 Days', description: 'Weekly rolling window' },
    { value: '30d', label: '30 Days', description: 'Monthly evaluation period' }
  ];

  const handleInputChange = (field, value) => {
    onChange(field, value);
  };

  const calculateErrorBudget = () => {
    const target = parseFloat(formData?.targetPercentage);
    if (target && target > 0 && target <= 100) {
      const errorBudget = 100 - target;
      // Round to 2 decimal places
      return parseFloat(errorBudget)?.toFixed(2);
    }
    return '0.00';
  };

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
          <span className="text-primary font-semibold text-sm">2</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">Technical Configuration</h3>
          <p className="text-sm text-muted-foreground">Configure metrics, targets, and evaluation parameters</p>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <Select
            label="Metric Source"
            placeholder="Select monitoring system"
            options={metricSourceOptions}
            value={formData?.metricSource}
            onChange={(value) => handleInputChange('metricSource', value)}
            error={errors?.metricSource}
            required
            searchable
            description="The monitoring system providing SLO metrics"
          />
        </div>

        <div>
          <Input
            label="Metric Query"
            type="text"
            placeholder="e.g., sum(rate(http_requests_total[5m]))"
            value={formData?.metricQuery}
            onChange={(e) => handleInputChange('metricQuery', e?.target?.value)}
            error={errors?.metricQuery}
            required
            description="The query expression for retrieving metrics"
          />
        </div>

        <div>
          <Input
            label="Target Percentage"
            type="number"
            placeholder="99.9"
            min="0"
            max="100"
            step="0.001"
            value={formData?.targetPercentage}
            onChange={(e) => handleInputChange('targetPercentage', e?.target?.value)}
            error={errors?.targetPercentage}
            required
            description="The target reliability percentage (0-100)"
          />
        </div>

        <div>
          <Input
            label="Warning Percentage"
            type="number"
            placeholder="99.5"
            min="0"
            max="100"
            step="0.001"
            value={formData?.warningThreshold}
            onChange={(e) => handleInputChange('warningThreshold', e?.target?.value)}
            error={errors?.warningThreshold}
            required
            description="Warning alert threshold percentage (must be less than target)"
          />
        </div>

        <div>
          <Select
            label="Evaluation Window"
            placeholder="Select time window"
            options={evaluationWindowOptions}
            value={formData?.evaluationWindow}
            onChange={(value) => handleInputChange('evaluationWindow', value)}
            error={errors?.evaluationWindow}
            required
            description="Time period for SLO evaluation"
          />
        </div>

        <div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Error Budget
            </label>
            <div className="px-3 py-2 bg-muted rounded-md border border-border">
              <span className="text-lg font-semibold text-foreground">
                {calculateErrorBudget()}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Automatically calculated from target percentage
            </p>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-muted/50 rounded-lg p-4 border border-border">
            <h4 className="text-sm font-medium text-foreground mb-2">Configuration Summary</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Target:</span>
                <div className="font-medium">{parseFloat(formData?.targetPercentage || 0)?.toFixed(2)}%</div>
              </div>
              <div>
                <span className="text-muted-foreground">Warning:</span>
                <div className="font-medium">{parseFloat(formData?.warningThreshold || 0)?.toFixed(2)}%</div>
              </div>
              <div>
                <span className="text-muted-foreground">Error Budget:</span>
                <div className="font-medium">{calculateErrorBudget()}%</div>
              </div>
              <div>
                <span className="text-muted-foreground">Window:</span>
                <div className="font-medium">{formData?.evaluationWindow || 'Not set'}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TechnicalConfigurationSection;