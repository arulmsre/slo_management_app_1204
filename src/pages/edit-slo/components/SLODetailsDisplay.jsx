import React from 'react';
import Icon from '../../../components/AppIcon';

const SLODetailsDisplay = ({ sloData, onNavigateToAnalytics }) => {
  if (!sloData) return null;

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'text-success bg-success/10 border-success/20';
      case 'draft':
        return 'text-warning bg-warning/10 border-warning/20';
      case 'archived':
        return 'text-muted-foreground bg-muted/10 border-muted/20';
      case 'inactive':
        return 'text-destructive bg-destructive/10 border-destructive/20';
      default:
        return 'text-muted-foreground bg-muted/10 border-muted/20';
    }
  };

  const getSloTypeColor = (type) => {
    return type === 'composite' ?'text-primary bg-primary/10 border-primary/20' :'text-secondary bg-secondary/10 border-secondary/20';
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not set';
    return new Date(dateString)?.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const calculateErrorBudget = () => {
    const target = parseFloat(sloData?.targetPercentage || sloData?.target_percentage);
    return target ? (100 - target)?.toFixed(2) : '0.00';
  };

  // FIXED: Create a comprehensive SLI summary that works for both simple and composite SLOs
  const getSLIsForDisplay = () => {
    const sloType = sloData?.sloType || sloData?.slo_type;
    
    // If we have SLIs from the database, use them
    if (sloData?.slis && Array.isArray(sloData?.slis) && sloData?.slis?.length > 0) {
      return sloData?.slis;
    }
    
    // For simple SLOs without explicit SLIs, create a virtual SLI from SLO data
    if (sloType === 'simple') {
      return [{
        id: 'simple-sli-1',
        name: sloData?.name || 'Simple SLI',
        service: sloData?.application || 'Unknown Service',
        sliUrl: sloData?.sliUrl || sloData?.sli_url || 'Not specified',
        isCritical: sloData?.criticalSlo || sloData?.critical_slo || false,
        callType: 'simple',
        sequence: 1,
        status: 'healthy',
        threshold: sloData?.targetPercentage || sloData?.target_percentage || 0,
        weight: 1,
        apiEndpoint: sloData?.sliUrl || sloData?.sli_url || '',
        errorBudgetAllocated: sloData?.errorBudget || 0,
        errorBudgetConsumed: 0,
        metricSource: sloData?.metricSource || sloData?.metric_source || 'Not specified',
        metricQuery: sloData?.metricQuery || sloData?.metric_query || 'Not specified'
      }];
    }
    
    return [];
  };

  const displaySLIs = getSLIsForDisplay();
  const sloType = sloData?.sloType || sloData?.slo_type;

  return (
    <div className="bg-card border border-border rounded-lg p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
            <Icon name="Target" size={24} className="text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">{sloData?.name}</h2>
            <p className="text-sm text-muted-foreground">{sloData?.description}</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          {sloData?.criticalSlo || sloData?.critical_slo ? (
            <span className="text-xs bg-destructive/10 text-destructive px-2 py-1 rounded border border-destructive/20">
              Critical SLO
            </span>
          ) : null}
          
          <span className={`text-xs font-medium px-2 py-1 rounded border ${getStatusColor(sloData?.status)}`}>
            {sloData?.status?.charAt(0)?.toUpperCase() + sloData?.status?.slice(1)}
          </span>
          
          <span className={`text-xs font-medium px-2 py-1 rounded border ${getSloTypeColor(sloType)}`}>
            {sloType?.charAt(0)?.toUpperCase() + sloType?.slice(1)} SLO
          </span>
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
        <div className="text-center">
          <div className="text-2xl font-bold text-primary">
            {sloData?.targetPercentage || sloData?.target_percentage || 'N/A'}%
          </div>
          <div className="text-xs text-muted-foreground">Target</div>
        </div>
        
        <div className="text-center">
          <div className="text-2xl font-bold text-warning">
            {sloData?.warningThreshold || sloData?.warning_percentage || 'N/A'}%
          </div>
          <div className="text-xs text-muted-foreground">Warning</div>
        </div>
        
        <div className="text-center">
          <div className="text-2xl font-bold text-destructive">
            {calculateErrorBudget()}%
          </div>
          <div className="text-xs text-muted-foreground">Error Budget</div>
        </div>
        
        <div className="text-center">
          <div className="text-2xl font-bold text-foreground">
            {sloData?.currentPercentage || sloData?.current_percentage || 'N/A'}%
          </div>
          <div className="text-xs text-muted-foreground">Current</div>
        </div>
        
        <div className="text-center">
          <div className="text-2xl font-bold text-foreground">
            v{sloData?.version || '1.0'}
          </div>
          <div className="text-xs text-muted-foreground">Version</div>
        </div>
        
        <div className="text-center">
          <div className="text-2xl font-bold text-foreground">
            {displaySLIs?.length || 0}
          </div>
          <div className="text-xs text-muted-foreground">
            {sloType === 'composite' ? 'SLIs' : 'SLI'}
          </div>
        </div>
      </div>

      {/* Detailed Information Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Basic Information */}
        <div className="space-y-3">
          <h4 className="font-semibold text-foreground">Basic Information</h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Application:</span>
              <span className="font-medium text-foreground">{sloData?.application || 'Not specified'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Qualifier:</span>
              <span className="font-medium text-foreground">{sloData?.qualifier || 'None'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Author:</span>
              <span className="font-medium text-foreground">{sloData?.author || 'Not specified'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Metric Source:</span>
              <span className="font-medium text-foreground capitalize">
                {sloData?.metricSource || sloData?.metric_source || 'Not specified'}
              </span>
            </div>
          </div>
        </div>

        {/* Schedule & Lifecycle */}
        <div className="space-y-3">
          <h4 className="font-semibold text-foreground">Schedule & Lifecycle</h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Effective Date:</span>
              <span className="font-medium text-foreground">
                {formatDate(sloData?.effectiveDate || sloData?.effective_date)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">End Date:</span>
              <span className="font-medium text-foreground">
                {formatDate(sloData?.endDate || sloData?.end_date)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Timezone:</span>
              <span className="font-medium text-foreground">{sloData?.timezone || 'UTC'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Evaluation Window:</span>
              <span className="font-medium text-foreground">
                {sloData?.evaluationWindow || sloData?.evaluation_window || 'Not specified'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ENHANCED: SLI Details Section - Now works for BOTH simple and composite SLOs */}
      {displaySLIs?.length > 0 && (
        <div className="mt-6 pt-4 border-t border-border">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-foreground">
              {sloType === 'simple' ? 'SLI Details' : 'SLI Summary'}
            </h4>
            <span className="text-sm text-muted-foreground">
              {displaySLIs?.length} SLI{displaySLIs?.length !== 1 ? 's' : ''} configured
            </span>
          </div>

          {/* Enhanced SLI Display */}
          <div className="space-y-4">
            {displaySLIs?.slice(0, sloType === 'simple' ? 1 : 6)?.map((sli, index) => (
              <div key={sli?.id || index} className="bg-muted/20 rounded-lg border p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* SLI Basic Info */}
                  <div>
                    <div className="flex items-center space-x-2 mb-2">
                      <Icon name="Activity" size={16} className="text-primary" />
                      <span className="font-medium text-foreground">
                        {sli?.name}
                      </span>
                      {sli?.isCritical || sli?.is_critical ? (
                        <Icon name="AlertTriangle" size={14} className="text-destructive" />
                      ) : null}
                    </div>
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Service:</span>
                        <span className="text-foreground">{sli?.service}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Type:</span>
                        <span className="text-foreground capitalize">{sli?.callType || sli?.call_type || 'simple'}</span>
                      </div>
                    </div>
                  </div>

                  {/* SLI Performance Metrics */}
                  <div>
                    <h6 className="font-medium text-foreground mb-2 flex items-center">
                      <Icon name="Target" size={16} className="text-primary mr-1" />
                      Performance
                    </h6>
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Threshold:</span>
                        <span className="text-foreground font-medium">{sli?.threshold}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Weight:</span>
                        <span className="text-foreground">{sli?.weight || 1}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Status:</span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          sli?.status === 'healthy' ? 'bg-success/20 text-success' :
                          sli?.status === 'warning'? 'bg-warning/20 text-warning' : 'bg-destructive/20 text-destructive'
                        }`}>
                          {sli?.status || 'Unknown'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SLI Technical Details */}
                  <div>
                    <h6 className="font-medium text-foreground mb-2 flex items-center">
                      <Icon name="Settings" size={16} className="text-primary mr-1" />
                      Technical
                    </h6>
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Endpoint:</span>
                        <span className="text-foreground font-mono text-xs">
                          {sli?.sliUrl || sli?.sli_url || sli?.apiEndpoint || sli?.api_endpoint || 'N/A'}
                        </span>
                      </div>
                      {sli?.metricSource && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Source:</span>
                          <span className="text-foreground capitalize">{sli?.metricSource}</span>
                        </div>
                      )}
                      {(sloType === 'simple' && sli?.metricQuery) && (
                        <div className="col-span-full mt-2">
                          <span className="text-muted-foreground text-xs">Query:</span>
                          <div className="bg-background/50 p-2 rounded border mt-1">
                            <code className="text-xs text-foreground font-mono break-all">
                              {sli?.metricQuery?.substring(0, 100)}{sli?.metricQuery?.length > 100 ? '...' : ''}
                            </code>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Error Budget Information for Simple SLO */}
                {sloType === 'simple' && (
                  <div className="mt-4 pt-3 border-t border-border/50">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                      <div>
                        <div className="text-lg font-semibold text-primary">
                          {sli?.errorBudgetAllocated || calculateErrorBudget()}%
                        </div>
                        <div className="text-xs text-muted-foreground">Error Budget</div>
                      </div>
                      <div>
                        <div className="text-lg font-semibold text-warning">
                          {sli?.errorBudgetConsumed || 0}%
                        </div>
                        <div className="text-xs text-muted-foreground">Consumed</div>
                      </div>
                      <div>
                        <div className="text-lg font-semibold text-success">
                          {(parseFloat(sli?.errorBudgetAllocated || calculateErrorBudget()) - parseFloat(sli?.errorBudgetConsumed || 0))?.toFixed(2)}%
                        </div>
                        <div className="text-xs text-muted-foreground">Remaining</div>
                      </div>
                      <div>
                        <div className="text-lg font-semibold text-foreground">
                          {sli?.sequence || 1}
                        </div>
                        <div className="text-xs text-muted-foreground">Sequence</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Show "More SLIs" indicator for composite SLOs with many SLIs */}
            {sloType === 'composite' && displaySLIs?.length > 6 && (
              <div className="bg-muted/10 rounded-lg border-2 border-dashed border-muted/30 p-4 text-center">
                <Icon name="MoreHorizontal" size={20} className="text-muted-foreground mx-auto mb-1" />
                <span className="text-sm text-muted-foreground">
                  +{displaySLIs?.length - 6} more SLI{displaySLIs?.length - 6 !== 1 ? 's' : ''}
                </span>
                <p className="text-xs text-muted-foreground mt-1">
                  Switch to Configuration tab to view all SLIs
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Actions */}
      {onNavigateToAnalytics && (
        <div className="mt-6 pt-4 border-t border-border flex justify-end">
          <button
            onClick={onNavigateToAnalytics}
            className="flex items-center space-x-2 text-sm text-primary hover:text-primary/80 font-medium"
          >
            <Icon name="BarChart3" size={16} />
            <span>View Analytics</span>
            <Icon name="ExternalLink" size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default SLODetailsDisplay;