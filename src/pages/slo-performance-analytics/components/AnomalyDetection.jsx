import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const AnomalyDetection = ({ anomalies }) => {
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [sortBy, setSortBy] = useState('severity'); // severity, timestamp, service

  const severityConfig = {
    critical: {
      color: 'text-error',
      bgColor: 'bg-error/10',
      borderColor: 'border-error/20',
      icon: 'AlertCircle'
    },
    high: {
      color: 'text-warning',
      bgColor: 'bg-warning/10',
      borderColor: 'border-warning/20',
      icon: 'AlertTriangle'
    },
    medium: {
      color: 'text-accent',
      bgColor: 'bg-accent/10',
      borderColor: 'border-accent/20',
      icon: 'Info'
    },
    low: {
      color: 'text-muted-foreground',
      bgColor: 'bg-muted',
      borderColor: 'border-border',
      icon: 'Circle'
    }
  };

  const sortedAnomalies = [...anomalies]?.sort((a, b) => {
    switch (sortBy) {
      case 'severity':
        const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        return severityOrder?.[b?.severity] - severityOrder?.[a?.severity];
      case 'timestamp':
        return new Date(b.timestamp) - new Date(a.timestamp);
      case 'service':
        return a?.service?.localeCompare(b?.service);
      default:
        return 0;
    }
  });

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp)?.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-2">
            Anomaly Detection
          </h3>
          <p className="text-sm text-muted-foreground">
            Automated detection of performance anomalies and unusual patterns
          </p>
        </div>
        
        <div className="flex items-center space-x-2 mt-4 lg:mt-0">
          <span className="text-sm text-muted-foreground">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e?.target?.value)}
            className="px-3 py-1 border border-border rounded-md text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="severity">Severity</option>
            <option value="timestamp">Time</option>
            <option value="service">Service</option>
          </select>
        </div>
      </div>
      <div className="space-y-3">
        {sortedAnomalies?.map((anomaly) => {
          const config = severityConfig?.[anomaly?.severity];
          return (
            <div
              key={anomaly?.id}
              className={`border rounded-lg p-4 cursor-pointer transition-all hover:shadow-elevation-1 ${config?.bgColor} ${config?.borderColor}`}
              onClick={() => setSelectedAnomaly(anomaly)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-3 flex-1">
                  <Icon name={config?.icon} size={20} className={config?.color} />
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <h4 className="font-medium text-foreground">
                        {anomaly?.title}
                      </h4>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${config?.color} ${config?.bgColor} border ${config?.borderColor}`}>
                        {anomaly?.severity?.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">
                      {anomaly?.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <div className="flex items-center space-x-1">
                        <Icon name="Server" size={12} />
                        <span>{anomaly?.service}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Icon name="Clock" size={12} />
                        <span>{formatTimestamp(anomaly?.timestamp)}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Icon name="TrendingDown" size={12} />
                        <span>Impact: {anomaly?.impact}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <Icon name="ChevronRight" size={16} className="text-muted-foreground" />
              </div>
            </div>
          );
        })}
      </div>
      {sortedAnomalies?.length === 0 && (
        <div className="text-center py-8">
          <Icon name="CheckCircle" size={48} className="text-success mx-auto mb-4" />
          <h4 className="text-lg font-medium text-foreground mb-2">
            No Anomalies Detected
          </h4>
          <p className="text-muted-foreground">
            All services are performing within expected parameters
          </p>
        </div>
      )}
      {/* Anomaly Details Modal */}
      {selectedAnomaly && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-popover border border-border rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-3">
                <Icon 
                  name={severityConfig?.[selectedAnomaly?.severity]?.icon} 
                  size={24} 
                  className={severityConfig?.[selectedAnomaly?.severity]?.color} 
                />
                <h4 className="text-xl font-semibold text-foreground">
                  {selectedAnomaly?.title}
                </h4>
              </div>
              <button
                onClick={() => setSelectedAnomaly(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <Icon name="X" size={24} />
              </button>
            </div>
            
            <div className="space-y-6">
              <div>
                <h5 className="font-medium text-foreground mb-2">Description</h5>
                <p className="text-muted-foreground">{selectedAnomaly?.description}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h5 className="font-medium text-foreground mb-2">Service</h5>
                  <p className="text-muted-foreground">{selectedAnomaly?.service}</p>
                </div>
                <div>
                  <h5 className="font-medium text-foreground mb-2">Severity</h5>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${severityConfig?.[selectedAnomaly?.severity]?.color} ${severityConfig?.[selectedAnomaly?.severity]?.bgColor}`}>
                    {selectedAnomaly?.severity?.toUpperCase()}
                  </span>
                </div>
                <div>
                  <h5 className="font-medium text-foreground mb-2">Detected At</h5>
                  <p className="text-muted-foreground">{formatTimestamp(selectedAnomaly?.timestamp)}</p>
                </div>
                <div>
                  <h5 className="font-medium text-foreground mb-2">Impact</h5>
                  <p className="text-muted-foreground">{selectedAnomaly?.impact}</p>
                </div>
              </div>
              
              {selectedAnomaly?.recommendations && (
                <div>
                  <h5 className="font-medium text-foreground mb-2">Recommendations</h5>
                  <ul className="space-y-1 text-muted-foreground">
                    {selectedAnomaly?.recommendations?.map((rec, index) => (
                      <li key={index} className="flex items-start space-x-2">
                        <Icon name="ArrowRight" size={16} className="mt-0.5 flex-shrink-0" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              <div className="flex justify-end space-x-3">
                <Button variant="outline" onClick={() => setSelectedAnomaly(null)}>
                  Close
                </Button>
                <Button variant="default">
                  Create Alert
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnomalyDetection;