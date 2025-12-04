import React from 'react';
import Icon from '../../../components/AppIcon';

const AlertTable = ({ 
  alerts, 
  selectedAlerts, 
  onAlertSelect, 
  onSelectAll, 
  onAlertAction, 
  isLoading 
}) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'text-error bg-error/10';
      case 'acknowledged': return 'text-warning bg-warning/10';
      case 'resolved': return 'text-success bg-success/10';
      case 'suppressed': return 'text-muted-foreground bg-muted/10';
      default: return 'text-muted-foreground bg-muted/10';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'critical': return 'text-error';
      case 'high': return 'text-warning';
      case 'medium': return 'text-info';
      case 'low': return 'text-muted-foreground';
      default: return 'text-muted-foreground';
    }
  };

  const getPriorityIcon = (priority) => {
    switch (priority) {
      case 'critical': return 'AlertTriangle';
      case 'high': return 'ExclamationTriangle';
      case 'medium': return 'Info';
      case 'low': return 'Minus';
      default: return 'Minus';
    }
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '-';
    return new Date(timestamp)?.toLocaleString();
  };

  const getTimeSince = (timestamp) => {
    if (!timestamp) return '-';
    const now = new Date();
    const past = new Date(timestamp);
    const diffMs = now - past;
    
    const minutes = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    return `${minutes}m ago`;
  };

  const isAllSelected = selectedAlerts?.length === alerts?.length && alerts?.length > 0;
  const isIndeterminate = selectedAlerts?.length > 0 && selectedAlerts?.length < alerts?.length;

  if (isLoading && alerts?.length === 0) {
    return (
      <div className="bg-card rounded-lg p-6 lg:p-8">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading alerts...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Desktop-optimized table container */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px]">
          <thead className="bg-muted/50 sticky top-0">
            <tr>
              <th className="w-12 px-4 lg:px-6 py-4 text-left">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = isIndeterminate;
                  }}
                  onChange={(e) => onSelectAll(e?.target?.checked)}
                  className="rounded border-border w-4 h-4"
                />
              </th>
              <th className="w-24 px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                Priority
              </th>
              <th className="min-w-[200px] px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                Alert Details
              </th>
              <th className="w-32 px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                Service
              </th>
              <th className="min-w-[150px] px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                SLO Target
              </th>
              <th className="w-28 px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                Status
              </th>
              <th className="min-w-[120px] px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                Triggered
              </th>
              <th className="w-32 px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                Team
              </th>
              <th className="w-32 px-4 lg:px-6 py-4 text-left text-sm font-medium text-muted-foreground">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {alerts?.map((alert, index) => (
              <tr 
                key={alert?.id} 
                className="hover:bg-muted/25 transition-colors group"
              >
                <td className="px-4 lg:px-6 py-4">
                  <input
                    type="checkbox"
                    checked={selectedAlerts?.includes(alert?.id)}
                    onChange={(e) => onAlertSelect(alert?.id, e?.target?.checked)}
                    className="rounded border-border w-4 h-4"
                  />
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <div className={`flex items-center space-x-2 ${getPriorityColor(alert?.alertPriority)}`}>
                    <Icon name={getPriorityIcon(alert?.alertPriority)} size={16} />
                    <span className="text-sm font-medium capitalize hidden lg:inline">
                      {alert?.alertPriority}
                    </span>
                  </div>
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <div className="min-w-0">
                    <div className="font-medium text-foreground truncate max-w-[200px]" title={alert?.alertName}>
                      {alert?.alertName}
                    </div>
                    <div className="text-sm text-muted-foreground line-clamp-2 max-w-[250px]" title={alert?.alertMessage}>
                      {alert?.alertMessage}
                    </div>
                  </div>
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 rounded-full bg-primary"></div>
                    <span className="text-sm font-medium text-foreground truncate max-w-[100px]" title={alert?.applicationName}>
                      {alert?.applicationName}
                    </span>
                  </div>
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <div className="text-sm">
                    <div className="font-medium text-foreground truncate max-w-[120px]" title={alert?.slo?.name}>
                      {alert?.slo?.name || 'Unknown SLO'}
                    </div>
                    <div className="text-muted-foreground flex items-center space-x-1">
                      <Icon name="Target" size={12} />
                      <span>{alert?.slo?.targetPercentage || '-'}%</span>
                    </div>
                  </div>
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${getStatusColor(alert?.alertStatus)}`}>
                    {alert?.alertStatus}
                  </span>
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <div className="text-sm">
                    <div className="text-foreground font-medium">
                      {getTimeSince(alert?.triggeredAt)}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {formatTimestamp(alert?.triggeredAt)?.split(',')?.[0]}
                    </div>
                  </div>
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 rounded-full bg-muted/50 flex items-center justify-center">
                      <Icon name="Users" size={12} className="text-muted-foreground" />
                    </div>
                    <span className="text-sm text-foreground truncate max-w-[80px]" title={alert?.assignedTeam || 'Unassigned'}>
                      {alert?.assignedTeam || 'Unassigned'}
                    </span>
                  </div>
                </td>
                <td className="px-4 lg:px-6 py-4">
                  <div className="flex items-center space-x-1">
                    {alert?.alertStatus === 'active' && (
                      <button
                        onClick={() => onAlertAction(alert?.id, 'acknowledge')}
                        className="p-2 rounded-md text-warning hover:text-warning/80 hover:bg-warning/10 transition-colors"
                        title="Acknowledge Alert"
                      >
                        <Icon name="Check" size={14} />
                      </button>
                    )}
                    
                    {(alert?.alertStatus === 'active' || alert?.alertStatus === 'acknowledged') && (
                      <button
                        onClick={() => onAlertAction(alert?.id, 'resolve')}
                        className="p-2 rounded-md text-success hover:text-success/80 hover:bg-success/10 transition-colors"
                        title="Resolve Alert"
                      >
                        <Icon name="CheckCircle" size={14} />
                      </button>
                    )}

                    <button
                      onClick={() => onAlertAction(alert?.id, 'view')}
                      className="p-2 rounded-md text-primary hover:text-primary/80 hover:bg-primary/10 transition-colors"
                      title="View Details"
                    >
                      <Icon name="Eye" size={14} />
                    </button>

                    <button
                      onClick={() => onAlertAction(alert?.id, 'delete')}
                      className="p-2 rounded-md text-destructive hover:text-destructive/80 hover:bg-destructive/10 transition-colors opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Delete Alert"
                    >
                      <Icon name="Trash2" size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Enhanced loading overlay */}
      {isLoading && alerts?.length > 0 && (
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center rounded-lg">
          <div className="flex items-center space-x-3 bg-card px-6 py-3 rounded-lg shadow-lg">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary"></div>
            <span className="text-sm font-medium text-foreground">Updating alerts...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlertTable;