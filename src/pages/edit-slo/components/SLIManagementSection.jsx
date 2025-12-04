import React, { useState, useEffect } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Checkbox';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';
import { sliService } from '../../../services/sloService';

const SLIManagementSection = ({ sloId, sloType, slis, onSliChange }) => {
  const [localSlis, setLocalSlis] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [editingSliId, setEditingSliId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Initialize SLIs when slis prop changes
  useEffect(() => {
    if (slis && Array.isArray(slis)) {
      setLocalSlis(slis);
    } else {
      setLocalSlis([]);
    }
  }, [slis]);

  // Load SLIs from database if SLO exists
  useEffect(() => {
    if (sloId && sloType === 'composite') {
      loadSlis();
    }
  }, [sloId, sloType]);

  const loadSlis = async () => {
    if (!sloId) return;
    
    try {
      setIsLoading(true);
      const sliData = await sliService?.getBySloId(sloId);
      setLocalSlis(sliData || []);
      if (onSliChange) {
        onSliChange(sliData || []);
      }
    } catch (err) {
      console.error('Failed to load SLIs:', err);
      setError(`Failed to load SLIs: ${err?.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const callTypeOptions = [
    { value: 'parallel', label: 'Parallel', description: 'SLIs are evaluated in parallel' },
    { value: 'sequence', label: 'Sequential', description: 'SLIs are evaluated in sequence' }
  ];

  const statusOptions = [
    { value: 'healthy', label: 'Healthy', description: 'SLI is meeting targets' },
    { value: 'warning', label: 'Warning', description: 'SLI is approaching limits' },
    { value: 'critical', label: 'Critical', description: 'SLI is failing targets' }
  ];

  const getDefaultSli = () => ({
    id: `temp-${Date.now()}`,
    name: '',
    sliUrl: '',
    service: '',
    isCritical: false,
    callType: 'parallel',
    sequence: localSlis?.length + 1,
    status: 'healthy',
    threshold: '',
    weight: 1,
    apiEndpoint: '',
    errorBudgetAllocated: 0,
    errorBudgetConsumed: 0
  });

  const handleAddSli = () => {
    setShowAddForm(true);
    setEditingSliId('new');
  };

  const handleSaveSli = async (sliData) => {
    try {
      setIsLoading(true);
      setError('');

      if (sliData?.id?.startsWith('temp-') || sliData?.id === 'new') {
        // Creating new SLI
        const newSliData = {
          ...sliData,
          sloId: sloId || null,
          sequence: localSlis?.length + 1
        };
        
        if (sloId) {
          // SLO exists - create in database
          const createdSli = await sliService?.create(newSliData);
          const updatedSlis = [...localSlis, createdSli];
          setLocalSlis(updatedSlis);
          if (onSliChange) onSliChange(updatedSlis);
        } else {
          // SLO doesn't exist yet - add to local state
          delete newSliData?.id; // Remove temp ID
          const updatedSlis = [...localSlis, { ...newSliData, id: `temp-${Date.now()}` }];
          setLocalSlis(updatedSlis);
          if (onSliChange) onSliChange(updatedSlis);
        }
      } else {
        // Updating existing SLI
        if (sloId && sliData?.id && !sliData?.id?.startsWith('temp-')) {
          // Update in database
          const updatedSli = await sliService?.update(sliData?.id, sliData);
          const updatedSlis = localSlis?.map(sli => 
            sli?.id === sliData?.id ? updatedSli : sli
          );
          setLocalSlis(updatedSlis);
          if (onSliChange) onSliChange(updatedSlis);
        } else {
          // Update in local state
          const updatedSlis = localSlis?.map(sli => 
            sli?.id === sliData?.id ? sliData : sli
          );
          setLocalSlis(updatedSlis);
          if (onSliChange) onSliChange(updatedSlis);
        }
      }

      setEditingSliId(null);
      setShowAddForm(false);
    } catch (err) {
      console.error('Failed to save SLI:', err);
      setError(`Failed to save SLI: ${err?.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteSli = async (sliId) => {
    if (!window.confirm('Are you sure you want to delete this SLI?')) return;

    try {
      setIsLoading(true);
      setError('');

      if (sliId && !sliId?.toString()?.startsWith('temp-')) {
        // Delete from database
        await sliService?.delete(sliId);
      }

      // Remove from local state
      const updatedSlis = localSlis?.filter(sli => sli?.id !== sliId);
      setLocalSlis(updatedSlis);
      if (onSliChange) onSliChange(updatedSlis);
    } catch (err) {
      console.error('Failed to delete SLI:', err);
      setError(`Failed to delete SLI: ${err?.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingSliId(null);
    setShowAddForm(false);
    setError('');
  };

  // Don't render for simple SLOs
  if (sloType !== 'composite') {
    return null;
  }

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <Icon name="Target" size={16} className="text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">SLI Management</h3>
            <p className="text-sm text-muted-foreground">
              Manage Service Level Indicators for this Composite SLO
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="text-sm text-muted-foreground">
            SLI Count: <span className="font-semibold text-primary">{localSlis?.length || 0}</span>
          </div>
          <Button
            onClick={handleAddSli}
            iconName="Plus"
            iconPosition="left"
            size="sm"
            disabled={isLoading || showAddForm}
          >
            Add SLI
          </Button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <div className="flex items-center space-x-2">
            <Icon name="AlertCircle" size={16} className="text-destructive" />
            <span className="text-sm text-destructive">{error}</span>
            <Button
              variant="ghost"
              size="sm"
              iconName="X"
              onClick={() => setError('')}
              className="ml-auto"
            />
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="mb-4 flex items-center justify-center py-8">
          <div className="flex items-center space-x-3">
            <Icon name="Loader2" size={20} className="animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Loading SLIs...</span>
          </div>
        </div>
      )}

      {/* SLI List */}
      <div className="space-y-4">
        {localSlis?.length === 0 && !showAddForm && !isLoading && (
          <div className="text-center py-12 bg-muted/20 rounded-lg border-2 border-dashed border-border">
            <Icon name="Target" size={48} className="mx-auto text-muted-foreground mb-4" />
            <h4 className="text-lg font-semibold text-foreground mb-2">No SLIs Defined</h4>
            <p className="text-muted-foreground mb-4">
              Composite SLOs require at least one SLI to be properly configured.
            </p>
            <Button onClick={handleAddSli} iconName="Plus" iconPosition="left">
              Add Your First SLI
            </Button>
          </div>
        )}

        {/* Existing SLIs */}
        {localSlis?.map((sli, index) => (
          <SLICard
            key={sli?.id}
            sli={sli}
            isEditing={editingSliId === sli?.id}
            onEdit={() => setEditingSliId(sli?.id)}
            onSave={handleSaveSli}
            onDelete={() => handleDeleteSli(sli?.id)}
            onCancel={handleCancelEdit}
            callTypeOptions={callTypeOptions}
            statusOptions={statusOptions}
            isLoading={isLoading}
            sequence={index + 1}
          />
        ))}

        {/* Add New SLI Form */}
        {showAddForm && (
          <SLICard
            key="new-sli"
            sli={getDefaultSli()}
            isEditing={true}
            onEdit={() => {}}
            onSave={handleSaveSli}
            onDelete={() => {}}
            onCancel={handleCancelEdit}
            callTypeOptions={callTypeOptions}
            statusOptions={statusOptions}
            isLoading={isLoading}
            isNew={true}
            sequence={localSlis?.length + 1}
          />
        )}
      </div>

      {/* SLI Summary */}
      {localSlis?.length > 0 && (
        <div className="mt-6 pt-4 border-t border-border">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Total SLIs: </span>
              <span className="font-semibold text-foreground">{localSlis?.length}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Critical SLIs: </span>
              <span className="font-semibold text-foreground">
                {localSlis?.filter(sli => sli?.isCritical)?.length}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Parallel Calls: </span>
              <span className="font-semibold text-foreground">
                {localSlis?.filter(sli => sli?.callType === 'parallel')?.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SLICard = ({ 
  sli, 
  isEditing, 
  onEdit, 
  onSave, 
  onDelete, 
  onCancel, 
  callTypeOptions, 
  statusOptions, 
  isLoading, 
  isNew = false,
  sequence 
}) => {
  const [formData, setFormData] = useState(sli);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setFormData(sli);
  }, [sli]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error for this field
    if (errors?.[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData?.name?.trim()) {
      newErrors.name = 'SLI name is required';
    }

    if (!formData?.service?.trim()) {
      newErrors.service = 'Service name is required';
    }

    if (!formData?.sliUrl?.trim()) {
      newErrors.sliUrl = 'SLI URL is required';
    } else {
      try {
        new URL(formData?.sliUrl);
      } catch {
        newErrors.sliUrl = 'Invalid URL format';
      }
    }

    if (formData?.threshold !== undefined && formData?.threshold !== null && formData?.threshold !== '') {
      const threshold = parseFloat(formData?.threshold);
      if (isNaN(threshold) || threshold < 0 || threshold > 100) {
        newErrors.threshold = 'Threshold must be between 0 and 100';
      }
    }

    if (formData?.weight !== undefined && formData?.weight !== null && formData?.weight !== '') {
      const weight = parseInt(formData?.weight);
      if (isNaN(weight) || weight < 1 || weight > 100) {
        newErrors.weight = 'Weight must be between 1 and 100';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors)?.length === 0;
  };

  const handleSave = () => {
    if (!validateForm()) {
      return;
    }
    onSave(formData);
  };

  if (!isEditing) {
    // Display mode
    return (
      <div className="bg-muted/20 rounded-lg border border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <span className="text-primary font-semibold text-sm">{sequence}</span>
            </div>
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h4 className="font-semibold text-foreground">{sli?.name}</h4>
                {sli?.isCritical && (
                  <span className="text-xs bg-destructive/10 text-destructive px-2 py-1 rounded">
                    Critical
                  </span>
                )}
                <span className={`text-xs px-2 py-1 rounded ${
                  sli?.status === 'healthy' ? 'bg-success/10 text-success' :
                  sli?.status === 'warning'? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'
                }`}>
                  {sli?.status}
                </span>
              </div>
              <div className="text-sm text-muted-foreground space-y-1">
                <div><strong>Service:</strong> {sli?.service}</div>
                <div><strong>URL:</strong> {sli?.sliUrl}</div>
                <div className="flex items-center space-x-4">
                  <span><strong>Call Type:</strong> {sli?.callType}</span>
                  {sli?.threshold && <span><strong>Threshold:</strong> {sli?.threshold}%</span>}
                  <span><strong>Weight:</strong> {sli?.weight || 1}</span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              iconName="Edit"
              onClick={onEdit}
              disabled={isLoading}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconName="Trash2"
              onClick={onDelete}
              disabled={isLoading}
              className="text-destructive hover:text-destructive"
            >
              Delete
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Edit mode
  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <span className="text-primary font-semibold text-sm">{sequence}</span>
          </div>
          <h4 className="text-lg font-semibold text-foreground">
            {isNew ? 'Add New SLI' : 'Edit SLI'}
          </h4>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Basic Information */}
        <div className="space-y-4">
          <Input
            label="SLI Name"
            type="text"
            placeholder="e.g., MSR_Service_desk_Login_Latency"
            value={formData?.name}
            onChange={(e) => handleInputChange('name', e?.target?.value)}
            error={errors?.name}
            required
            description="Unique identifier for this SLI"
          />

          <Input
            label="Service"
            type="text"
            placeholder="e.g., auth-provider"
            value={formData?.service}
            onChange={(e) => handleInputChange('service', e?.target?.value)}
            error={errors?.service}
            required
            description="Service name providing this metric"
          />

          <Input
            label="SLI URL"
            type="url"
            placeholder="e.g., GET /servicedesk/login"
            value={formData?.sliUrl}
            onChange={(e) => handleInputChange('sliUrl', e?.target?.value)}
            error={errors?.sliUrl}
            required
            description="Endpoint or metric path for this SLI"
          />

          <Input
            label="API Endpoint (Optional)"
            type="text"
            placeholder="e.g., /api/v1/metrics/login-latency"
            value={formData?.apiEndpoint}
            onChange={(e) => handleInputChange('apiEndpoint', e?.target?.value)}
            error={errors?.apiEndpoint}
            description="Specific API endpoint for metric collection"
          />
        </div>

        {/* Configuration */}
        <div className="space-y-4">
          <Select
            label="Call Type"
            placeholder="Select call type"
            options={callTypeOptions}
            value={formData?.callType}
            onChange={(value) => handleInputChange('callType', value)}
            error={errors?.callType}
            required
            description="How this SLI is evaluated with others"
          />

          <Select
            label="Status"
            placeholder="Select status"
            options={statusOptions}
            value={formData?.status}
            onChange={(value) => handleInputChange('status', value)}
            error={errors?.status}
            required
            description="Current health status of this SLI"
          />

          <Input
            label="Threshold (%)"
            type="number"
            placeholder="95.0"
            min="0"
            max="100"
            step="0.1"
            value={formData?.threshold}
            onChange={(e) => handleInputChange('threshold', e?.target?.value)}
            error={errors?.threshold}
            description="Performance threshold for this SLI"
          />

          <Input
            label="Weight"
            type="number"
            placeholder="1"
            min="1"
            max="100"
            value={formData?.weight}
            onChange={(e) => handleInputChange('weight', e?.target?.value)}
            error={errors?.weight}
            description="Relative importance weight (1-100)"
          />
        </div>

        {/* Error Budget (Read-only for now) */}
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              Error Budget Allocated
            </label>
            <div className="px-3 py-2 bg-muted rounded-md border border-border">
              <span className="text-sm text-foreground">
                {formData?.errorBudgetAllocated || 0}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Allocated error budget for this SLI
            </p>
          </div>

          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              Error Budget Consumed
            </label>
            <div className="px-3 py-2 bg-muted rounded-md border border-border">
              <span className="text-sm text-foreground">
                {formData?.errorBudgetConsumed || 0}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Currently consumed error budget
            </p>
          </div>
        </div>

        {/* Critical SLI Checkbox */}
        <div className="lg:col-span-2">
          <Checkbox
            label="Critical SLI"
            description="Mark this SLI as critical for the overall SLO health"
            checked={formData?.isCritical}
            onChange={(e) => handleInputChange('isCritical', e?.target?.checked)}
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-end space-x-3 mt-6 pt-4 border-t border-border">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          disabled={isLoading}
          iconName={isLoading ? "Loader2" : "Save"}
          iconPosition="left"
          className={isLoading ? "animate-spin" : ""}
        >
          {isLoading ? 'Saving...' : (isNew ? 'Add SLI' : 'Save Changes')}
        </Button>
      </div>
    </div>
  );
};

export default SLIManagementSection;