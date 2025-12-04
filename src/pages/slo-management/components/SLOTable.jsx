import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import { Checkbox } from '../../../components/ui/Checkbox';

const SLOTable = ({ 
  slos, 
  selectedSLOs, 
  onSelectSLO, 
  onSelectAll, 
  onSort, 
  sortConfig,
  onEdit,
  onDelete,
  onDuplicate,
  density = 'default',
  loading = false
}) => {
  const [hoveredRow, setHoveredRow] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const navigate = useNavigate();

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'text-success bg-success/10';
      case 'inactive':
        return 'text-warning bg-warning/10';
      case 'draft':
        return 'text-info bg-info/10';
      case 'archived':
        return 'text-muted-foreground bg-muted';
      default:
        return 'text-muted-foreground bg-muted';
    }
  };

  const getSortIcon = (column) => {
    if (sortConfig?.key !== column) {
      return <Icon name="ArrowUpDown" size={14} className="text-muted-foreground" />;
    }
    return sortConfig?.direction === 'asc' 
      ? <Icon name="ArrowUp" size={14} className="text-foreground" />
      : <Icon name="ArrowDown" size={14} className="text-foreground" />;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString)?.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const formatPercentage = (value) => {
    if (value === null || value === undefined || value === '') return 'N/A';
    
    // Convert to number if it's a string or other type
    const numValue = typeof value === 'number' ? value : parseFloat(value);
    
    // Check if conversion resulted in a valid number
    if (isNaN(numValue)) return 'N/A';
    
    return `${numValue?.toFixed(2)}%`;
  };

  const getRowHeight = () => {
    switch (density) {
      case 'compact':
        return 'h-10';
      case 'comfortable':
        return 'h-16';
      default:
        return 'h-12';
    }
  };

  const getPadding = () => {
    switch (density) {
      case 'compact':
        return 'px-3 py-2';
      case 'comfortable':
        return 'px-4 py-4';
      default:
        return 'px-4 py-3';
    }
  };

  const getCategoryBadgeColor = (category) => {
    switch (category?.toLowerCase()) {
      case 'latency':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'errorrate':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'throughput':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'saturation':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const formatCategoryLabel = (category) => {
    if (!category) return 'N/A';
    // Convert camelCase to readable format (e.g., ErrorRate -> Error Rate)
    return category?.replace(/([A-Z])/g, ' $1')?.trim();
  };

  const handleDelete = async (sloId) => {
    setDeletingId(sloId);
    try {
      await onDelete(sloId);
    } finally {
      setDeletingId(null);
    }
  };

  // ENHANCED: Implement the user's exact SLO status calculation logic
  const getSLOHealthStatus = (slo) => {
    // Get values from database (using correct field mappings)
    const actualPercentage = parseFloat(slo?.currentPercentage || slo?.actualPercentage || 0);
    const targetPercentage = parseFloat(slo?.targetPercentage || 95);
    const warningThreshold = parseFloat(slo?.warningThreshold || 97);
    
    // Apply the user's specified logic:
    // Rule 1: If Actual >= Target AND Actual >= Warning → Status = "Healthy" 
    if (actualPercentage >= targetPercentage && actualPercentage >= warningThreshold) {
      return {
        status: 'Healthy',
        color: 'text-green-600 bg-green-50 border-green-200',
        badgeColor: 'bg-green-500',
        textColor: 'text-green-600'
      };
    }
    // Rule 2: If Actual < Target → Status = "Critical"
    else if (actualPercentage < targetPercentage) {
      return {
        status: 'Critical',
        color: 'text-red-600 bg-red-50 border-red-200',
        badgeColor: 'bg-red-500',
        textColor: 'text-red-600'
      };
    }
    // Rule 3: If Actual >= Target AND Actual < Warning → Status = "Warning"
    else if (actualPercentage >= targetPercentage && actualPercentage < warningThreshold) {
      return {
        status: 'Warning',
        color: 'text-yellow-600 bg-yellow-50 border-yellow-200',
        badgeColor: 'bg-yellow-500',
        textColor: 'text-yellow-600'
      };
    }
    // Fallback for edge cases
    else {
      return {
        status: 'Unknown',
        color: 'text-gray-600 bg-gray-50 border-gray-200',
        badgeColor: 'bg-gray-500',
        textColor: 'text-gray-600'
      };
    }
  };

  // NEW: Calculate Error Budget Remaining using user's formula
  const calculateErrorBudgetRemaining = (targetPercentage, actualPercentage) => {
    // error_budget_allowed = 100 - target_percentage
    const errorBudgetAllowed = 100 - targetPercentage;
    
    // error_budget_utilized = GREATEST(0, target_percentage - actual_percentage)
    const errorBudgetUtilized = Math.max(0, targetPercentage - actualPercentage);
    
    // error_budget_remaining = error_budget_allowed - error_budget_utilized
    const errorBudgetRemaining = errorBudgetAllowed - errorBudgetUtilized;
    
    return {
      remaining: errorBudgetRemaining,
      allowed: errorBudgetAllowed,
      utilized: errorBudgetUtilized,
      percentageUsed: errorBudgetAllowed > 0 ? (errorBudgetUtilized / errorBudgetAllowed) * 100 : 0
    };
  };

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      {/* Enhanced Desktop Table with SLO Category column */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full min-w-[1300px]">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className={`${getPadding()} text-left w-12`}>
                <Checkbox
                  checked={selectedSLOs?.length === slos?.length && slos?.length > 0}
                  indeterminate={selectedSLOs?.length > 0 && selectedSLOs?.length < slos?.length}
                  onChange={onSelectAll}
                  disabled={loading}
                />
              </th>
              <th 
                className={`${getPadding()} text-left cursor-pointer hover:bg-muted/70 transition-micro min-w-[200px]`}
                onClick={() => onSort('name')}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-foreground">SLO Name</span>
                  {getSortIcon('name')}
                </div>
              </th>
              <th 
                className={`${getPadding()} text-left cursor-pointer hover:bg-muted/70 transition-micro min-w-[130px]`}
                onClick={() => onSort('sloCategory')}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-foreground">Category</span>
                  {getSortIcon('sloCategory')}
                </div>
              </th>
              <th 
                className={`${getPadding()} text-left cursor-pointer hover:bg-muted/70 transition-micro min-w-[100px]`}
                onClick={() => onSort('targetPercentage')}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-foreground">Target</span>
                  {getSortIcon('targetPercentage')}
                </div>
              </th>
              <th 
                className={`${getPadding()} text-left cursor-pointer hover:bg-muted/70 transition-micro min-w-[120px]`}
                onClick={() => onSort('actualPercentage')}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-foreground">Actual</span>
                  {getSortIcon('actualPercentage')}
                </div>
              </th>
              <th className={`${getPadding()} text-left min-w-[100px]`}>
                <span className="text-sm font-semibold text-foreground">Warning</span>
              </th>
              <th 
                className={`${getPadding()} text-left cursor-pointer hover:bg-muted/70 transition-micro min-w-[120px]`}
                onClick={() => onSort('healthStatus')}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-foreground">Status</span>
                  {getSortIcon('healthStatus')}
                </div>
              </th>
              <th className={`${getPadding()} text-left min-w-[180px]`}>
                <span className="text-sm font-semibold text-foreground">Error Budget Remaining</span>
              </th>
              <th 
                className={`${getPadding()} text-left cursor-pointer hover:bg-muted/70 transition-micro min-w-[140px]`}
                onClick={() => onSort('updatedAt')}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-foreground">Last Modified</span>
                  {getSortIcon('updatedAt')}
                </div>
              </th>
              <th className={`${getPadding()} text-right min-w-[160px]`}>
                <span className="text-sm font-semibold text-foreground">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {slos?.map((slo) => {
              const healthStatus = getSLOHealthStatus(slo);
              const actualPercentage = parseFloat(slo?.currentPercentage || slo?.actualPercentage || 0);
              const targetPercentage = parseFloat(slo?.targetPercentage || 95);
              const warningThreshold = parseFloat(slo?.warningThreshold || 97);
              
              // NEW: Calculate error budget remaining using user's formula
              const errorBudget = calculateErrorBudgetRemaining(targetPercentage, actualPercentage);

              return (
                <tr
                  key={slo?.id}
                  className={`group border-b border-border hover:bg-muted/30 transition-micro ${getRowHeight()}`}
                  onMouseEnter={() => setHoveredRow(slo?.id)}
                  onMouseLeave={() => setHoveredRow(null)}
                >
                  <td className={getPadding()}>
                    <Checkbox
                      checked={selectedSLOs?.includes(slo?.id)}
                      onChange={() => onSelectSLO(slo?.id)}
                      disabled={loading}
                    />
                  </td>
                  <td className={getPadding()}>
                    <Link 
                      to={`/slo-details/${slo?.id}`}
                      className="font-semibold text-foreground hover:text-primary transition-micro truncate block max-w-[200px]"
                      title={slo?.name}
                    >
                      {slo?.name}
                    </Link>
                  </td>
                  <td className={getPadding()}>
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${getCategoryBadgeColor(slo?.sloCategory)}`}>
                      {formatCategoryLabel(slo?.sloCategory)}
                    </span>
                  </td>
                  <td className={getPadding()}>
                    <span className="text-sm font-semibold text-foreground">
                      {formatPercentage(targetPercentage)}
                    </span>
                  </td>
                  <td className={getPadding()}>
                    <span className={`text-sm font-bold ${healthStatus?.textColor}`}>
                      {formatPercentage(actualPercentage)}
                    </span>
                  </td>
                  <td className={getPadding()}>
                    <span className="text-sm font-medium text-foreground">
                      {formatPercentage(warningThreshold)}
                    </span>
                  </td>
                  <td className={getPadding()}>
                    <div className="flex items-center space-x-3">
                      <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold border ${healthStatus?.color}`}>
                        <div className={`w-2 h-2 rounded-full ${healthStatus?.badgeColor} mr-2`}></div>
                        {healthStatus?.status}
                      </span>
                    </div>
                  </td>
                  <td className={getPadding()}>
                    <div className="flex items-center space-x-3">
                      <div className="flex-1 bg-muted rounded-full h-2.5 min-w-[80px]">
                        <div 
                          className={`h-2.5 rounded-full transition-all ${
                            errorBudget?.percentageUsed >= 80 ? 'bg-error' : 
                            errorBudget?.percentageUsed >= 50 ? 'bg-warning' : 'bg-success'
                          }`}
                          style={{ width: `${Math.max(0, Math.min(100 - errorBudget?.percentageUsed, 100))}%` }}
                        ></div>
                      </div>
                      <span className={`text-xs font-medium min-w-[5rem] ${
                        errorBudget?.remaining < 0 ? 'text-error' : 'text-muted-foreground'
                      }`}>
                        {formatPercentage(errorBudget?.remaining)}
                      </span>
                    </div>
                  </td>
                  <td className={getPadding()}>
                    <div className="flex flex-col">
                      <span className="text-sm text-foreground font-medium">{formatDate(slo?.updatedAt)}</span>
                      {density !== 'compact' && (
                        <span className="text-xs text-muted-foreground">by {slo?.author || 'Unknown'}</span>
                      )}
                    </div>
                  </td>
                  <td className={`${getPadding()} text-right`}>
                    <div className="flex items-center justify-end space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        iconName="Eye"
                        onClick={() => navigate(`/slo-details/${slo?.id}`)}
                        disabled={loading}
                        className="hover:bg-primary/10 text-primary"
                        title="View SLO Details"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        iconName="Edit3"
                        onClick={() => onEdit(slo?.id)}
                        disabled={loading}
                        className="hover:bg-blue-500/10 text-blue-600"
                        title="Edit SLO"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        iconName={deletingId === slo?.id ? "Loader2" : "Trash2"}
                        onClick={() => handleDelete(slo?.id)}
                        disabled={loading || deletingId === slo?.id}
                        className={`text-error hover:text-error hover:bg-error/10 ${deletingId === slo?.id ? 'animate-spin' : ''}`}
                        title="Delete SLO"
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Enhanced Tablet View with SLO Category */}
      <div className="hidden md:block lg:hidden overflow-x-auto">
        <table className="w-full min-w-[850px]">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className={`${getPadding()} text-left w-12`}>
                <Checkbox
                  checked={selectedSLOs?.length === slos?.length && slos?.length > 0}
                  indeterminate={selectedSLOs?.length > 0 && selectedSLOs?.length < slos?.length}
                  onChange={onSelectAll}
                  disabled={loading}
                />
              </th>
              <th className={`${getPadding()} text-left`}>
                <span className="text-sm font-medium text-foreground">SLO</span>
              </th>
              <th className={`${getPadding()} text-left`}>
                <span className="text-sm font-medium text-foreground">Performance Metrics</span>
              </th>
              <th className={`${getPadding()} text-left`}>
                <span className="text-sm font-medium text-foreground">Status</span>
              </th>
              <th className={`${getPadding()} text-right`}>
                <span className="text-sm font-medium text-foreground">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {slos?.map((slo) => {
              const healthStatus = getSLOHealthStatus(slo);
              const actualPercentage = parseFloat(slo?.currentPercentage || slo?.actualPercentage || 0);
              const targetPercentage = parseFloat(slo?.targetPercentage || 95);
              const warningThreshold = parseFloat(slo?.warningThreshold || 97);
              
              // NEW: Calculate error budget remaining using user's formula
              const errorBudget = calculateErrorBudgetRemaining(targetPercentage, actualPercentage);
              
              return (
                <tr key={slo?.id} className="group border-b border-border hover:bg-muted/30 transition-micro">
                  <td className={getPadding()}>
                    <Checkbox
                      checked={selectedSLOs?.includes(slo?.id)}
                      onChange={() => onSelectSLO(slo?.id)}
                      disabled={loading}
                    />
                  </td>
                  <td className={getPadding()}>
                    <div className="space-y-2">
                      <Link 
                        to={`/slo-details/${slo?.id}`}
                        className="font-medium text-foreground hover:text-primary transition-micro"
                      >
                        {slo?.name}
                      </Link>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${getCategoryBadgeColor(slo?.sloCategory)}`}>
                        {formatCategoryLabel(slo?.sloCategory)}
                      </span>
                    </div>
                  </td>
                  <td className={getPadding()}>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Target:</span>
                        <span className="font-medium">{formatPercentage(targetPercentage)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Actual:</span>
                        <span className={`font-semibold ${healthStatus?.textColor}`}>
                          {formatPercentage(actualPercentage)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Warning:</span>
                        <span className="font-medium">{formatPercentage(warningThreshold)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Budget Remaining:</span>
                        <span className={`font-semibold ${errorBudget?.remaining < 0 ? 'text-error' : 'text-foreground'}`}>
                          {formatPercentage(errorBudget?.remaining)}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className={getPadding()}>
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${healthStatus?.color}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${healthStatus?.badgeColor} mr-1.5`}></div>
                      {healthStatus?.status}
                    </span>
                  </td>
                  <td className={`${getPadding()} text-right`}>
                    <div className="flex items-center justify-end space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        iconName="Eye"
                        onClick={() => navigate(`/slo-details/${slo?.id}`)}
                        disabled={loading}
                        title="View Details"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        iconName="Edit3"
                        onClick={() => onEdit(slo?.id)}
                        disabled={loading}
                        title="Edit SLO"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        iconName={deletingId === slo?.id ? "Loader2" : "Trash2"}
                        onClick={() => handleDelete(slo?.id)}
                        disabled={loading || deletingId === slo?.id}
                        className={`text-error hover:text-error ${deletingId === slo?.id ? 'animate-spin' : ''}`}
                        title="Delete SLO"
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Enhanced Mobile Card Layout with SLO Category */}
      <div className="md:hidden space-y-4 p-4">
        {slos?.map((slo) => {
          const healthStatus = getSLOHealthStatus(slo);
          const actualPercentage = parseFloat(slo?.currentPercentage || slo?.actualPercentage || 0);
          const targetPercentage = parseFloat(slo?.targetPercentage || 95);
          const warningThreshold = parseFloat(slo?.warningThreshold || 97);
          
          // NEW: Calculate error budget remaining using user's formula
          const errorBudget = calculateErrorBudgetRemaining(targetPercentage, actualPercentage);
          
          return (
            <div key={slo?.id} className="bg-card border border-border rounded-lg p-4 hover:shadow-md transition-all">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-start space-x-3 flex-1 min-w-0">
                  <Checkbox
                    checked={selectedSLOs?.includes(slo?.id)}
                    onChange={() => onSelectSLO(slo?.id)}
                    className="mt-1 flex-shrink-0"
                    disabled={loading}
                  />
                  <div className="flex-1 min-w-0">
                    <Link 
                      to={`/slo-details/${slo?.id}`}
                      className="font-semibold text-foreground hover:text-primary transition-micro block truncate"
                    >
                      {slo?.name}
                    </Link>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border mt-2 ${getCategoryBadgeColor(slo?.sloCategory)}`}>
                      {formatCategoryLabel(slo?.sloCategory)}
                    </span>
                  </div>
                </div>
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border flex-shrink-0 ${healthStatus?.color}`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${healthStatus?.badgeColor} mr-1.5`}></div>
                  {healthStatus?.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <span className="text-xs text-muted-foreground">Target</span>
                  <p className="text-sm font-semibold text-foreground mt-1">
                    {formatPercentage(targetPercentage)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Budget Remaining</span>
                  <p className={`text-sm font-semibold mt-1 ${errorBudget?.remaining < 0 ? 'text-error' : 'text-foreground'}`}>
                    {formatPercentage(errorBudget?.remaining)}
                  </p>
                </div>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 mb-4">
                <h4 className="text-sm font-medium text-foreground mb-2">Performance Metrics</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Actual Performance</span>
                    <span className={`text-sm font-bold ${healthStatus?.textColor}`}>
                      {formatPercentage(actualPercentage)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Warning Threshold</span>
                    <span className="text-sm font-medium text-foreground">
                      {formatPercentage(warningThreshold)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Computed Status</span>
                    <span className={`text-sm font-semibold ${healthStatus?.textColor}`}>
                      {healthStatus?.status}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">Error Budget Remaining</span>
                  <span className={`text-xs font-medium ${errorBudget?.remaining < 0 ? 'text-error' : 'text-muted-foreground'}`}>
                    {formatPercentage(errorBudget?.remaining)} of {formatPercentage(errorBudget?.allowed)}
                  </span>
                </div>
                <div className="bg-muted rounded-full h-2.5">
                  <div 
                    className={`h-2.5 rounded-full transition-all ${
                      errorBudget?.percentageUsed >= 80 ? 'bg-error' : 
                      errorBudget?.percentageUsed >= 50 ? 'bg-warning' : 'bg-success'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100 - errorBudget?.percentageUsed, 100))}%` }}
                  ></div>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-muted-foreground">Modified</span>
                  <p className="text-sm text-foreground font-medium">{formatDate(slo?.updatedAt)}</p>
                </div>
                <div className="flex items-center space-x-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName="Eye"
                    onClick={() => navigate(`/slo-details/${slo?.id}`)}
                    disabled={loading}
                    title="View Details"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName="Edit3"
                    onClick={() => onEdit(slo?.id)}
                    disabled={loading}
                    title="Edit SLO"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName={deletingId === slo?.id ? "Loader2" : "Trash2"}
                    onClick={() => handleDelete(slo?.id)}
                    disabled={loading || deletingId === slo?.id}
                    className={`text-error hover:text-error ${deletingId === slo?.id ? 'animate-spin' : ''}`}
                    title="Delete SLO"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {slos?.length === 0 && !loading && (
        <div className="text-center py-12">
          <Icon name="Target" size={48} className="text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">No SLOs found</h3>
          <p className="text-muted-foreground mb-4">
            Get started by creating your first Service Level Objective
          </p>
          <Link to="/create-slo">
            <Button variant="default" iconName="Plus" iconPosition="left">
              Create SLO
            </Button>
          </Link>
        </div>
      )}
      {loading && slos?.length === 0 && (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading SLOs...</p>
        </div>
      )}
    </div>
  );
};

export default SLOTable;