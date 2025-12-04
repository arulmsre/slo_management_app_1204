import React from 'react';
import Select from '../../../components/ui/Select';

import Button from '../../../components/ui/Button';

const FilterControls = ({ 
  filters, 
  onFilterChange, 
  onRefresh, 
  onReset,
  isLoading = false,
  applicationOptions = []
}) => {
  const timeRangeOptions = [
    { value: '30', label: 'Last 30 Days' },
    { value: '60', label: 'Last 60 Days' },
    { value: '90', label: 'Last 90 Days' },
    { value: '120', label: 'Last 120 Days' },
    { value: '150', label: 'Last 150 Days' },
    { value: '180', label: 'Last 180 Days' }
  ];

  const applicationOptionsWithAll = [
    { value: 'all', label: 'All Applications' },
    ...applicationOptions
  ];

  return (
    <div className="bg-card rounded-lg shadow-elevation-1 p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">Dashboard Filters</h3>
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            iconName="RotateCcw"
            onClick={onReset}
            disabled={isLoading}
          >
            Reset
          </Button>
          <Button
            variant="outline"
            size="sm"
            iconName="RefreshCw"
            onClick={onRefresh}
            loading={isLoading}
          >
            Refresh
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Select
          label="Application"
          options={applicationOptionsWithAll}
          value={filters?.application}
          onChange={(value) => onFilterChange('application', value)}
          className="min-w-0"
        />

        <Select
          label="Time Range"
          options={timeRangeOptions}
          value={filters?.timeRange}
          onChange={(value) => onFilterChange('timeRange', value)}
          className="min-w-0"
        />

        <div className="flex items-end">
          <Button
            variant="default"
            size="default"
            iconName="Filter"
            iconPosition="left"
            onClick={() => onFilterChange('apply', true)}
            disabled={isLoading}
            className="w-full"
          >
            Apply Filters
          </Button>
        </div>
      </div>
      {filters?.application !== 'all' && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="flex items-center space-x-2 text-sm">
            <span className="text-muted-foreground">Active filters:</span>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center px-2 py-1 rounded-md bg-primary/10 text-primary text-xs">
                Application: {applicationOptionsWithAll?.find(opt => opt?.value === filters?.application)?.label}
                <button
                  onClick={() => onFilterChange('application', 'all')}
                  className="ml-1 hover:text-primary/80"
                >
                  ×
                </button>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FilterControls;