import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import QuickActionMenu from '../../components/ui/QuickActionMenu';
import CompositeSLOHeader from './components/CompositeSLOHeader';
import SLITable from './components/SLITable';
import DependencyVisualization from './components/DependencyVisualization';
import ErrorBudgetDistribution from './components/ErrorBudgetDistribution';
import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';

const CompositeSLODetails = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sloId = searchParams?.get('id') || '1';

  const [activeTab, setActiveTab] = useState('overview');
  const [callType, setCallType] = useState('parallel');

  // Mock composite SLO data
  const compositeSLO = {
    id: sloId,
    name: "E-commerce Platform Availability",
    description: "Composite SLO tracking overall platform availability across critical user journeys including authentication, product browsing, cart management, and checkout processes.",
    target: 99.9,
    status: "Warning",
    evaluationWindow: "30 days",
    sliCount: 5,
    currentPerformance: 99.7,
    errorBudgetRemaining: 65.2,
    uptime: 99.8,
    lastIncident: "2 days ago",
    application: "E-commerce Platform",
    qualifier: "Critical Path",
    warningThreshold: 99.5,
    criticalSLO: true,
    version: "v2.1",
    active: true,
    author: "Sarah Chen",
    sloType: "Composite",
    effectiveDate: "2025-01-01",
    endDate: "2025-12-31"
  };

  // Mock SLI data
  const [slis, setSlis] = useState([
    {
      id: "sli-1",
      name: "User Authentication Success Rate",
      sliUrl: "https://monitoring.company.com/auth-sli",
      service: "auth-service",
      threshold: 99.9,
      weight: 25,
      status: "Healthy",
      isCritical: true,
      sequence: 1,
      errorBudgetAllocated: 2.5,
      errorBudgetConsumed: 0.8
    },
    {
      id: "sli-2", 
      name: "Product Catalog Response Time",
      sliUrl: "https://monitoring.company.com/catalog-sli",
      service: "inventory-service",
      threshold: 95.0,
      weight: 20,
      status: "Warning",
      isCritical: false,
      sequence: 2,
      errorBudgetAllocated: 2.0,
      errorBudgetConsumed: 1.2
    },
    {
      id: "sli-3",
      name: "Payment Processing Success",
      sliUrl: "https://monitoring.company.com/payment-sli", 
      service: "payment-service",
      threshold: 99.95,
      weight: 30,
      status: "Critical",
      isCritical: true,
      sequence: 3,
      errorBudgetAllocated: 3.0,
      errorBudgetConsumed: 2.1
    },
    {
      id: "sli-4",
      name: "Order Confirmation Delivery",
      sliUrl: "https://monitoring.company.com/notification-sli",
      service: "notification-service", 
      threshold: 98.0,
      weight: 15,
      status: "Healthy",
      isCritical: false,
      sequence: 4,
      errorBudgetAllocated: 1.5,
      errorBudgetConsumed: 0.3
    },
    {
      id: "sli-5",
      name: "User Session Management",
      sliUrl: "https://monitoring.company.com/session-sli",
      service: "user-service",
      threshold: 99.5,
      weight: 10,
      status: "Healthy", 
      isCritical: false,
      sequence: 5,
      errorBudgetAllocated: 1.0,
      errorBudgetConsumed: 0.2
    }
  ]);

  const dependencies = slis?.map(sli => ({
    id: sli?.id,
    service: sli?.service,
    sliName: sli?.name,
    threshold: sli?.threshold,
    weight: sli?.weight,
    status: sli?.status,
    isCritical: sli?.isCritical,
    sequence: sli?.sequence
  }));

  const breadcrumbs = [
    { label: 'Dashboard', path: '/slo-dashboard', isActive: false },
    { label: 'SLO Management', path: '/slo-management', isActive: false },
    { label: 'Composite SLO Details', path: '/composite-slo-details', isActive: true }
  ];

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'BarChart3' },
    { id: 'slis', label: 'SLI Management', icon: 'GitBranch' },
    { id: 'dependencies', label: 'Dependencies', icon: 'Network' },
    { id: 'budget', label: 'Error Budget', icon: 'PieChart' }
  ];

  const handleEditSLO = () => {
    navigate(`/edit-slo?id=${sloId}&type=composite`);
  };

  const handleDeleteSLO = () => {
    if (window.confirm('Are you sure you want to delete this composite SLO? This action cannot be undone.')) {
      console.log('Deleting composite SLO:', sloId);
      navigate('/slo-management');
    }
  };

  const handleUpdateSLI = (sliId, updates) => {
    setSlis(prev => prev?.map(sli => 
      sli?.id === sliId ? { ...sli, ...updates } : sli
    ));
  };

  const handleDeleteSLI = (sliId) => {
    if (window.confirm('Are you sure you want to remove this SLI from the composite SLO?')) {
      setSlis(prev => prev?.filter(sli => sli?.id !== sliId));
    }
  };

  const handleReorderSLI = (sliId, newSequence) => {
    setSlis(prev => {
      const updatedSlis = [...prev];
      const sliIndex = updatedSlis?.findIndex(sli => sli?.id === sliId);
      const targetIndex = updatedSlis?.findIndex(sli => sli?.sequence === newSequence);
      
      if (sliIndex !== -1 && targetIndex !== -1) {
        // Swap sequences
        const tempSequence = updatedSlis?.[sliIndex]?.sequence;
        updatedSlis[sliIndex].sequence = updatedSlis?.[targetIndex]?.sequence;
        updatedSlis[targetIndex].sequence = tempSequence;
        
        // Sort by sequence
        updatedSlis?.sort((a, b) => a?.sequence - b?.sequence);
      }
      
      return updatedSlis;
    });
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-6">
            <CompositeSLOHeader 
              slo={compositeSLO}
              onEdit={handleEditSLO}
              onDelete={handleDeleteSLO}
            />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-card border border-border rounded-lg p-6 shadow-elevation-1">
                <h3 className="text-lg font-semibold text-foreground mb-4">Quick Stats</h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Active SLIs</span>
                    <span className="font-medium text-foreground">{slis?.length}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Critical SLIs</span>
                    <span className="font-medium text-foreground">
                      {slis?.filter(sli => sli?.isCritical)?.length}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Call Type</span>
                    <span className="font-medium text-foreground capitalize">{callType}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Weight</span>
                    <span className="font-medium text-foreground">
                      {slis?.reduce((sum, sli) => sum + sli?.weight, 0)}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-6 shadow-elevation-1">
                <h3 className="text-lg font-semibold text-foreground mb-4">Recent Activity</h3>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <Icon name="AlertTriangle" size={16} className="text-warning mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-foreground">Payment SLI threshold breach</div>
                      <div className="text-xs text-muted-foreground">2 hours ago</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Icon name="Edit" size={16} className="text-primary mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-foreground">SLI weights updated</div>
                      <div className="text-xs text-muted-foreground">1 day ago</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Icon name="Plus" size={16} className="text-success mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-foreground">New SLI added</div>
                      <div className="text-xs text-muted-foreground">3 days ago</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'slis':
        return (
          <SLITable
            slis={slis}
            onUpdateSLI={handleUpdateSLI}
            onDeleteSLI={handleDeleteSLI}
            onReorderSLI={handleReorderSLI}
            callType={callType}
            onCallTypeChange={setCallType}
          />
        );

      case 'dependencies':
        return (
          <DependencyVisualization
            dependencies={dependencies}
            callType={callType}
          />
        );

      case 'budget':
        return (
          <ErrorBudgetDistribution
            slis={slis}
            totalErrorBudget={10}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
            <div>
              <Breadcrumb customBreadcrumbs={breadcrumbs} />
              <h1 className="text-3xl font-bold text-foreground">Composite SLO Details</h1>
              <p className="text-muted-foreground mt-1">
                Manage Service Level Indicators and dependencies for composite SLO monitoring
              </p>
            </div>
            <QuickActionMenu />
          </div>

          {/* Tab Navigation */}
          <div className="bg-card border border-border rounded-lg mb-6 shadow-elevation-1">
            <div className="flex overflow-x-auto">
              {tabs?.map((tab) => (
                <button
                  key={tab?.id}
                  onClick={() => setActiveTab(tab?.id)}
                  className={`flex items-center gap-2 px-6 py-4 text-sm font-medium border-b-2 transition-micro whitespace-nowrap ${
                    activeTab === tab?.id
                      ? 'border-primary text-primary bg-primary/5' :'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  }`}
                >
                  <Icon name={tab?.icon} size={16} />
                  {tab?.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          <div className="space-y-6">
            {renderTabContent()}
          </div>

          {/* Action Bar */}
          <div className="fixed bottom-6 right-6 flex items-center gap-3 lg:hidden">
            <Button
              variant="outline"
              size="lg"
              iconName="ArrowLeft"
              onClick={() => navigate('/slo-management')}
              className="rounded-full shadow-elevation-3"
            />
            <Button
              variant="default"
              size="lg"
              iconName="Edit"
              onClick={handleEditSLO}
              className="rounded-full shadow-elevation-3"
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default CompositeSLODetails;