import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';

const SLITable = ({ slis, onUpdateSLI, onDeleteSLI, onReorderSLI, callType, onCallTypeChange }) => {
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [draggedItem, setDraggedItem] = useState(null);

  const callTypeOptions = [
    { value: 'parallel', label: 'Parallel' },
    { value: 'sequential', label: 'Sequential' }
  ];

  const serviceOptions = [
    { value: 'user-service', label: 'User Service' },
    { value: 'payment-service', label: 'Payment Service' },
    { value: 'notification-service', label: 'Notification Service' },
    { value: 'auth-service', label: 'Authentication Service' },
    { value: 'inventory-service', label: 'Inventory Service' }
  ];

  const handleEdit = (sli) => {
    setEditingId(sli?.id);
    setEditForm({
      name: sli?.name,
      threshold: sli?.threshold,
      weight: sli?.weight,
      service: sli?.service,
      isCritical: sli?.isCritical
    });
  };

  const handleSave = () => {
    onUpdateSLI(editingId, editForm);
    setEditingId(null);
    setEditForm({});
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleDragStart = (e, sli) => {
    setDraggedItem(sli);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e?.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, targetSli) => {
    e?.preventDefault();
    if (draggedItem && draggedItem?.id !== targetSli?.id) {
      onReorderSLI(draggedItem?.id, targetSli?.sequence);
    }
    setDraggedItem(null);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Healthy':
        return 'text-success bg-success/10';
      case 'Warning':
        return 'text-warning bg-warning/10';
      case 'Critical':
        return 'text-error bg-error/10';
      default:
        return 'text-muted-foreground bg-muted';
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg shadow-elevation-1">
      <div className="p-6 border-b border-border">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Service Level Indicators</h2>
            <p className="text-sm text-muted-foreground">Manage individual SLIs and their configurations</p>
          </div>
          <div className="flex items-center gap-3">
            <Select
              label="Call Type"
              options={callTypeOptions}
              value={callType}
              onChange={onCallTypeChange}
              className="w-40"
            />
            <Button variant="outline" size="sm" iconName="Plus" iconPosition="left">
              Add SLI
            </Button>
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">
                {callType === 'sequential' && (
                  <Icon name="GripVertical" size={16} className="inline mr-2" />
                )}
                SLI Name
              </th>
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">Service</th>
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">Threshold</th>
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">Weight</th>
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">Status</th>
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">Critical</th>
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {slis?.map((sli) => (
              <tr
                key={sli?.id}
                className="border-b border-border hover:bg-muted/30 transition-micro"
                draggable={callType === 'sequential'}
                onDragStart={(e) => handleDragStart(e, sli)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, sli)}
              >
                <td className="p-4">
                  {editingId === sli?.id ? (
                    <Input
                      type="text"
                      value={editForm?.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e?.target?.value })}
                      className="w-full"
                    />
                  ) : (
                    <div className="flex items-center gap-2">
                      {callType === 'sequential' && (
                        <Icon name="GripVertical" size={16} className="text-muted-foreground cursor-move" />
                      )}
                      <div>
                        <div className="font-medium text-foreground">{sli?.name}</div>
                        <div className="text-xs text-muted-foreground">Seq: {sli?.sequence}</div>
                      </div>
                    </div>
                  )}
                </td>
                <td className="p-4">
                  {editingId === sli?.id ? (
                    <Select
                      options={serviceOptions}
                      value={editForm?.service}
                      onChange={(value) => setEditForm({ ...editForm, service: value })}
                    />
                  ) : (
                    <span className="text-sm text-foreground">{sli?.service}</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === sli?.id ? (
                    <Input
                      type="number"
                      value={editForm?.threshold}
                      onChange={(e) => setEditForm({ ...editForm, threshold: e?.target?.value })}
                      className="w-20"
                    />
                  ) : (
                    <span className="text-sm text-foreground">{sli?.threshold}%</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === sli?.id ? (
                    <Input
                      type="number"
                      value={editForm?.weight}
                      onChange={(e) => setEditForm({ ...editForm, weight: e?.target?.value })}
                      className="w-20"
                    />
                  ) : (
                    <span className="text-sm text-foreground">{sli?.weight}%</span>
                  )}
                </td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(sli?.status)}`}>
                    {sli?.status}
                  </span>
                </td>
                <td className="p-4">
                  {editingId === sli?.id ? (
                    <Checkbox
                      checked={editForm?.isCritical}
                      onChange={(e) => setEditForm({ ...editForm, isCritical: e?.target?.checked })}
                    />
                  ) : (
                    <div className="flex items-center">
                      {sli?.isCritical ? (
                        <Icon name="AlertTriangle" size={16} className="text-error" />
                      ) : (
                        <Icon name="Circle" size={16} className="text-muted-foreground" />
                      )}
                    </div>
                  )}
                </td>
                <td className="p-4">
                  {editingId === sli?.id ? (
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" iconName="Check" onClick={handleSave} />
                      <Button variant="ghost" size="sm" iconName="X" onClick={handleCancel} />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" iconName="Edit" onClick={() => handleEdit(sli)} />
                      <Button variant="ghost" size="sm" iconName="ExternalLink" />
                      <Button variant="ghost" size="sm" iconName="Trash2" onClick={() => onDeleteSLI(sli?.id)} />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {slis?.length === 0 && (
        <div className="p-12 text-center">
          <Icon name="GitBranch" size={48} className="text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">No SLIs Configured</h3>
          <p className="text-muted-foreground mb-4">Add Service Level Indicators to start monitoring this composite SLO</p>
          <Button variant="outline" iconName="Plus" iconPosition="left">
            Add First SLI
          </Button>
        </div>
      )}
    </div>
  );
};

export default SLITable;