import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const SLOViolationsTable = ({ violations = [], onViewDetails, isLoading }) => {
  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical':
        return 'text-error bg-error/10';
      case 'high':
        return 'text-warning bg-warning/10';
      case 'medium':
        return 'text-accent bg-accent/10';
      default:
        return 'text-muted-foreground bg-muted';
    }
  };

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const diff = now - new Date(timestamp);
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    return `${minutes}m ago`;
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="bg-card rounded-lg shadow-elevation-1 overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">Recent SLO Violations</h3>
            <Button variant="ghost" size="sm" iconName="ExternalLink">
              View All
            </Button>
          </div>
        </div>
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            {Array.from({ length: 3 })?.map((_, index) => (
              <div key={index} className="flex items-center space-x-4">
                <div className="h-4 bg-muted rounded w-1/4"></div>
                <div className="h-4 bg-muted rounded w-1/4"></div>
                <div className="h-4 bg-muted rounded w-1/6"></div>
                <div className="h-4 bg-muted rounded w-1/6"></div>
                <div className="h-4 bg-muted rounded w-1/6"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg shadow-elevation-1 overflow-hidden">
      <div className="px-6 py-4 border-b border-border">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">Recent SLO Violations</h3>
          <Button variant="ghost" size="sm" iconName="ExternalLink">
            View All
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">Service</th>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">SLO</th>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">Severity</th>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">Error Budget</th>
              <th className="text-left px-6 py-3 text-sm font-medium text-muted-foreground">Time</th>
              <th className="text-right px-6 py-3 text-sm font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {Array.isArray(violations) && violations?.length > 0 && violations?.map((violation) => (
              <tr key={violation?.id} className="hover:bg-muted/30 transition-micro">
                <td className="px-6 py-4">
                  <div className="flex items-center space-x-3">
                    <div className={`w-2 h-2 rounded-full ${violation?.status === 'active' ? 'bg-error' : 'bg-muted-foreground'}`} />
                    <div>
                      <div className="font-medium text-foreground">{violation?.service}</div>
                      <div className="text-sm text-muted-foreground">{violation?.component}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="font-medium text-foreground">{violation?.sloName}</div>
                  <div className="text-sm text-muted-foreground">{violation?.metric}</div>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getSeverityColor(violation?.severity)}`}>
                    {violation?.severity}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 bg-muted rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full ${parseFloat(violation?.errorBudget) < 20 ? 'bg-error' : parseFloat(violation?.errorBudget) < 50 ? 'bg-warning' : 'bg-success'}`}
                        style={{ width: `${Math.max(0, parseFloat(violation?.errorBudget || 0)?.toFixed(2))}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-foreground">{parseFloat(violation?.errorBudget || 0)?.toFixed(2)}%</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-muted-foreground">
                  {formatTimeAgo(violation?.timestamp)}
                </td>
                <td className="px-6 py-4 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName="Eye"
                    onClick={() => onViewDetails?.(violation)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(!Array.isArray(violations) || violations?.length === 0) && (
        <div className="px-6 py-12 text-center">
          <Icon name="CheckCircle" size={48} className="text-success mx-auto mb-4" />
          <h4 className="text-lg font-medium text-foreground mb-2">No Recent Violations</h4>
          <p className="text-muted-foreground">All SLOs are performing within their target thresholds.</p>
        </div>
      )}
    </div>
  );
};

export default SLOViolationsTable;