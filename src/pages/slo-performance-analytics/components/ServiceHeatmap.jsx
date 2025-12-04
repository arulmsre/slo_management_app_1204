import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const ServiceHeatmap = ({ heatmapData }) => {
  const [selectedService, setSelectedService] = useState(null);
  const [viewMode, setViewMode] = useState('compliance'); // compliance, errorBudget, violations

  const viewModes = [
    { key: 'compliance', label: 'Compliance %', icon: 'Target' },
    { key: 'errorBudget', label: 'Error Budget', icon: 'TrendingDown' },
    { key: 'violations', label: 'Violations', icon: 'AlertTriangle' }
  ];

  const getHeatmapColor = (value, mode) => {
    if (mode === 'compliance') {
      if (value >= 99.9) return 'bg-success text-white';
      if (value >= 99.5) return 'bg-success/80 text-white';
      if (value >= 99.0) return 'bg-warning text-white';
      if (value >= 95.0) return 'bg-warning/80 text-black';
      return 'bg-error text-white';
    }
    
    if (mode === 'errorBudget') {
      if (value <= 10) return 'bg-success text-white';
      if (value <= 25) return 'bg-success/80 text-white';
      if (value <= 50) return 'bg-warning text-white';
      if (value <= 75) return 'bg-warning/80 text-black';
      return 'bg-error text-white';
    }
    
    // violations
    if (value === 0) return 'bg-success text-white';
    if (value <= 2) return 'bg-success/80 text-white';
    if (value <= 5) return 'bg-warning text-white';
    if (value <= 10) return 'bg-warning/80 text-black';
    return 'bg-error text-white';
  };

  const getDisplayValue = (service, mode) => {
    switch (mode) {
      case 'compliance':
        return `${service?.compliance}%`;
      case 'errorBudget':
        return `${service?.errorBudgetUsed}%`;
      case 'violations':
        return service?.violations;
      default:
        return service?.compliance;
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground mb-4 lg:mb-0">
          Service Performance Heatmap
        </h3>
        
        <div className="flex items-center space-x-1 bg-muted rounded-lg p-1">
          {viewModes?.map((mode) => (
            <button
              key={mode?.key}
              onClick={() => setViewMode(mode?.key)}
              className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-micro ${
                viewMode === mode?.key
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon name={mode?.icon} size={16} />
              <span>{mode?.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
        {heatmapData?.map((service) => (
          <div
            key={service?.id}
            onClick={() => setSelectedService(service)}
            className={`relative p-4 rounded-lg cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-elevation-2 ${
              getHeatmapColor(
                viewMode === 'compliance' ? service?.compliance :
                viewMode === 'errorBudget' ? service?.errorBudgetUsed :
                service?.violations,
                viewMode
              )
            }`}
          >
            <div className="text-center">
              <div className="text-lg font-bold mb-1">
                {getDisplayValue(service, viewMode)}
              </div>
              <div className="text-xs opacity-90 truncate">
                {service?.name}
              </div>
            </div>
            
            {service?.critical && (
              <div className="absolute top-1 right-1">
                <Icon name="AlertCircle" size={12} className="opacity-80" />
              </div>
            )}
          </div>
        ))}
      </div>
      {/* Legend */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-sm">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-success rounded"></div>
          <span className="text-muted-foreground">Excellent</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-success/80 rounded"></div>
          <span className="text-muted-foreground">Good</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-warning rounded"></div>
          <span className="text-muted-foreground">Warning</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-warning/80 rounded"></div>
          <span className="text-muted-foreground">Poor</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-error rounded"></div>
          <span className="text-muted-foreground">Critical</span>
        </div>
      </div>
      {/* Service Details Modal */}
      {selectedService && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-popover border border-border rounded-lg p-6 max-w-md w-full">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold text-foreground">
                {selectedService?.name}
              </h4>
              <button
                onClick={() => setSelectedService(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <Icon name="X" size={20} />
              </button>
            </div>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Compliance:</span>
                <span className="font-medium text-foreground">{selectedService?.compliance}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Error Budget Used:</span>
                <span className="font-medium text-foreground">{selectedService?.errorBudgetUsed}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Violations:</span>
                <span className="font-medium text-foreground">{selectedService?.violations}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Team:</span>
                <span className="font-medium text-foreground">{selectedService?.team}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Critical:</span>
                <span className="font-medium text-foreground">
                  {selectedService?.critical ? 'Yes' : 'No'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServiceHeatmap;