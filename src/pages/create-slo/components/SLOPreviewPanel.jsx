import React, { useState } from 'react';

import Button from '../../../components/ui/Button';
import ConfigStatusItem from './ConfigStatusItem';

const SLOPreviewPanel = ({ formData, slis = [] }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const calculateErrorBudget = (targetPercentage) => {
    if (!targetPercentage) return '0.00';
    const target = parseFloat(targetPercentage);
    return isNaN(target) ? '0.00' : (100 - target)?.toFixed(2);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'text-green-600 bg-green-100';
      case 'inactive': return 'text-gray-600 bg-gray-100';
      case 'archived': return 'text-orange-600 bg-orange-100';
      default: return 'text-blue-600 bg-blue-100';
    }
  };

  const getSloTypeLabel = (type) => {
    switch (type) {
      case 'simple': return 'Simple SLO';
      case 'composite': return 'Composite SLO';
      default: return 'Unknown';
    }
  };

  const getSloTypeColor = (type) => {
    switch (type) {
      case 'simple': return 'text-blue-600 bg-blue-100';
      case 'composite': return 'text-purple-600 bg-purple-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="sticky top-24">
      <div className="bg-card rounded-lg border border-border p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-foreground">SLO Preview</h3>
          <Button
            variant="ghost"
            size="sm"
            iconName={isExpanded ? "ChevronUp" : "ChevronDown"}
            onClick={() => setIsExpanded(!isExpanded)}
          />
        </div>

        <div className="space-y-4">
          {/* Basic Information */}
          <div>
            <h4 className="font-medium text-foreground mb-2">
              {formData?.name || 'Untitled SLO'}
            </h4>
            <div className="flex items-center space-x-2 mb-2">
              <span className={`text-xs px-2 py-1 rounded ${getSloTypeColor(formData?.sloType)}`}>
                {getSloTypeLabel(formData?.sloType)}
              </span>
              <span className={`text-xs px-2 py-1 rounded ${getStatusColor(formData?.status)}`}>
                {formData?.status || 'Draft'}
              </span>
              {formData?.criticalSlo && (
                <span className="text-xs px-2 py-1 rounded text-red-600 bg-red-100">
                  Critical
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {formData?.description || 'No description provided'}
            </p>
          </div>

          {/* Application */}
          {formData?.application && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1">Application</div>
              <div className="text-sm text-foreground">{formData?.application}</div>
            </div>
          )}

          {/* Key Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1">Target</div>
              <div className="text-lg font-semibold text-foreground">
                {formData?.targetPercentage ? `${formData?.targetPercentage}%` : '--'}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1">Error Budget</div>
              <div className="text-lg font-semibold text-orange-600">
                {calculateErrorBudget(formData?.targetPercentage)}%
              </div>
            </div>
          </div>

          {/* Warning Threshold */}
          {formData?.warningThreshold && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1">Warning Threshold</div>
              <div className="text-sm text-foreground">{formData?.warningThreshold}%</div>
            </div>
          )}

          {/* SLI Summary for Composite SLOs */}
          {formData?.sloType === 'composite' && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">SLI Summary</div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Total SLIs:</span>
                  <span className="font-semibold">{slis?.length || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Critical SLIs:</span>
                  <span className="font-semibold text-red-600">
                    {slis?.filter(sli => sli?.isCritical)?.length || 0}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Parallel Calls:</span>
                  <span className="font-semibold">
                    {slis?.filter(sli => sli?.callType === 'parallel')?.length || 0}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Expanded Details */}
          {isExpanded && (
            <>
              <div className="border-t border-border pt-4">
                {/* Technical Configuration */}
                {formData?.metricSource && (
                  <div className="mb-4">
                    <div className="text-xs font-medium text-muted-foreground mb-1">Metric Source</div>
                    <div className="text-sm text-foreground capitalize">{formData?.metricSource}</div>
                  </div>
                )}

                {formData?.evaluationWindow && (
                  <div className="mb-4">
                    <div className="text-xs font-medium text-muted-foreground mb-1">Evaluation Window</div>
                    <div className="text-sm text-foreground">{formData?.evaluationWindow}</div>
                  </div>
                )}

                {/* Alerting */}
                <div className="mb-4">
                  <div className="text-xs font-medium text-muted-foreground mb-1">Alerting</div>
                  <div className="text-sm text-foreground">
                    {formData?.alertingEnabled ? 'Enabled' : 'Disabled'}
                  </div>
                  {formData?.alertingEnabled && formData?.alertSeverity && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Severity: {formData?.alertSeverity}
                    </div>
                  )}
                </div>

                {/* Scheduling */}
                {formData?.effectiveDate && (
                  <div className="mb-4">
                    <div className="text-xs font-medium text-muted-foreground mb-1">Schedule</div>
                    <div className="text-sm text-foreground">
                      Effective: {new Date(formData?.effectiveDate)?.toLocaleDateString()}
                    </div>
                    {formData?.endDate && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Ends: {new Date(formData?.endDate)?.toLocaleDateString()}
                      </div>
                    )}
                  </div>
                )}

                {/* Author */}
                {formData?.author && (
                  <div className="mb-4">
                    <div className="text-xs font-medium text-muted-foreground mb-1">Author</div>
                    <div className="text-sm text-foreground">{formData?.author}</div>
                  </div>
                )}

                {/* Detailed SLI List for Composite SLOs */}
                {formData?.sloType === 'composite' && slis?.length > 0 && (
                  <div>
                    <div className="text-xs font-medium text-muted-foreground mb-2">SLI Details</div>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {slis?.map((sli, index) => (
                        <div key={sli?.id} className="p-2 bg-muted/30 rounded text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-medium truncate" title={sli?.name}>
                              {index + 1}. {sli?.name}
                            </span>
                            {sli?.isCritical && (
                              <span className="text-red-600 text-xs">Critical</span>
                            )}
                          </div>
                          <div className="text-muted-foreground space-y-0.5">
                            <div>Service: {sli?.service}</div>
                            <div>Type: {sli?.callType}</div>
                            {sli?.threshold && <div>Threshold: {sli?.threshold}%</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Configuration Status */}
        <div className="mt-6 pt-4 border-t border-border">
          <div className="text-xs font-medium text-muted-foreground mb-2">Configuration Status</div>
          <div className="space-y-1">
            <ConfigStatusItem 
              label="Basic Info" 
              completed={!!(formData?.name && formData?.application && formData?.sloType)} 
            />
            <ConfigStatusItem 
              label="Technical Config" 
              completed={!!(formData?.metricSource && formData?.metricQuery && formData?.targetPercentage)} 
            />
            {formData?.sloType === 'composite' && (
              <ConfigStatusItem 
                label="SLI Config" 
                completed={!!(slis && slis?.length > 0)} 
              />
            )}
            <ConfigStatusItem 
              label="Scheduling" 
              completed={!!(formData?.effectiveDate && formData?.timezone)} 
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SLOPreviewPanel;