import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const ChangeImpactWarning = ({ changes, onConfirm, onCancel, isVisible }) => {
  const [acknowledgedRisks, setAcknowledgedRisks] = useState({});
  const [showDetails, setShowDetails] = useState(false);

  if (!isVisible) return null;

  const impactAnalysis = {
    criticalChanges: [
      {
        id: 'threshold-increase',
        type: 'critical',
        title: 'Target Percentage Increase',
        description: 'Increasing target from 99.5% to 99.9% will reduce error budget by 80%',
        impact: 'High risk of frequent SLO violations and alert fatigue',
        affectedServices: ['API Gateway', 'User Experience Composite SLO'],
        recommendation: 'Consider gradual rollout over 2-week period'
      },
      {
        id: 'alert-config',
        type: 'warning',
        title: 'Alerting Configuration Change',
        description: 'Enabling alerting will trigger notifications for threshold breaches',
        impact: 'Increased alert volume during peak traffic periods',
        affectedServices: ['On-call rotation', 'Incident management'],
        recommendation: 'Update escalation policies before enabling'
      }
    ],
    dependencyImpacts: [
      {
        service: 'User Experience Composite SLO',
        currentTarget: '99.7%',
        projectedImpact: 'May fail to meet target due to stricter dependency requirements',
        riskLevel: 'high'
      },
      {
        service: 'Mobile App Performance',
        currentTarget: '99.0%',
        projectedImpact: 'Minimal impact expected due to lower target threshold',
        riskLevel: 'low'
      }
    ],
    rollbackPlan: {
      estimatedTime: '5 minutes',
      steps: [
        'Revert to previous version (v1.3)',
        'Validate metric collection continues',
        'Confirm alert rules are restored',
        'Notify stakeholders of rollback'
      ]
    }
  };

  const handleRiskAcknowledgment = (riskId, acknowledged) => {
    setAcknowledgedRisks(prev => ({
      ...prev,
      [riskId]: acknowledged
    }));
  };

  const allCriticalRisksAcknowledged = impactAnalysis?.criticalChanges?.filter(change => change?.type === 'critical')?.every(change => acknowledgedRisks?.[change?.id]);

  const getRiskIcon = (type) => {
    switch (type) {
      case 'critical': return 'AlertTriangle';
      case 'warning': return 'AlertCircle';
      case 'info': return 'Info';
      default: return 'AlertCircle';
    }
  };

  const getRiskColor = (type) => {
    switch (type) {
      case 'critical': return 'text-destructive';
      case 'warning': return 'text-warning';
      case 'info': return 'text-accent';
      default: return 'text-muted-foreground';
    }
  };

  const getRiskLevelColor = (level) => {
    switch (level) {
      case 'high': return 'text-destructive';
      case 'medium': return 'text-warning';
      case 'low': return 'text-success';
      default: return 'text-muted-foreground';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-lg shadow-elevation-3 max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center space-x-3">
            <Icon name="AlertTriangle" size={24} className="text-warning" />
            <div>
              <h2 className="text-xl font-semibold text-foreground">Change Impact Analysis</h2>
              <p className="text-sm text-muted-foreground">
                Review potential impacts before applying changes
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            iconName="X"
            onClick={onCancel}
          />
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Critical Changes */}
          <div className="mb-6">
            <h3 className="text-lg font-medium text-foreground mb-4">Critical Changes Detected</h3>
            <div className="space-y-4">
              {impactAnalysis?.criticalChanges?.map((change) => (
                <div key={change?.id} className="border border-border rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <Icon 
                      name={getRiskIcon(change?.type)} 
                      size={20} 
                      className={getRiskColor(change?.type)} 
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium text-foreground">{change?.title}</h4>
                        <span className={`text-xs font-medium px-2 py-1 rounded-full bg-muted ${getRiskColor(change?.type)}`}>
                          {change?.type}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{change?.description}</p>
                      
                      <div className="bg-muted rounded-md p-3 mb-3">
                        <div className="text-sm">
                          <div className="font-medium text-foreground mb-1">Impact:</div>
                          <div className="text-muted-foreground">{change?.impact}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                          <div className="text-sm font-medium text-foreground mb-2">Affected Services:</div>
                          <ul className="text-sm text-muted-foreground space-y-1">
                            {change?.affectedServices?.map((service, index) => (
                              <li key={index} className="flex items-center space-x-2">
                                <Icon name="ArrowRight" size={12} />
                                <span>{service}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-foreground mb-2">Recommendation:</div>
                          <p className="text-sm text-muted-foreground">{change?.recommendation}</p>
                        </div>
                      </div>

                      {change?.type === 'critical' && (
                        <div className="flex items-center space-x-2 p-3 bg-warning/10 border border-warning/20 rounded-md">
                          <input
                            type="checkbox"
                            id={`ack-${change?.id}`}
                            checked={acknowledgedRisks?.[change?.id] || false}
                            onChange={(e) => handleRiskAcknowledgment(change?.id, e?.target?.checked)}
                            className="rounded border-border"
                          />
                          <label htmlFor={`ack-${change?.id}`} className="text-sm text-foreground">
                            I acknowledge the risks and impacts of this critical change
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dependency Impacts */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-foreground">Dependency Impact Assessment</h3>
              <Button
                variant="ghost"
                size="sm"
                iconName={showDetails ? "ChevronUp" : "ChevronDown"}
                onClick={() => setShowDetails(!showDetails)}
              >
                {showDetails ? 'Hide' : 'Show'} Details
              </Button>
            </div>

            {showDetails && (
              <div className="space-y-3">
                {impactAnalysis?.dependencyImpacts?.map((impact, index) => (
                  <div key={index} className="border border-border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-foreground">{impact?.service}</h4>
                      <span className={`text-xs font-medium px-2 py-1 rounded-full bg-muted ${getRiskLevelColor(impact?.riskLevel)}`}>
                        {impact?.riskLevel} risk
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Current Target: </span>
                        <span className="font-medium text-foreground">{impact?.currentTarget}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Projected Impact: </span>
                        <span className="text-foreground">{impact?.projectedImpact}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Rollback Plan */}
          <div className="bg-muted border border-border rounded-lg p-4">
            <h3 className="text-lg font-medium text-foreground mb-3">Emergency Rollback Plan</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-medium text-foreground mb-2">Estimated Rollback Time:</div>
                <div className="text-lg font-semibold text-success">{impactAnalysis?.rollbackPlan?.estimatedTime}</div>
              </div>
              <div>
                <div className="text-sm font-medium text-foreground mb-2">Rollback Steps:</div>
                <ol className="text-sm text-muted-foreground space-y-1">
                  {impactAnalysis?.rollbackPlan?.steps?.map((step, index) => (
                    <li key={index} className="flex items-start space-x-2">
                      <span className="font-medium text-primary">{index + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-border bg-muted/50">
          <div className="text-sm text-muted-foreground">
            Changes will be applied immediately upon confirmation
          </div>
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              onClick={onCancel}
            >
              Cancel Changes
            </Button>
            <Button
              variant="destructive"
              iconName="AlertTriangle"
              iconPosition="left"
              onClick={onConfirm}
              disabled={!allCriticalRisksAcknowledged}
            >
              Apply Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChangeImpactWarning;