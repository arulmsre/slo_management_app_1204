import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const TemplateSelector = ({ onTemplateSelect, selectedTemplate }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const templates = [
    {
      id: 'availability-99-9',
      name: 'High Availability (99.9%)',
      description: 'Standard availability SLO for production services',
      category: 'Availability',
      config: {
        targetPercentage: '99.9',
        warningThreshold: '99.5',
        evaluationWindow: '30d',
        metricSource: 'prometheus',
        metricQuery: 'sum(rate(http_requests_total{status!~"5.."}[5m])) / sum(rate(http_requests_total[5m]))',
        alertingEnabled: true,
        burnRateAlerting: true,
        fastBurnThreshold: '14.4',
        slowBurnThreshold: '1.0'
      },
      icon: 'Target',
      color: 'text-emerald-600'
    },
    {
      id: 'latency-p99',
      name: 'Latency P99 (500ms)',
      description: '99th percentile latency under 500ms',
      category: 'Performance',
      config: {
        targetPercentage: '99.0',
        warningThreshold: '98.0',
        evaluationWindow: '7d',
        metricSource: 'prometheus',
        metricQuery: 'histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m])) < 0.5',
        alertingEnabled: true,
        burnRateAlerting: true,
        fastBurnThreshold: '6.0',
        slowBurnThreshold: '1.0'
      },
      icon: 'Zap',
      color: 'text-blue-600'
    },
    {
      id: 'error-rate',
      name: 'Error Rate (< 1%)',
      description: 'Keep error rate below 1% for user requests',
      category: 'Reliability',
      config: {
        targetPercentage: '99.0',
        warningThreshold: '98.5',
        evaluationWindow: '30d',
        metricSource: 'prometheus',
        metricQuery: '1 - (sum(rate(http_requests_total{status!~"5.."}[5m])) / sum(rate(http_requests_total[5m])))',
        alertingEnabled: true,
        burnRateAlerting: true,
        fastBurnThreshold: '14.4',
        slowBurnThreshold: '1.0'
      },
      icon: 'AlertTriangle',
      color: 'text-amber-600'
    },
    {
      id: 'throughput',
      name: 'Throughput (1000 RPS)',
      description: 'Maintain minimum throughput of 1000 requests per second',
      category: 'Performance',
      config: {
        targetPercentage: '95.0',
        warningThreshold: '90.0',
        evaluationWindow: '1d',
        metricSource: 'prometheus',
        metricQuery: 'sum(rate(http_requests_total[5m])) >= 1000',
        alertingEnabled: true,
        burnRateAlerting: false,
        fastBurnThreshold: '6.0',
        slowBurnThreshold: '1.0'
      },
      icon: 'TrendingUp',
      color: 'text-purple-600'
    },
    {
      id: 'composite-user-journey',
      name: 'User Journey (Composite)',
      description: 'End-to-end user experience across multiple services',
      category: 'Composite',
      config: {
        sloType: 'composite',
        targetPercentage: '99.5',
        warningThreshold: '99.0',
        evaluationWindow: '30d',
        alertingEnabled: true,
        burnRateAlerting: true,
        fastBurnThreshold: '14.4',
        slowBurnThreshold: '1.0'
      },
      icon: 'GitBranch',
      color: 'text-indigo-600'
    },
    {
      id: 'data-freshness',
      name: 'Data Freshness (15min)',
      description: 'Ensure data is updated within 15 minutes',
      category: 'Data Quality',
      config: {
        targetPercentage: '98.0',
        warningThreshold: '95.0',
        evaluationWindow: '7d',
        metricSource: 'prometheus',
        metricQuery: 'time() - max(data_last_updated_timestamp) < 900',
        alertingEnabled: true,
        burnRateAlerting: false,
        fastBurnThreshold: '6.0',
        slowBurnThreshold: '1.0'
      },
      icon: 'Clock',
      color: 'text-teal-600'
    }
  ];

  const categories = [...new Set(templates.map(t => t.category))];

  const handleTemplateSelect = (template) => {
    onTemplateSelect(template);
    setIsExpanded(false);
  };

  return (
    <div className="bg-card rounded-lg border border-border p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <Icon name="FileTemplate" size={20} className="text-primary" />
          <div>
            <h3 className="text-lg font-semibold text-foreground">SLO Templates</h3>
            <p className="text-sm text-muted-foreground">Start with a pre-configured template</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          iconName={isExpanded ? "ChevronUp" : "ChevronDown"}
          iconPosition="right"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? 'Hide Templates' : 'Browse Templates'}
        </Button>
      </div>
      {selectedTemplate && (
        <div className="mb-4 p-3 bg-primary/5 border border-primary/20 rounded-lg">
          <div className="flex items-center space-x-3">
            <Icon name={selectedTemplate?.icon} size={16} className={selectedTemplate?.color} />
            <div className="flex-1">
              <div className="text-sm font-medium text-foreground">{selectedTemplate?.name}</div>
              <div className="text-xs text-muted-foreground">{selectedTemplate?.description}</div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              iconName="X"
              onClick={() => onTemplateSelect(null)}
            />
          </div>
        </div>
      )}
      {isExpanded && (
        <div className="space-y-4">
          {categories?.map(category => (
            <div key={category}>
              <h4 className="text-sm font-medium text-foreground mb-3 flex items-center">
                <span className="w-2 h-2 bg-primary rounded-full mr-2"></span>
                {category}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                {templates?.filter(t => t?.category === category)?.map(template => (
                  <button
                    key={template?.id}
                    onClick={() => handleTemplateSelect(template)}
                    className={`p-4 rounded-lg border text-left transition-micro hover:border-primary/50 hover:bg-primary/5 ${
                      selectedTemplate?.id === template?.id 
                        ? 'border-primary bg-primary/5' :'border-border bg-card'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <Icon name={template?.icon} size={18} className={template?.color} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-foreground mb-1">
                          {template?.name}
                        </div>
                        <div className="text-xs text-muted-foreground line-clamp-2">
                          {template?.description}
                        </div>
                        <div className="flex items-center space-x-2 mt-2">
                          <span className="text-xs bg-muted px-2 py-1 rounded">
                            {template?.config?.targetPercentage}% target
                          </span>
                          <span className="text-xs bg-muted px-2 py-1 rounded">
                            {template?.config?.evaluationWindow}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="pt-4 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              iconName="Plus"
              iconPosition="left"
              className="w-full"
              onClick={() => {
                onTemplateSelect(null);
                setIsExpanded(false);
              }}
            >
              Start from Scratch
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TemplateSelector;