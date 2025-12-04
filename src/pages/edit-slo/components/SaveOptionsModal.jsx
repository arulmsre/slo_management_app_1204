import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';

const SaveOptionsModal = ({ isVisible, onSave, onCancel, sloData }) => {
  const [saveOption, setSaveOption] = useState('immediate');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [notifyStakeholders, setNotifyStakeholders] = useState(true);
  const [deploymentNotes, setDeploymentNotes] = useState('');
  const [selectedApprovers, setSelectedApprovers] = useState([]);

  if (!isVisible) return null;

  const saveOptions = [
    {
      value: 'immediate',
      label: 'Apply Immediately',
      description: 'Changes take effect right away',
      icon: 'Zap',
      risk: 'medium'
    },
    {
      value: 'scheduled',
      label: 'Schedule Deployment',
      description: 'Deploy changes at a specific time',
      icon: 'Clock',
      risk: 'low'
    },
    {
      value: 'draft',
      label: 'Save as Draft',
      description: 'Save changes without applying',
      icon: 'FileText',
      risk: 'none'
    }
  ];

  const approverOptions = [
    { value: 'sarah.chen', label: 'Sarah Chen (SRE Lead)' },
    { value: 'michael.rodriguez', label: 'Michael Rodriguez (Platform Engineer)' },
    { value: 'emily.johnson', label: 'Emily Johnson (Engineering Manager)' },
    { value: 'david.kim', label: 'David Kim (DevOps Lead)' }
  ];

  const stakeholderGroups = [
    { value: 'sre-team', label: 'SRE Team' },
    { value: 'platform-team', label: 'Platform Team' },
    { value: 'service-owners', label: 'Service Owners' },
    { value: 'on-call-rotation', label: 'On-call Rotation' }
  ];

  const getRiskColor = (risk) => {
    switch (risk) {
      case 'high': return 'text-destructive';
      case 'medium': return 'text-warning';
      case 'low': return 'text-success';
      case 'none': return 'text-muted-foreground';
      default: return 'text-muted-foreground';
    }
  };

  const getRiskBadgeColor = (risk) => {
    switch (risk) {
      case 'high': return 'bg-destructive text-destructive-foreground';
      case 'medium': return 'bg-warning text-warning-foreground';
      case 'low': return 'bg-success text-success-foreground';
      case 'none': return 'bg-muted text-muted-foreground';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const handleSave = () => {
    const saveConfig = {
      option: saveOption,
      scheduledDate: saveOption === 'scheduled' ? scheduledDate : null,
      scheduledTime: saveOption === 'scheduled' ? scheduledTime : null,
      approvalRequired,
      selectedApprovers,
      notifyStakeholders,
      deploymentNotes,
      sloData
    };

    onSave(saveConfig);
  };

  const isFormValid = () => {
    if (saveOption === 'scheduled') {
      return scheduledDate && scheduledTime;
    }
    if (approvalRequired) {
      return selectedApprovers?.length > 0;
    }
    return true;
  };

  const getMinDateTime = () => {
    const now = new Date();
    now?.setMinutes(now?.getMinutes() + 30); // Minimum 30 minutes from now
    return now?.toISOString()?.slice(0, 16);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-lg shadow-elevation-3 max-w-2xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center space-x-3">
            <Icon name="Save" size={24} className="text-primary" />
            <div>
              <h2 className="text-xl font-semibold text-foreground">Save SLO Changes</h2>
              <p className="text-sm text-muted-foreground">
                Choose how to apply your modifications
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            iconName="X"
            onClick={onCancel}
          />
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Save Options */}
          <div className="mb-6">
            <h3 className="text-lg font-medium text-foreground mb-4">Deployment Option</h3>
            <div className="space-y-3">
              {saveOptions?.map((option) => (
                <div
                  key={option?.value}
                  className={`border border-border rounded-lg p-4 cursor-pointer transition-micro ${
                    saveOption === option?.value 
                      ? 'bg-primary/5 border-primary' :'hover:bg-muted/50'
                  }`}
                  onClick={() => setSaveOption(option?.value)}
                >
                  <div className="flex items-start space-x-3">
                    <div className={`flex items-center justify-center w-5 h-5 rounded-full border-2 mt-0.5 ${
                      saveOption === option?.value 
                        ? 'border-primary bg-primary' :'border-border'
                    }`}>
                      {saveOption === option?.value && (
                        <div className="w-2 h-2 bg-primary-foreground rounded-full" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center space-x-2">
                          <Icon name={option?.icon} size={16} className="text-muted-foreground" />
                          <span className="font-medium text-foreground">{option?.label}</span>
                        </div>
                        {option?.risk !== 'none' && (
                          <span className={`text-xs font-medium px-2 py-1 rounded-full ${getRiskBadgeColor(option?.risk)}`}>
                            {option?.risk} risk
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{option?.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Scheduled Deployment Options */}
          {saveOption === 'scheduled' && (
            <div className="mb-6 p-4 bg-muted rounded-lg border border-border">
              <h4 className="font-medium text-foreground mb-3">Schedule Details</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Deployment Date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e?.target?.value)}
                  min={new Date()?.toISOString()?.split('T')?.[0]}
                  required
                />
                <Input
                  label="Deployment Time"
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e?.target?.value)}
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Minimum 30 minutes from current time. All times are in your local timezone.
              </p>
            </div>
          )}

          {/* Approval Workflow */}
          {saveOption !== 'draft' && (
            <div className="mb-6">
              <div className="flex items-center space-x-3 mb-4">
                <Checkbox
                  checked={approvalRequired}
                  onChange={(e) => setApprovalRequired(e?.target?.checked)}
                />
                <div>
                  <div className="font-medium text-foreground">Require Approval</div>
                  <div className="text-sm text-muted-foreground">
                    Changes must be approved before deployment
                  </div>
                </div>
              </div>

              {approvalRequired && (
                <div className="pl-8">
                  <Select
                    label="Select Approvers"
                    placeholder="Choose required approvers"
                    options={approverOptions}
                    value={selectedApprovers}
                    onChange={setSelectedApprovers}
                    multiple
                    searchable
                    required
                  />
                </div>
              )}
            </div>
          )}

          {/* Notification Settings */}
          <div className="mb-6">
            <div className="flex items-center space-x-3 mb-4">
              <Checkbox
                checked={notifyStakeholders}
                onChange={(e) => setNotifyStakeholders(e?.target?.checked)}
              />
              <div>
                <div className="font-medium text-foreground">Notify Stakeholders</div>
                <div className="text-sm text-muted-foreground">
                  Send notifications about SLO changes
                </div>
              </div>
            </div>

            {notifyStakeholders && (
              <div className="pl-8">
                <div className="text-sm text-muted-foreground mb-2">
                  The following groups will be notified:
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {stakeholderGroups?.map((group) => (
                    <div key={group?.value} className="flex items-center space-x-2">
                      <Icon name="Users" size={14} className="text-muted-foreground" />
                      <span className="text-foreground">{group?.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Deployment Notes */}
          <div className="mb-6">
            <Input
              label="Deployment Notes (Optional)"
              type="text"
              placeholder="Add context or special instructions for this deployment..."
              value={deploymentNotes}
              onChange={(e) => setDeploymentNotes(e?.target?.value)}
              description="These notes will be included in notifications and audit logs"
            />
          </div>

          {/* Summary */}
          <div className="bg-muted border border-border rounded-lg p-4">
            <h4 className="font-medium text-foreground mb-3">Deployment Summary</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">SLO:</span>
                <span className="text-foreground font-medium">{sloData?.name || 'User Service Availability'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Deployment:</span>
                <span className="text-foreground">
                  {saveOption === 'immediate' && 'Immediate'}
                  {saveOption === 'scheduled' && `Scheduled for ${scheduledDate} at ${scheduledTime}`}
                  {saveOption === 'draft' && 'Save as Draft'}
                </span>
              </div>
              {approvalRequired && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Approvers:</span>
                  <span className="text-foreground">{selectedApprovers?.length} selected</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Notifications:</span>
                <span className="text-foreground">{notifyStakeholders ? 'Enabled' : 'Disabled'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-border bg-muted/50">
          <div className="text-sm text-muted-foreground">
            {saveOption === 'draft' ?'Changes will be saved without applying' :'Changes cannot be undone without manual rollback'
            }
          </div>
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              iconName="Save"
              iconPosition="left"
              onClick={handleSave}
              disabled={!isFormValid()}
            >
              {saveOption === 'draft' ? 'Save Draft' : 'Confirm Deployment'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SaveOptionsModal;