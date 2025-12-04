import React, { useState, useEffect } from 'react';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import QuickActionMenu from '../../components/ui/QuickActionMenu';
import AnalyticsHeader from './components/AnalyticsHeader';
import MetricsSummaryPanel from './components/MetricsSummaryPanel';
import PerformanceChart from './components/PerformanceChart';
import ServiceHeatmap from './components/ServiceHeatmap';
import FilterControls from './components/FilterControls';
import AnomalyDetection from './components/AnomalyDetection';
import CustomDashboard from './components/CustomDashboard';

const SLOPerformanceAnalytics = () => {
  const [selectedTimeRange, setSelectedTimeRange] = useState('7d');
  const [activeTab, setActiveTab] = useState('overview');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [filters, setFilters] = useState({
    services: [],
    teams: [],
    sloTypes: [],
    criticality: []
  });
  const [dashboardWidgets, setDashboardWidgets] = useState([
    { id: 'slo-summary', position: 0 },
    { id: 'error-budget-trend', position: 1 },
    { id: 'service-health', position: 2 }
  ]);

  // Mock data for metrics summary
  const metricsData = {
    averageCompliance: 99.2,
    complianceTrend: 2.1,
    errorBudgetUtilization: 34.7,
    budgetTrend: -5.3,
    violationFrequency: 3.2,
    violationTrend: -12.5,
    activeSLOs: 47,
    sloTrend: 8.7
  };

  // Mock data for performance charts
  const performanceData = [
    {
      timestamp: "Nov 26",
      compliance: 99.5,
      errorBudget: 25.3,
      availability: 99.8,
      latency: 145
    },
    {
      timestamp: "Nov 27",
      compliance: 99.2,
      errorBudget: 32.1,
      availability: 99.6,
      latency: 167
    },
    {
      timestamp: "Nov 28",
      compliance: 98.9,
      errorBudget: 45.7,
      availability: 99.4,
      latency: 189
    },
    {
      timestamp: "Nov 29",
      compliance: 99.7,
      errorBudget: 18.9,
      availability: 99.9,
      latency: 123
    },
    {
      timestamp: "Nov 30",
      compliance: 99.4,
      errorBudget: 28.4,
      availability: 99.7,
      latency: 156
    },
    {
      timestamp: "Dec 01",
      compliance: 99.8,
      errorBudget: 15.2,
      availability: 99.9,
      latency: 134
    },
    {
      timestamp: "Dec 02",
      compliance: 99.3,
      errorBudget: 31.8,
      availability: 99.5,
      latency: 178
    }
  ];

  // Mock data for service heatmap
  const heatmapData = [
    {
      id: 1,
      name: "User Auth",
      compliance: 99.9,
      errorBudgetUsed: 12,
      violations: 0,
      team: "Platform Team",
      critical: true
    },
    {
      id: 2,
      name: "Payment API",
      compliance: 99.5,
      errorBudgetUsed: 34,
      violations: 2,
      team: "Payment Team",
      critical: true
    },
    {
      id: 3,
      name: "Search Service",
      compliance: 98.8,
      errorBudgetUsed: 67,
      violations: 5,
      team: "User Experience",
      critical: false
    },
    {
      id: 4,
      name: "Notifications",
      compliance: 99.7,
      errorBudgetUsed: 23,
      violations: 1,
      team: "Platform Team",
      critical: false
    },
    {
      id: 5,
      name: "Analytics",
      compliance: 99.1,
      errorBudgetUsed: 45,
      violations: 3,
      team: "Data Engineering",
      critical: false
    },
    {
      id: 6,
      name: "File Storage",
      compliance: 99.8,
      errorBudgetUsed: 18,
      violations: 1,
      team: "Infrastructure",
      critical: true
    },
    {
      id: 7,
      name: "Recommendations",
      compliance: 97.9,
      errorBudgetUsed: 89,
      violations: 8,
      team: "Data Engineering",
      critical: false
    },
    {
      id: 8,
      name: "Order Management",
      compliance: 99.6,
      errorBudgetUsed: 28,
      violations: 2,
      team: "Payment Team",
      critical: true
    }
  ];

  // Mock data for anomaly detection
  const anomaliesData = [
    {
      id: 1,
      title: "Unusual Latency Spike in Search Service",
      description: "P99 latency increased by 340% compared to baseline, affecting user experience during peak hours.",
      service: "Search Service",
      severity: "critical",
      timestamp: "2025-11-02T11:30:00Z",
      impact: "High - 15% of search requests affected",
      recommendations: [
        "Scale up search service instances",
        "Review recent deployment changes",
        "Check database query performance"
      ]
    },
    {
      id: 2,
      title: "Error Rate Anomaly in Payment Processing",
      description: "Error rate exceeded normal variance by 250%, potentially indicating integration issues.",
      service: "Payment API",
      severity: "high",
      timestamp: "2025-11-02T10:15:00Z",
      impact: "Medium - 8% increase in failed transactions",
      recommendations: [
        "Investigate third-party payment gateway status",
        "Review error logs for common patterns",
        "Consider fallback payment methods"
      ]
    },
    {
      id: 3,
      title: "Memory Usage Pattern Change",
      description: "Gradual memory consumption increase detected in recommendation engine over 48 hours.",
      service: "Recommendations",
      severity: "medium",
      timestamp: "2025-11-02T08:45:00Z",
      impact: "Low - Performance degradation expected in 6-8 hours",
      recommendations: [
        "Schedule memory optimization review",
        "Monitor for potential memory leaks",
        "Prepare for service restart if needed"
      ]
    }
  ];

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'BarChart3' },
    { id: 'trends', label: 'Trends', icon: 'TrendingUp' },
    { id: 'heatmap', label: 'Service Heatmap', icon: 'Grid3X3' },
    { id: 'anomalies', label: 'Anomalies', icon: 'AlertTriangle' },
    { id: 'dashboard', label: 'Custom Dashboard', icon: 'Layout' }
  ];

  const handleTimeRangeChange = (range) => {
    setSelectedTimeRange(range);
    console.log('Time range changed to:', range);
  };

  const handleExport = () => {
    console.log('Export analytics data');
  };

  const handleScheduleReport = () => {
    console.log('Schedule automated report');
  };

  const handleFilterChange = (filterKey, value) => {
    setFilters(prev => ({
      ...prev,
      [filterKey]: value
    }));
  };

  const handleResetFilters = () => {
    setFilters({
      services: [],
      teams: [],
      sloTypes: [],
      criticality: []
    });
  };

  const handleWidgetAdd = (widget) => {
    setDashboardWidgets(prev => [
      ...prev,
      { id: widget?.id, position: prev?.length }
    ]);
  };

  const handleWidgetRemove = (widgetId) => {
    setDashboardWidgets(prev => prev?.filter(w => w?.id !== widgetId));
  };

  const handleWidgetReorder = (widgets) => {
    setDashboardWidgets(widgets);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-6">
            <MetricsSummaryPanel metricsData={metricsData} />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <PerformanceChart 
                chartData={performanceData}
                title="SLO Compliance Trends"
                type="line"
              />
              <PerformanceChart 
                chartData={performanceData}
                title="Error Budget Consumption"
                type="bar"
              />
            </div>
          </div>
        );
      
      case 'trends':
        return (
          <div className="space-y-6">
            <PerformanceChart 
              chartData={performanceData}
              title="Historical Performance Analysis"
              type="line"
            />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <PerformanceChart 
                chartData={performanceData}
                title="Availability Metrics"
                type="area"
              />
              <PerformanceChart 
                chartData={performanceData}
                title="Latency Distribution"
                type="bar"
              />
            </div>
          </div>
        );
      
      case 'heatmap':
        return (
          <ServiceHeatmap heatmapData={heatmapData} />
        );
      
      case 'anomalies':
        return (
          <AnomalyDetection anomalies={anomaliesData} />
        );
      
      case 'dashboard':
        return (
          <CustomDashboard 
            widgets={dashboardWidgets}
            onWidgetAdd={handleWidgetAdd}
            onWidgetRemove={handleWidgetRemove}
            onWidgetReorder={handleWidgetReorder}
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
          <Breadcrumb />
          
          <AnalyticsHeader 
            selectedTimeRange={selectedTimeRange}
            onTimeRangeChange={handleTimeRangeChange}
            onExport={handleExport}
            onScheduleReport={handleScheduleReport}
          />

          <FilterControls 
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            isExpanded={filtersExpanded}
            onToggleExpanded={() => setFiltersExpanded(!filtersExpanded)}
          />

          {/* Tab Navigation */}
          <div className="bg-card border border-border rounded-lg mb-6">
            <div className="flex overflow-x-auto">
              {tabs?.map((tab) => (
                <button
                  key={tab?.id}
                  onClick={() => setActiveTab(tab?.id)}
                  className={`flex items-center space-x-2 px-6 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-micro ${
                    activeTab === tab?.id
                      ? 'border-primary text-primary bg-primary/5' :'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                  }`}
                >
                  <span className="text-lg">
                    {tab?.icon === 'BarChart3' && '📊'}
                    {tab?.icon === 'TrendingUp' && '📈'}
                    {tab?.icon === 'Grid3X3' && '🔥'}
                    {tab?.icon === 'AlertTriangle' && '⚠️'}
                    {tab?.icon === 'Layout' && '📋'}
                  </span>
                  <span>{tab?.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          {renderTabContent()}
        </div>
      </main>
      <QuickActionMenu />
    </div>
  );
};

export default SLOPerformanceAnalytics;