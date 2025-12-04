import React from 'react';

import Button from '../../../components/ui/Button';

const ViewControls = ({ 
  density, 
  onDensityChange, 
  viewMode, 
  onViewModeChange,
  className = ""
}) => {
  const densityOptions = [
    { value: 'compact', label: 'Compact', icon: 'Minus' },
    { value: 'default', label: 'Default', icon: 'Equal' },
    { value: 'comfortable', label: 'Comfortable', icon: 'Plus' }
  ];

  const viewModeOptions = [
    { value: 'table', label: 'Table View', icon: 'Table' },
    { value: 'grid', label: 'Grid View', icon: 'Grid3X3' }
  ];

  return (
    <div className={`flex items-center space-x-2 lg:space-x-3 ${className}`}>
      {/* Enhanced View Mode Toggle for Desktop */}
      <div className="hidden sm:flex items-center bg-muted rounded-lg p-1">
        {viewModeOptions?.map((option) => (
          <Button
            key={option?.value}
            variant={viewMode === option?.value ? "default" : "ghost"}
            size="sm"
            iconName={option?.icon}
            onClick={() => onViewModeChange(option?.value)}
            className="px-2 lg:px-4 h-8 lg:h-9"
            title={option?.label}
          >
            <span className="hidden lg:inline ml-2 text-sm">{option?.label}</span>
          </Button>
        ))}
      </div>
      
      {/* Enhanced Density Control */}
      <div className="flex items-center bg-muted rounded-lg p-1">
        {densityOptions?.map((option) => (
          <Button
            key={option?.value}
            variant={density === option?.value ? "default" : "ghost"}
            size="sm"
            iconName={option?.icon}
            onClick={() => onDensityChange(option?.value)}
            title={option?.label}
            className="px-2 lg:px-3 h-8 lg:h-9"
          />
        ))}
      </div>
      
      {/* Enhanced Export/Actions for Desktop */}
      <div className="hidden xl:flex items-center space-x-2">
        <Button
          variant="outline"
          size="sm"
          iconName="Download"
          title="Export SLOs"
          className="h-8 lg:h-9 px-3"
        >
          <span className="hidden lg:inline ml-2">Export</span>
        </Button>
        
        <Button
          variant="outline" 
          size="sm"
          iconName="Filter"
          title="Advanced Filters"
          className="h-8 lg:h-9 px-3"
        >
          <span className="hidden lg:inline ml-2">Filter</span>
        </Button>
      </div>
    </div>
  );
};

export default ViewControls;