import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import QuickActionMenu from '../../components/ui/QuickActionMenu';
import SLOEditForm from './components/SLOEditForm';
import VersionHistory from './components/VersionHistory';
import DependencyVisualization from './components/DependencyVisualization';
import ChangeImpactWarning from './components/ChangeImpactWarning';
import SaveOptionsModal from './components/SaveOptionsModal';
import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';
import { sloService } from '../../services/sloService';
import SLODetailsDisplay from './components/SLODetailsDisplay';

const EditSLO = () => {
  const navigate = useNavigate();
  const { id: sloId } = useParams();

  const [sloData, setSloData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('configuration');
  const [showImpactWarning, setShowImpactWarning] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [pendingChanges, setPendingChanges] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Load SLO data from Supabase
  useEffect(() => {
    if (sloId) {
      loadSloData();
    }
  }, [sloId]);

  const loadSloData = async () => {
    try {
      setIsLoading(true);
      setError('');
      const data = await sloService?.getById(sloId);
      if (data) {
        setSloData(data);
      } else {
        setError('SLO not found');
      }
    } catch (err) {
      console.error('Error loading SLO:', err);
      setError(err?.message || 'Failed to load SLO data');
    } finally {
      setIsLoading(false);
    }
  };

  const tabs = [
    {
      id: 'configuration',
      label: 'Configuration',
      icon: 'Settings',
      description: 'Edit SLO settings and thresholds'
    },
    {
      id: 'history',
      label: 'Version History',
      icon: 'History',
      description: 'View changes and rollback options'
    },
    {
      id: 'dependencies',
      label: 'Dependencies',
      icon: 'GitBranch',
      description: 'Analyze SLO relationships and impacts'
    }
  ];

  const breadcrumbs = [
    { label: 'Dashboard', path: '/slo-dashboard', isActive: false },
    { label: 'SLO Management', path: '/slo-management', isActive: false },
    { label: 'Edit SLO', path: '/edit-slo', isActive: true }
  ];

  const handleSave = async (formData) => {
    try {
      setIsLoading(true);
      // Check for critical changes that require impact analysis
      const criticalChanges = checkForCriticalChanges(formData, sloData);
      
      if (criticalChanges?.length > 0) {
        setPendingChanges(formData);
        setShowImpactWarning(true);
      } else {
        await sloService?.update(sloId, formData);
        setHasUnsavedChanges(false);
        // Reload data to reflect changes
        await loadSloData();
      }
    } catch (err) {
      console.error('Error saving SLO:', err);
      setError(err?.message || 'Failed to save SLO');
    } finally {
      setIsLoading(false);
    }
  };

  const checkForCriticalChanges = (newData, currentData) => {
    const changes = [];
    
    if (parseFloat(newData?.targetPercentage) !== parseFloat(currentData?.targetPercentage)) {
      changes?.push({
        type: 'threshold-change',
        field: 'targetPercentage',
        from: currentData?.targetPercentage,
        to: newData?.targetPercentage
      });
    }
    
    if (newData?.alertingEnabled !== currentData?.alertingEnabled) {
      changes?.push({
        type: 'alerting-change',
        field: 'alertingEnabled',
        from: currentData?.alertingEnabled,
        to: newData?.alertingEnabled
      });
    }
    
    return changes;
  };

  const handleImpactWarningConfirm = async () => {
    try {
      setShowImpactWarning(false);
      setIsLoading(true);
      await sloService?.update(sloId, pendingChanges);
      setPendingChanges(null);
      setHasUnsavedChanges(false);
      // Reload data to reflect changes
      await loadSloData();
    } catch (err) {
      console.error('Error saving SLO:', err);
      setError(err?.message || 'Failed to save SLO');
    } finally {
      setIsLoading(false);
    }
  };

  const handleImpactWarningCancel = () => {
    setShowImpactWarning(false);
    setPendingChanges(null);
  };

  const handleSaveConfirm = async (saveConfig) => {
    try {
      setIsLoading(true);
      await sloService?.update(sloId, pendingChanges);
      setShowSaveModal(false);
      setPendingChanges(null);
      setHasUnsavedChanges(false);
      
      // Navigate back to SLO management or show success message
      if (saveConfig?.option === 'immediate') {
        navigate('/slo-management');
      } else {
        // Reload data to reflect changes
        await loadSloData();
      }
    } catch (err) {
      console.error('Error saving SLO:', err);
      setError(err?.message || 'Failed to save SLO');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (hasUnsavedChanges) {
      const confirmLeave = window.confirm('You have unsaved changes. Are you sure you want to leave?');
      if (confirmLeave) {
        navigate('/slo-management');
      }
    } else {
      navigate('/slo-management');
    }
  };

  const handleVersionRevert = (version) => {
    const confirmRevert = window.confirm(`Are you sure you want to revert to version ${version?.version}? This action cannot be undone.`);
    if (confirmRevert) {
      console.log('Reverting to version:', version);
      // Implement revert logic
    }
  };

  const handleImpactAnalysis = (dependencyData) => {
    console.log('Running impact analysis:', dependencyData);
    // Implement impact analysis logic
  };

  // Show error state
  if (error && !sloData) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="pt-16">
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <Icon name="AlertCircle" size={48} className="text-destructive mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-foreground mb-2">Error Loading SLO</h2>
              <p className="text-muted-foreground mb-4">{error}</p>
              <div className="flex items-center space-x-3 justify-center">
                <Button
                  variant="outline"
                  iconName="RefreshCw"
                  iconPosition="left"
                  onClick={loadSloData}
                >
                  Retry
                </Button>
                <Button
                  variant="ghost"
                  iconName="ArrowLeft"
                  iconPosition="left"
                  onClick={() => navigate('/slo-management')}
                >
                  Back to Management
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading && !sloData) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="pt-16">
          <div className="flex items-center justify-center h-96">
            <div className="flex items-center space-x-3">
              <Icon name="Loader2" size={24} className="animate-spin text-primary" />
              <span className="text-lg text-muted-foreground">Loading SLO data...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <QuickActionMenu />
      <div className="pt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Breadcrumb customBreadcrumbs={breadcrumbs} />
          
          {/* Show error banner if there's an error */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 mb-6">
              <div className="flex items-center space-x-2">
                <Icon name="AlertCircle" size={16} className="text-destructive" />
                <span className="text-sm font-medium text-destructive">{error}</span>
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
          
          {/* Page Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              {/* Application Name Display */}
              {sloData?.application && (
                <div className="mb-4">
                  <div className="flex items-center space-x-3 px-4 py-3 bg-primary/10 border border-primary/20 rounded-lg">
                    <Icon name="Building" size={20} className="text-primary" />
                    <div>
                      <p className="text-sm font-medium text-primary mb-1">Application</p>
                      <p className="text-xl font-bold text-foreground">{sloData?.application}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center space-x-3 mb-2">
                <Icon name="Target" size={28} className="text-primary" />
                <h1 className="text-3xl font-bold text-foreground">Edit SLO: {sloData?.name || 'Loading...'}</h1>
                {hasUnsavedChanges && (
                  <div className="flex items-center space-x-2 px-3 py-1 bg-warning/10 border border-warning/20 rounded-full">
                    <Icon name="AlertCircle" size={14} className="text-warning" />
                    <span className="text-xs font-medium text-warning">Unsaved changes</span>
                  </div>
                )}
              </div>
              <p className="text-lg text-muted-foreground">
                Modify SLO configuration with detailed SLI management and version control
              </p>
            </div>
            
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                iconName="ArrowLeft"
                iconPosition="left"
                onClick={handleCancel}
              >
                Back to Management
              </Button>
              <Button
                variant="outline"
                iconName="Eye"
                iconPosition="left"
                onClick={() => navigate(`/slo-performance-analytics?id=${sloId}`)}
              >
                View Analytics
              </Button>
            </div>
          </div>

          {/* SLO Details Display */}
          <SLODetailsDisplay 
            sloData={sloData} 
            onNavigateToAnalytics={() => navigate(`/slo-performance-analytics?id=${sloId}`)}
          />

          {/* Tab Navigation */}
          <div className="border-b border-border mb-6">
            <nav className="flex space-x-8">
              {tabs?.map((tab) => (
                <button
                  key={tab?.id}
                  onClick={() => setActiveTab(tab?.id)}
                  className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm transition-micro ${
                    activeTab === tab?.id
                      ? 'border-primary text-primary' :'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                  }`}
                >
                  <Icon name={tab?.icon} size={16} />
                  <span>{tab?.label}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="space-y-6">
            {activeTab === 'configuration' && (
              <SLOEditForm
                sloData={sloData}
                onSave={handleSave}
                onCancel={handleCancel}
                isLoading={isLoading}
                onDataChange={() => setHasUnsavedChanges(true)}
              />
            )}

            {activeTab === 'history' && (
              <VersionHistory
                sloId={sloId}
                onRevert={handleVersionRevert}
              />
            )}

            {activeTab === 'dependencies' && (
              <DependencyVisualization
                sloId={sloId}
                onImpactAnalysis={handleImpactAnalysis}
              />
            )}
          </div>
        </div>
      </div>
      {/* Modals */}
      <ChangeImpactWarning
        changes={pendingChanges}
        onConfirm={handleImpactWarningConfirm}
        onCancel={handleImpactWarningCancel}
        isVisible={showImpactWarning}
      />
      <SaveOptionsModal
        isVisible={showSaveModal}
        onSave={handleSaveConfirm}
        onCancel={() => setShowSaveModal(false)}
        sloData={sloData}
      />
    </div>
  );
};

export default EditSLO;