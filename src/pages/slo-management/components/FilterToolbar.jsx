import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

const FilterToolbar = ({ 
  filters, 
  onFiltersChange, 
  resultCount,
  onClearFilters,
  isMobile = false
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'healthy', label: 'Healthy' },
    { value: 'warning', label: 'Warning' },
    { value: 'critical', label: 'Critical' },
    { value: 'inactive', label: 'Inactive' }
  ];

  const sloTypeOptions = [
    { value: '', label: 'All Types' },
    { value: 'availability', label: 'Availability' },
    { value: 'latency', label: 'Latency' },
    { value: 'throughput', label: 'Throughput' },
    { value: 'error-rate', label: 'Error Rate' },
    { value: 'composite', label: 'Composite' }
  ];

  const sloCategoryOptions = [
    { value: '', label: 'All Categories' },
    { value: 'Latency', label: 'Latency' },
    { value: 'ErrorRate', label: 'Error Rate' },
    { value: 'Throughput', label: 'Throughput' },
    { value: 'Saturation', label: 'Saturation' }
  ];

  const authorOptions = [
    { value: '', label: 'All Authors' },
    { value: 'sarah.chen', label: 'Sarah Chen' },
    { value: 'mike.rodriguez', label: 'Mike Rodriguez' },
    { value: 'alex.kim', label: 'Alex Kim' },
    { value: 'priya.patel', label: 'Priya Patel' },
    { value: 'david.wilson', label: 'David Wilson' }
  ];

  const handleFilterChange = (key, value) => {
    onFiltersChange({
      ...filters,
      [key]: value
    });
  };

  const hasActiveFilters = Object.values(filters)?.some(value => 
    value !== '' && value !== null && value !== undefined
  );

  if (isMobile) {
    return (
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Icon name="Filter" size={18} />
            <span className="font-medium text-foreground">Filters</span>
            {hasActiveFilters && (
              <span className="bg-primary text-primary-foreground text-xs px-2 py-1 rounded-full">
                Active
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            iconName={isExpanded ? "ChevronUp" : "ChevronDown"}
            onClick={() => setIsExpanded(!isExpanded)}
          />
        </div>
        {isExpanded && (
          <div className="space-y-4">
            <Input
              type="search"
              placeholder="Search SLOs..."
              value={filters?.search || ''}
              onChange={(e) => handleFilterChange('search', e?.target?.value)}
            />

            <Select
              placeholder="Select status"
              options={statusOptions}
              value={filters?.status || ''}
              onChange={(value) => handleFilterChange('status', value)}
            />

            <Select
              placeholder="Select type"
              options={sloTypeOptions}
              value={filters?.sloType || ''}
              onChange={(value) => handleFilterChange('sloType', value)}
            />

            <Select
              placeholder="Select category"
              options={sloCategoryOptions}
              value={filters?.sloCategory || ''}
              onChange={(value) => handleFilterChange('sloCategory', value)}
            />

            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onClearFilters}
                disabled={!hasActiveFilters}
                iconName="X"
                iconPosition="left"
              >
                Clear
              </Button>
              <div className="text-sm text-muted-foreground">
                {resultCount} result{resultCount !== 1 ? 's' : ''}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-lg shadow-sm">
      {/* Enhanced Desktop Filter Layout */}
      <div className="p-4 lg:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between space-y-4 xl:space-y-0 xl:space-x-6">
          {/* Primary Filters Row */}
          <div className="flex flex-col lg:flex-row lg:items-center space-y-3 lg:space-y-0 lg:space-x-4 flex-1">
            {/* Search Input */}
            <div className="flex-1 max-w-sm xl:max-w-md">
              <Input
                type="search"
                placeholder="Search SLOs by name, description, or service..."
                value={filters?.search || ''}
                onChange={(e) => handleFilterChange('search', e?.target?.value)}
                className="h-10 lg:h-11"
              />
            </div>

            {/* Quick Filters */}
            <div className="flex flex-wrap gap-2 lg:gap-3">
              <Select
                placeholder="Status"
                options={statusOptions}
                value={filters?.status || ''}
                onChange={(value) => handleFilterChange('status', value)}
                className="w-full sm:w-36 lg:w-40"
              />

              <Select
                placeholder="Type"
                options={sloTypeOptions}
                value={filters?.sloType || ''}
                onChange={(value) => handleFilterChange('sloType', value)}
                className="w-full sm:w-36 lg:w-40"
              />

              <Select
                placeholder="Category"
                options={sloCategoryOptions}
                value={filters?.sloCategory || ''}
                onChange={(value) => handleFilterChange('sloCategory', value)}
                className="w-full sm:w-36 lg:w-40"
              />
            </div>

            {/* Expand Toggle */}
            <Button
              variant="outline"
              size="sm"
              iconName={isExpanded ? "ChevronUp" : "ChevronDown"}
              onClick={() => setIsExpanded(!isExpanded)}
              className="lg:ml-3"
            >
              <span className="hidden sm:inline mr-2">{isExpanded ? 'Less' : 'More'}</span>
              Filters
            </Button>
          </div>

          {/* Results and Actions */}
          <div className="flex items-center justify-between lg:justify-end space-x-4">
            <div className="text-sm text-muted-foreground font-medium">
              <span className="font-semibold text-foreground">{resultCount}</span> result{resultCount !== 1 ? 's' : ''}
            </div>
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={onClearFilters}
                iconName="X"
                iconPosition="left"
                className="text-destructive hover:text-destructive"
              >
                Clear All
              </Button>
            )}
          </div>
        </div>

        {/* Enhanced Advanced Filters */}
        {isExpanded && (
          <div className="mt-6 pt-6 border-t border-border">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
              <Select
                label="Category"
                placeholder="Select category"
                options={sloCategoryOptions}
                value={filters?.sloCategory || ''}
                onChange={(value) => handleFilterChange('sloCategory', value)}
              />

              <Select
                label="Author"
                placeholder="Select author"
                options={authorOptions}
                value={filters?.author || ''}
                onChange={(value) => handleFilterChange('author', value)}
              />

              <div>
                <label className="block text-sm font-semibold text-foreground mb-3">
                  Target Range (%)
                </label>
                <div className="flex items-center space-x-3">
                  <Input
                    type="number"
                    placeholder="Min"
                    value={filters?.targetMin || ''}
                    onChange={(e) => handleFilterChange('targetMin', e?.target?.value)}
                    className="w-20"
                    min="0"
                    max="100"
                  />
                  <span className="text-muted-foreground font-medium">to</span>
                  <Input
                    type="number"
                    placeholder="Max"
                    value={filters?.targetMax || ''}
                    onChange={(e) => handleFilterChange('targetMax', e?.target?.value)}
                    className="w-20"
                    min="0"
                    max="100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-foreground mb-3">
                  Filter Options
                </label>
                <div className="space-y-3">
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters?.criticalOnly || false}
                      onChange={(e) => handleFilterChange('criticalOnly', e?.target?.checked)}
                      className="w-4 h-4 text-primary bg-background border-border rounded focus:ring-primary focus:ring-2"
                    />
                    <span className="text-sm text-foreground">Critical SLOs only</span>
                  </label>
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters?.recentlyModified || false}
                      onChange={(e) => handleFilterChange('recentlyModified', e?.target?.checked)}
                      className="w-4 h-4 text-primary bg-background border-border rounded focus:ring-primary focus:ring-2"
                    />
                    <span className="text-sm text-foreground">Recently modified</span>
                  </label>
                </div>
              </div>

              <div className="md:col-span-2 xl:col-span-1">
                <label className="block text-sm font-semibold text-foreground mb-3">
                  Quick Actions
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleFilterChange('status', 'critical')}
                    className="text-error hover:text-error hover:bg-error/10"
                  >
                    Show Critical
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleFilterChange('status', 'healthy')}
                    className="text-success hover:text-success hover:bg-success/10"
                  >
                    Show Healthy
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FilterToolbar;