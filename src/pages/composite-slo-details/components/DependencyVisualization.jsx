import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const DependencyVisualization = ({ dependencies, callType }) => {
  const [viewMode, setViewMode] = useState('flow'); // 'flow' or 'tree'

  const renderFlowView = () => {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center">
          <div className="relative">
            {/* Start Node */}
            <div className="flex items-center justify-center w-16 h-16 bg-primary rounded-full text-primary-foreground font-semibold mb-8">
              Start
            </div>

            {/* Service Nodes */}
            <div className={`flex ${callType === 'sequential' ? 'flex-col' : 'flex-row'} items-center gap-6`}>
              {dependencies?.map((dep, index) => (
                <div key={dep?.id} className="relative">
                  {/* Connection Line */}
                  {callType === 'sequential' && index > 0 && (
                    <div className="absolute -top-6 left-1/2 transform -translate-x-1/2 w-0.5 h-6 bg-border"></div>
                  )}
                  {callType === 'parallel' && (
                    <div className="absolute -left-6 top-1/2 transform -translate-y-1/2 w-6 h-0.5 bg-border"></div>
                  )}

                  {/* Service Node */}
                  <div className={`flex flex-col items-center p-4 bg-card border-2 rounded-lg min-w-32 ${
                    dep?.isCritical ? 'border-error' : 'border-border'
                  }`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 ${
                      dep?.status === 'Healthy' ? 'bg-success text-success-foreground' :
                      dep?.status === 'Warning' ? 'bg-warning text-warning-foreground' :
                      dep?.status === 'Critical' ? 'bg-error text-error-foreground' :
                      'bg-muted text-muted-foreground'
                    }`}>
                      <Icon name="Server" size={20} />
                    </div>
                    <div className="text-sm font-medium text-foreground text-center">{dep?.service}</div>
                    <div className="text-xs text-muted-foreground">{dep?.threshold}%</div>
                    {dep?.isCritical && (
                      <Icon name="AlertTriangle" size={14} className="text-error mt-1" />
                    )}
                  </div>

                  {/* Sequence Number for Sequential */}
                  {callType === 'sequential' && (
                    <div className="absolute -top-2 -right-2 w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs font-bold">
                      {dep?.sequence}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* End Node */}
            <div className="flex items-center justify-center w-16 h-16 bg-success rounded-full text-success-foreground font-semibold mt-8">
              SLO
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderTreeView = () => {
    return (
      <div className="p-6">
        <div className="space-y-4">
          {dependencies?.map((dep, index) => (
            <div key={dep?.id} className="flex items-center gap-4 p-4 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  dep?.status === 'Healthy' ? 'bg-success text-success-foreground' :
                  dep?.status === 'Warning' ? 'bg-warning text-warning-foreground' :
                  dep?.status === 'Critical' ? 'bg-error text-error-foreground' :
                  'bg-muted text-muted-foreground'
                }`}>
                  <Icon name="Server" size={16} />
                </div>
                <div>
                  <div className="font-medium text-foreground">{dep?.service}</div>
                  <div className="text-sm text-muted-foreground">{dep?.sliName}</div>
                </div>
              </div>

              <div className="flex items-center gap-6 ml-auto">
                <div className="text-sm">
                  <span className="text-muted-foreground">Threshold:</span>
                  <span className="font-medium text-foreground ml-1">{dep?.threshold}%</span>
                </div>
                <div className="text-sm">
                  <span className="text-muted-foreground">Weight:</span>
                  <span className="font-medium text-foreground ml-1">{dep?.weight}%</span>
                </div>
                {callType === 'sequential' && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">Seq:</span>
                    <span className="font-medium text-foreground ml-1">{dep?.sequence}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {dep?.isCritical && (
                    <Icon name="AlertTriangle" size={16} className="text-error" />
                  )}
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    dep?.status === 'Healthy' ? 'text-success bg-success/10' :
                    dep?.status === 'Warning' ? 'text-warning bg-warning/10' :
                    dep?.status === 'Critical'? 'text-error bg-error/10' : 'text-muted-foreground bg-muted'
                  }`}>
                    {dep?.status}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-card border border-border rounded-lg shadow-elevation-1">
      <div className="p-6 border-b border-border">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Dependency Visualization</h2>
            <p className="text-sm text-muted-foreground">
              {callType === 'sequential' ? 'Sequential execution flow' : 'Parallel execution dependencies'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={viewMode === 'flow' ? 'default' : 'outline'}
              size="sm"
              iconName="GitBranch"
              onClick={() => setViewMode('flow')}
            >
              Flow
            </Button>
            <Button
              variant={viewMode === 'tree' ? 'default' : 'outline'}
              size="sm"
              iconName="List"
              onClick={() => setViewMode('tree')}
            >
              List
            </Button>
          </div>
        </div>
      </div>
      {dependencies?.length > 0 ? (
        viewMode === 'flow' ? renderFlowView() : renderTreeView()
      ) : (
        <div className="p-12 text-center">
          <Icon name="GitBranch" size={48} className="text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">No Dependencies</h3>
          <p className="text-muted-foreground">Add SLIs to visualize service dependencies</p>
        </div>
      )}
    </div>
  );
};

export default DependencyVisualization;