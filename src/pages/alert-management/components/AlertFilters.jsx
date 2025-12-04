import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Select from '../../../components/ui/Select';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';

const AlertFilters = ({ 
  filters, 
  teams, 
  onFilterChange, 
  onSearch, 
  onReset, 
  onRefresh, 
  isLoading, 
  className 
}) => {
  const [searchTerm, setSearchTerm] = useState(filters?.search || '');

  const statusOptions = [
    { value: 'all', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'acknowledged', label: 'Acknowledged' },
    { value: 'resolved', label: 'Resolved' },
    { value: 'suppressed', label: 'Suppressed' }
  ];

  const priorityOptions = [
    { value: 'all', label: 'All Priorities' },
    { value: 'critical', label: 'Critical' },
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' }
  ];

  const teamOptions = [
    { value: 'all', label: 'All Teams' },
    ...teams
  ];

  const handleSearch = (e) => {
    e?.preventDefault();
    onSearch(searchTerm);
  };

  const handleSearchChange = (e) => {
    const value = e?.target?.value;
    setSearchTerm(value);
    
    // Real-time search with debounce
    clearTimeout(window.searchTimeout);
    window.searchTimeout = setTimeout(() => {
      onSearch(value);
    }, 300);
  };

  const hasActiveFilters = 
    filters?.application !== 'all' ||
    filters?.status !== 'all' ||
    filters?.priority !== 'all' ||
    filters?.assignedTeam !== 'all' ||
    filters?.search ||
    filters?.dateFrom ||
    filters?.dateTo;

  return (
    <div className={`bg-card border border-border rounded-lg overflow-hidden ${className}`}>
      {/* Desktop-optimized header */}
      <div className="bg-muted/25 px-4 lg:px-6 py-4 border-b border-border">
        <div className="flex items-center justify-between">
          <h3 className="text-base lg:text-lg font-semibold text-foreground flex items-center space-x-2">
            <Icon name="Filter" size={18} />
            <span>Filters</span>
          </h3>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isLoading}
              iconName="RefreshCw"
              iconPosition="left"
              className="text-xs"
            >
              <span className="hidden lg:inline">Refresh</span>
            </Button>
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={onReset}
                disabled={isLoading}
                className="text-xs"
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="p-4 lg:p-6 space-y-6">
        {/* Search Bar - Priority position */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2">
            <Icon name="Search" size={14} className="inline mr-1" />
            Search Alerts
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Icon name="Search" size={16} className="text-muted-foreground" />
            </div>
            <Input
              type="text"
              value={searchTerm}
              onChange={handleSearchChange}
              placeholder="Search by name, message, or service..."
              className="pl-10"
            />
          </div>
        </div>

        {/* Quick Status Filters */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-3">
            <Icon name="Activity" size={14} className="inline mr-1" />
            Quick Status
          </label>
          <div className="grid grid-cols-2 gap-2">
            {statusOptions?.slice(1)?.map((status) => (
              <button
                key={status?.value}
                onClick={() => onFilterChange('status', status?.value)}
                className={`px-3 py-2 text-sm rounded-md border transition-colors ${
                  filters?.status === status?.value
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background border-border hover:bg-muted/50'
                }`}
              >
                {status?.label}
              </button>
            ))}
          </div>
        </div>

        {/* Priority Filters */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2">
            <Icon name="AlertTriangle" size={14} className="inline mr-1" />
            Priority Level
          </label>
          <Select
            value={filters?.priority}
            options={priorityOptions}
            onChange={(value) => onFilterChange('priority', value)}
            placeholder="Select priority"
            className="w-full"
          />
        </div>

        {/* Team Assignment */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2">
            <Icon name="Users" size={14} className="inline mr-1" />
            Assigned Team
          </label>
          <Select
            value={filters?.assignedTeam}
            options={teamOptions}
            onChange={(value) => onFilterChange('assignedTeam', value)}
            placeholder="Select team"
            className="w-full"
          />
        </div>

        {/* Application Filter Display */}
        {filters?.application !== 'all' && (
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">
              <Icon name="Package" size={14} className="inline mr-1" />
              Application
            </label>
            <div className="flex items-center justify-between px-3 py-2 border border-border rounded-md bg-muted/50">
              <span className="text-sm font-medium text-foreground">{filters?.application}</span>
              <button
                onClick={() => onFilterChange('application', 'all')}
                className="text-muted-foreground hover:text-foreground"
                title="Clear application filter"
              >
                <Icon name="X" size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Date Range Filters */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-3">
            <Icon name="Calendar" size={14} className="inline mr-1" />
            Date Range
          </label>
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-muted-foreground mb-1">From</label>
              <Input
                type="date"
                value={filters?.dateFrom}
                onChange={(e) => onFilterChange('dateFrom', e?.target?.value)}
                max={filters?.dateTo || undefined}
                className="w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">To</label>
              <Input
                type="date"
                value={filters?.dateTo}
                onChange={(e) => onFilterChange('dateTo', e?.target?.value)}
                min={filters?.dateFrom || undefined}
                max={new Date()?.toISOString()?.split('T')?.[0]}
                className="w-full text-sm"
              />
            </div>
          </div>
        </div>

        {/* Active Filters Summary */}
        {hasActiveFilters && (
          <div className="pt-4 border-t border-border">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <Icon name="Filter" size={14} />
                <span>Active filters</span>
              </div>
              <button
                onClick={onReset}
                className="text-primary hover:text-primary/80 text-sm underline"
              >
                Clear all
              </button>
            </div>
            
            {/* Filter tags */}
            <div className="flex flex-wrap gap-2 mt-3">
              {filters?.status !== 'all' && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-primary/10 text-primary">
                  Status: {filters?.status}
                  <button 
                    onClick={() => onFilterChange('status', 'all')}
                    className="ml-1 hover:text-primary/70"
                  >
                    <Icon name="X" size={10} />
                  </button>
                </span>
              )}
              {filters?.priority !== 'all' && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-warning/10 text-warning">
                  Priority: {filters?.priority}
                  <button 
                    onClick={() => onFilterChange('priority', 'all')}
                    className="ml-1 hover:text-warning/70"
                  >
                    <Icon name="X" size={10} />
                  </button>
                </span>
              )}
              {filters?.search && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-info/10 text-info">
                  Search: "{filters?.search}"
                  <button 
                    onClick={() => onSearch('')}
                    className="ml-1 hover:text-info/70"
                  >
                    <Icon name="X" size={10} />
                  </button>
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AlertFilters;