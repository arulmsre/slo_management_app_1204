import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const DependencyVisualization = ({ sloId, onImpactAnalysis }) => {
  const [selectedNode, setSelectedNode] = useState(null);
  const [viewMode, setViewMode] = useState('dependencies'); // 'dependencies' | 'impacts'

  const dependencyData = {
    current: {
      id: 'user-service-availability',
      name: 'User Service Availability',
      type: 'current',
      status: 'healthy',
      targetPercentage: 99.9
    },
    dependencies: [
      {
        id: 'database-availability',
        name: 'Database Availability',
        type: 'infrastructure',
        status: 'healthy',
        targetPercentage: 99.95,
        relationship: 'depends-on',
        criticality: 'high',
        description: 'Primary user database cluster'
      },
      {
        id: 'auth-service-latency',
        name: 'Authentication Service Latency',
        type: 'service',
        status: 'warning',
        targetPercentage: 99.5,
        relationship: 'depends-on',
        criticality: 'medium',
        description: 'User authentication and authorization'
      },
      {
        id: 'cache-layer-availability',
        name: 'Cache Layer Availability',
        type: 'infrastructure',
        status: 'healthy',
        targetPercentage: 99.8,
        relationship: 'depends-on',
        criticality: 'medium',
        description: 'Redis cache cluster for session management'
      }
    ],
    impacts: [
      {
        id: 'user-experience-composite',
        name: 'User Experience Composite SLO',
        type: 'composite',
        status: 'healthy',
        targetPercentage: 99.7,
        relationship: 'impacts',
        criticality: 'high',
        description: 'Overall user experience measurement'
      },
      {
        id: 'api-gateway-availability',
        name: 'API Gateway Availability',
        type: 'service',
        status: 'healthy',
        targetPercentage: 99.9,
        relationship: 'impacts',
        criticality: 'high',
        description: 'Main API gateway routing'
      },
      {
        id: 'mobile-app-performance',
        name: 'Mobile App Performance',
        type: 'application',
        status: 'degraded',
        targetPercentage: 99.0,
        relationship: 'impacts',
        criticality: 'medium',
        description: 'Mobile application performance metrics'
      }
    ]
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'healthy': return 'text-success';
      case 'warning': return 'text-warning';
      case 'degraded': return 'text-error';
      case 'critical': return 'text-destructive';
      default: return 'text-muted-foreground';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'healthy': return 'CheckCircle';
      case 'warning': return 'AlertTriangle';
      case 'degraded': return 'XCircle';
      case 'critical': return 'AlertCircle';
      default: return 'Circle';
    }
  };

  const getCriticalityColor = (criticality) => {
    switch (criticality) {
      case 'high': return 'bg-error text-error-foreground';
      case 'medium': return 'bg-warning text-warning-foreground';
      case 'low': return 'bg-muted text-muted-foreground';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'service': return 'Server';
      case 'infrastructure': return 'Database';
      case 'application': return 'Smartphone';
      case 'composite': return 'GitBranch';
      case 'current': return 'Target';
      default: return 'Circle';
    }
  };

  const handleNodeClick = (node) => {
    setSelectedNode(selectedNode?.id === node?.id ? null : node);
  };

  const handleImpactAnalysis = () => {
    if (onImpactAnalysis) {
      onImpactAnalysis(dependencyData);
    }
  };

  const currentData = viewMode === 'dependencies' ? dependencyData?.dependencies : dependencyData?.impacts;

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Dependency Analysis</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Visualize SLO relationships and impact assessment
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="flex items-center bg-muted rounded-lg p-1">
            <Button
              variant={viewMode === 'dependencies' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('dependencies')}
            >
              Dependencies
            </Button>
            <Button
              variant={viewMode === 'impacts' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('impacts')}
            >
              Impacts
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            iconName="Zap"
            iconPosition="left"
            onClick={handleImpactAnalysis}
          >
            Run Analysis
          </Button>
        </div>
      </div>
      {/* Central SLO Node */}
      <div className="flex flex-col items-center mb-8">
        <div className="relative">
          <div className="flex items-center justify-center w-32 h-32 bg-primary rounded-full border-4 border-primary-foreground shadow-elevation-2">
            <div className="text-center">
              <Icon name="Target" size={32} color="white" />
              <div className="text-xs font-medium text-primary-foreground mt-1">Current SLO</div>
            </div>
          </div>
          <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 bg-card border border-border rounded-lg px-3 py-1">
            <div className="text-sm font-medium text-foreground">{dependencyData?.current?.name}</div>
            <div className="text-xs text-muted-foreground">{dependencyData?.current?.targetPercentage}%</div>
          </div>
        </div>
      </div>
      {/* Dependency/Impact Nodes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {currentData?.map((node) => (
          <div
            key={node?.id}
            className={`border border-border rounded-lg p-4 cursor-pointer transition-micro hover:shadow-elevation-2 ${
              selectedNode?.id === node?.id ? 'bg-muted border-primary' : 'bg-card hover:bg-muted/50'
            }`}
            onClick={() => handleNodeClick(node)}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Icon name={getTypeIcon(node?.type)} size={20} className="text-muted-foreground" />
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${getCriticalityColor(node?.criticality)}`}>
                  {node?.criticality}
                </span>
              </div>
              <Icon 
                name={getStatusIcon(node?.status)} 
                size={16} 
                className={getStatusColor(node?.status)} 
              />
            </div>

            <h3 className="font-medium text-foreground mb-2 line-clamp-2">{node?.name}</h3>
            <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{node?.description}</p>

            <div className="flex items-center justify-between">
              <div className="text-sm">
                <span className="text-muted-foreground">Target: </span>
                <span className="font-medium text-foreground">{node?.targetPercentage}%</span>
              </div>
              <div className="flex items-center space-x-1">
                <Icon 
                  name={viewMode === 'dependencies' ? 'ArrowUp' : 'ArrowDown'} 
                  size={12} 
                  className="text-muted-foreground" 
                />
                <span className="text-xs text-muted-foreground capitalize">{node?.relationship}</span>
              </div>
            </div>

            {/* Connection line indicator */}
            <div className="mt-3 pt-3 border-t border-border">
              <div className="flex items-center justify-center">
                <div className={`w-full h-1 rounded-full ${
                  node?.criticality === 'high' ? 'bg-error' :
                  node?.criticality === 'medium' ? 'bg-warning' : 'bg-muted'
                }`} />
              </div>
            </div>
          </div>
        ))}
      </div>
      {/* Selected Node Details */}
      {selectedNode && (
        <div className="bg-muted border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-foreground">
              {selectedNode?.name} Details
            </h3>
            <Button
              variant="ghost"
              size="sm"
              iconName="X"
              onClick={() => setSelectedNode(null)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="text-sm font-medium text-foreground mb-2">Configuration</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Type:</span>
                  <span className="text-foreground capitalize">{selectedNode?.type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Target:</span>
                  <span className="text-foreground">{selectedNode?.targetPercentage}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Criticality:</span>
                  <span className={`capitalize ${
                    selectedNode?.criticality === 'high' ? 'text-error' :
                    selectedNode?.criticality === 'medium' ? 'text-warning' : 'text-muted-foreground'
                  }`}>
                    {selectedNode?.criticality}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <span className={`capitalize ${getStatusColor(selectedNode?.status)}`}>
                    {selectedNode?.status}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium text-foreground mb-2">Impact Analysis</h4>
              <div className="text-sm text-muted-foreground">
                {viewMode === 'dependencies' ? (
                  <p>
                    Changes to this dependency may affect the current SLO performance. 
                    Monitor closely for cascading impacts.
                  </p>
                ) : (
                  <p>
                    Modifications to the current SLO will directly impact this downstream service. 
                    Consider notification requirements.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Legend */}
      <div className="mt-6 pt-6 border-t border-border">
        <h4 className="text-sm font-medium text-foreground mb-3">Legend</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="flex items-center space-x-2">
            <Icon name="CheckCircle" size={14} className="text-success" />
            <span className="text-muted-foreground">Healthy</span>
          </div>
          <div className="flex items-center space-x-2">
            <Icon name="AlertTriangle" size={14} className="text-warning" />
            <span className="text-muted-foreground">Warning</span>
          </div>
          <div className="flex items-center space-x-2">
            <Icon name="XCircle" size={14} className="text-error" />
            <span className="text-muted-foreground">Degraded</span>
          </div>
          <div className="flex items-center space-x-2">
            <Icon name="AlertCircle" size={14} className="text-destructive" />
            <span className="text-muted-foreground">Critical</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DependencyVisualization;