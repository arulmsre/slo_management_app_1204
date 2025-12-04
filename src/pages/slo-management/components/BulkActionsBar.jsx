import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';

const BulkActionsBar = ({ 
  selectedCount, 
  onClearSelection, 
  onBulkAction,
  totalCount 
}) => {
  const [selectedAction, setSelectedAction] = useState('');
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const bulkActionOptions = [
    { value: '', label: 'Choose action...' },
    { value: 'activate', label: 'Activate SLOs' },
    { value: 'deactivate', label: 'Deactivate SLOs' },
    { value: 'export', label: 'Export Selected' },
    { value: 'duplicate', label: 'Duplicate SLOs' },
    { value: 'delete', label: 'Delete SLOs' }
  ];

  const handleActionSelect = (action) => {
    setSelectedAction(action);
    if (action === 'delete' || action === 'deactivate') {
      setPendingAction(action);
      setShowConfirmation(true);
    } else if (action) {
      onBulkAction(action);
      setSelectedAction('');
    }
  };

  const handleConfirmAction = () => {
    if (pendingAction) {
      onBulkAction(pendingAction);
      setShowConfirmation(false);
      setPendingAction(null);
      setSelectedAction('');
    }
  };

  const handleCancelAction = () => {
    setShowConfirmation(false);
    setPendingAction(null);
    setSelectedAction('');
  };

  const getActionDescription = (action) => {
    switch (action) {
      case 'delete':
        return `This will permanently delete ${selectedCount} SLO${selectedCount !== 1 ? 's' : ''}. This action cannot be undone.`;
      case 'deactivate':
        return `This will deactivate ${selectedCount} SLO${selectedCount !== 1 ? 's' : ''} and stop monitoring.`;
      default:
        return '';
    }
  };

  if (selectedCount === 0) {
    return null;
  }

  return (
    <>
      <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
          <div className="flex items-center space-x-3">
            <div className="flex items-center justify-center w-8 h-8 bg-primary rounded-full">
              <Icon name="Check" size={16} color="white" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                {selectedCount} of {totalCount} SLO{selectedCount !== 1 ? 's' : ''} selected
              </p>
              <p className="text-sm text-muted-foreground">
                Choose an action to apply to selected items
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Select
              placeholder="Choose action..."
              options={bulkActionOptions}
              value={selectedAction}
              onChange={handleActionSelect}
              className="w-48"
            />
            
            <Button
              variant="outline"
              size="sm"
              onClick={onClearSelection}
              iconName="X"
              iconPosition="left"
            >
              Clear Selection
            </Button>
          </div>
        </div>

        {/* Quick Action Buttons for Mobile */}
        <div className="sm:hidden mt-4 grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleActionSelect('activate')}
            iconName="Play"
            iconPosition="left"
          >
            Activate
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleActionSelect('deactivate')}
            iconName="Pause"
            iconPosition="left"
          >
            Deactivate
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleActionSelect('export')}
            iconName="Download"
            iconPosition="left"
          >
            Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleActionSelect('delete')}
            iconName="Trash2"
            iconPosition="left"
            className="text-error hover:text-error"
          >
            Delete
          </Button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmation && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-lg shadow-elevation-3 max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="flex items-center justify-center w-10 h-10 bg-warning/10 rounded-full">
                  <Icon name="AlertTriangle" size={20} className="text-warning" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">
                    Confirm {pendingAction === 'delete' ? 'Deletion' : 'Deactivation'}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    This action affects {selectedCount} SLO{selectedCount !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              <p className="text-sm text-foreground mb-6">
                {getActionDescription(pendingAction)}
              </p>

              <div className="flex items-center justify-end space-x-3">
                <Button
                  variant="outline"
                  onClick={handleCancelAction}
                >
                  Cancel
                </Button>
                <Button
                  variant={pendingAction === 'delete' ? 'destructive' : 'warning'}
                  onClick={handleConfirmAction}
                  iconName={pendingAction === 'delete' ? 'Trash2' : 'Pause'}
                  iconPosition="left"
                >
                  {pendingAction === 'delete' ? 'Delete' : 'Deactivate'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default BulkActionsBar;