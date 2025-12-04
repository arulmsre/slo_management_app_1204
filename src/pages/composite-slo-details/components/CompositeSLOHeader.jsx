import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const CompositeSLOHeader = ({ slo, onEdit, onDelete }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'Healthy':
        return 'text-success bg-success/10 border-success/20';
      case 'Warning':
        return 'text-warning bg-warning/10 border-warning/20';
      case 'Critical':
        return 'text-error bg-error/10 border-error/20';
      default:
        return 'text-muted-foreground bg-muted border-border';
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6 shadow-elevation-1">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-semibold text-foreground">{slo?.name}</h1>
            <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(slo?.status)}`}>
              {slo?.status}
            </span>
          </div>
          <p className="text-muted-foreground mb-4">{slo?.description}</p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center gap-2">
              <Icon name="Target" size={16} className="text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Target:</span>
              <span className="font-medium text-foreground">{slo?.target}%</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="Calendar" size={16} className="text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Window:</span>
              <span className="font-medium text-foreground">{slo?.evaluationWindow}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="GitBranch" size={16} className="text-muted-foreground" />
              <span className="text-sm text-muted-foreground">SLIs:</span>
              <span className="font-medium text-foreground">{slo?.sliCount} indicators</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" iconName="Edit" onClick={onEdit}>
            Edit SLO
          </Button>
          <Button variant="destructive" size="sm" iconName="Trash2" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>
      <div className="mt-6 pt-6 border-t border-border">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="text-2xl font-bold text-foreground">{slo?.currentPerformance}%</div>
            <div className="text-sm text-muted-foreground">Current Performance</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-success">{slo?.errorBudgetRemaining}%</div>
            <div className="text-sm text-muted-foreground">Error Budget Remaining</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{slo?.uptime}%</div>
            <div className="text-sm text-muted-foreground">30-Day Uptime</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-foreground">{slo?.lastIncident}</div>
            <div className="text-sm text-muted-foreground">Last Incident</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompositeSLOHeader;