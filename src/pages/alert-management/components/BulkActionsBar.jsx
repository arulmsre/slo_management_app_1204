import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const BulkActionsBar = ({ selectedCount, onBulkAction, isLoading, className }) => {
  if (selectedCount === 0) return null;

  return (
    <div className={`bg-card border border-border rounded-lg p-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Icon name="CheckSquare" size={16} className="text-primary" />
            <span className="text-sm font-medium text-foreground">
              {selectedCount} alert{selectedCount !== 1 ? 's' : ''} selected
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onBulkAction('acknowledge')}
            disabled={isLoading}
            iconName="Check"
            iconPosition="left"
          >
            Acknowledge
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => onBulkAction('resolve')}
            disabled={isLoading}
            iconName="CheckCircle"
            iconPosition="left"
          >
            Resolve
          </Button>

          <Button
            variant="destructive"
            size="sm"
            onClick={() => onBulkAction('delete')}
            disabled={isLoading}
            iconName="Trash2"
            iconPosition="left"
          >
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BulkActionsBar;