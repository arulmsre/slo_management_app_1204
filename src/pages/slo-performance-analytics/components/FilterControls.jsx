import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import { Checkbox } from '../../../components/ui/Checkbox';

const FilterControls = ({ 
  filters, 
  onFilterChange, 
  onResetFilters,
  isExpanded,
  onToggleExpanded 
}) => {
  const serviceOptions = [
    'User Authentication',
    'Payment Processing',
    'Order Management',
    'Notification Service',
    'Search API',
    'Recommendation Engine',
    'Analytics Service',
    'File Storage'
  ];

  const teamOptions = [
    'Platform Team',
    'Payment Team',
    'User Experience',
    'Data Engineering',
    'Infrastructure',
    'Security Team'
  ];

  const sloTypeOptions = [
    'Availability',
    'Latency',
    'Error Rate',
    'Throughput',
    'Custom Metric'
  ];

  const criticalityOptions = [
    'Critical',
    'High',
    'Medium',
    'Low'
  ];

  const handleMultiSelectChange = (filterKey, value, checked) => {
    const currentValues = filters?.[filterKey] || [];
    const newValues = checked 
      ? [...currentValues, value]
      : currentValues?.filter(v => v !== value);
    
    onFilterChange(filterKey, newValues);
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">
          Analytics Filters
        </h3>
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            iconName="RotateCcw"
            iconPosition="left"
            onClick={onResetFilters}
          >
            Reset
          </Button>
          <Button
            variant="ghost"
            size="sm"
            iconName={isExpanded ? "ChevronUp" : "ChevronDown"}
            onClick={onToggleExpanded}
          />
        </div>
      </div>
      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Services Filter */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-3">
              Services
            </label>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {serviceOptions?.map((service) => (
                <Checkbox
                  key={service}
                  label={service}
                  checked={filters?.services?.includes(service) || false}
                  onChange={(e) => handleMultiSelectChange('services', service, e?.target?.checked)}
                  size="sm"
                />
              ))}
            </div>
          </div>

          {/* Teams Filter */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-3">
              Teams
            </label>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {teamOptions?.map((team) => (
                <Checkbox
                  key={team}
                  label={team}
                  checked={filters?.teams?.includes(team) || false}
                  onChange={(e) => handleMultiSelectChange('teams', team, e?.target?.checked)}
                  size="sm"
                />
              ))}
            </div>
          </div>

          {/* SLO Types Filter */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-3">
              SLO Types
            </label>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {sloTypeOptions?.map((type) => (
                <Checkbox
                  key={type}
                  label={type}
                  checked={filters?.sloTypes?.includes(type) || false}
                  onChange={(e) => handleMultiSelectChange('sloTypes', type, e?.target?.checked)}
                  size="sm"
                />
              ))}
            </div>
          </div>

          {/* Criticality Filter */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-3">
              Criticality
            </label>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {criticalityOptions?.map((level) => (
                <Checkbox
                  key={level}
                  label={level}
                  checked={filters?.criticality?.includes(level) || false}
                  onChange={(e) => handleMultiSelectChange('criticality', level, e?.target?.checked)}
                  size="sm"
                />
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Active Filters Summary */}
      {!isExpanded && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(filters)?.map(([key, values]) => 
            values && values?.length > 0 && (
              <div key={key} className="flex items-center space-x-1 bg-primary/10 text-primary px-2 py-1 rounded-full text-xs">
                <span className="capitalize">{key}:</span>
                <span className="font-medium">{values?.length}</span>
                <button
                  onClick={() => onFilterChange(key, [])}
                  className="hover:bg-primary/20 rounded-full p-0.5"
                >
                  <Icon name="X" size={12} />
                </button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

export default FilterControls;