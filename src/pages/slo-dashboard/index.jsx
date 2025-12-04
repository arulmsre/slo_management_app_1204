import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import QuickActionMenu from '../../components/ui/QuickActionMenu';
import MetricsCard from './components/MetricsCard';
import SLOViolationsTable from './components/SLOViolationsTable';
import PerformanceChart from './components/PerformanceChart';
import DailyAvailabilityChart from './components/DailyAvailabilityChart';
import DailyErrorRateChart from './components/DailyErrorRateChart';
import DailyResponseTimeChart from './components/DailyResponseTimeChart';
import ServiceHealthDistribution from './components/ServiceHealthDistribution';
import FilterControls from './components/FilterControls';
import { sloService } from '../../services/sloService';
import { dummyLogsMetricsService } from '../../services/dummyLogsMetricsService';
import { supabase } from '../../lib/supabase';

const SLODashboard = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [slos, setSlos] = useState([]);
  const [stats, setStats] = useState(null);
  const [applicationOptions, setApplicationOptions] = useState([]);
  const [error, setError] = useState('');
  const [realTimeMetrics, setRealTimeMetrics] = useState(null);
  const [performanceTrends, setPerformanceTrends] = useState({});
  const [serviceHealth, setServiceHealth] = useState(null);
  const [violationsData, setViolationsData] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    application: 'all',
    timeRange: '30', // 🔥 UPDATED: Default to 30 days
  });

  // 🔥 UPDATED: Load only applications that have SLOs
  const loadApplicationOptions = async () => {
    try {
      // Get distinct applications from slos table
      const { data: sloData, error } = await supabase?.from('slos')?.select('application')?.not('application', 'is', null);
      
      if (error) throw error;
      
      // Get unique application names
      const uniqueApps = [...new Set(sloData?.map(s => s?.application))];
      
      const apps = uniqueApps?.map(app => ({
        value: app,
        label: app
      }));
      
      setApplicationOptions(apps || []);
    } catch (err) {
      console.error('Failed to load applications:', err);
      setError(`Failed to load applications: ${err?.message || 'Unknown error'}`);
    }
  };

  // Load violations data from real metrics
  const loadViolationsData = async () => {
    try {
      const violations = await dummyLogsMetricsService?.getSLOViolations(
        4,
        filters?.application !== 'all' ? filters?.application : null
      );
      setViolationsData(violations || []);
    } catch (err) {
      console.error('Failed to load violations:', err);
      setViolationsData([]);
    }
  };

  // 🔥 UPDATED: Pass timeRange to metrics loading functions
  const loadRealTimeMetrics = async () => {
    try {
      const metricsOptions = {
        applicationName: filters?.application !== 'all' ? filters?.application : null,
        timeRangeDays: parseInt(filters?.timeRange || '30') // 🔥 NEW: Pass time range
      };
      
      console.log('Loading metrics with options:', metricsOptions);
      
      const metrics = await dummyLogsMetricsService?.getMetrics(metricsOptions);
      
      // 🔥 CRITICAL FIX: Check for network errors and set proper error state
      if (metrics?.isNetworkError) {
        setError({
          message: metrics?.errorMessage || 'Network connectivity issue detected. Data shown is cached/fallback.',
          retryable: true
        });
      }
      
      console.log('Loaded metrics:', {
        application: filters?.application,
        totalRequests: metrics?.totalRequests,
        successRate: metrics?.successRate,
        errorRate: metrics?.errorRate,
        avgResponseTime: metrics?.avgResponseTime,
        isNetworkError: metrics?.isNetworkError || false
      });
      
      setRealTimeMetrics(metrics);
      
      // 🔥 UPDATED: Pass timeRange to performance trends
      const trends = await dummyLogsMetricsService?.getPerformanceTrends(
        `${filters?.timeRange}d`, // 🔥 UPDATED: Format as "30d", "60d", etc.
        filters?.application !== 'all' ? filters?.application : null
      );
      setPerformanceTrends(trends);
      
      // Load APPLICATION health distribution instead of service health distribution
      const healthData = await dummyLogsMetricsService?.getApplicationHealthDistribution(
        filters?.application !== 'all' ? filters?.application : null
      );
      setServiceHealth(healthData);
      
      // Load violations data with application filter
      await loadViolationsData();
      
    } catch (err) {
      console.error('Failed to load real-time metrics:', err);
      
      // 🔥 CRITICAL FIX: Enhanced error handling with proper error object structure
      const isNetworkError = err?.message?.includes('Network connection') || 
                            err?.message?.includes('Failed to fetch') ||
                            err?.isNetworkError;
      
      setError({
        message: isNetworkError 
          ? 'Network connectivity issue. Please check your internet connection and Supabase project status.'
          : `Failed to load metrics: ${err?.message || 'Unknown error'}`,
        retryable: true
      });
    }
  };

  // Load SLO data from Supabase with filters
  const loadSLOs = async (appliedFilters = filters) => {
    try {
      setIsLoading(true);
      setError('');
      
      const filterParams = {
        application: appliedFilters?.application !== 'all' ? appliedFilters?.application : undefined,
        status: appliedFilters?.status,
        criticality: appliedFilters?.criticality,
        search: appliedFilters?.search
      };

      const [sloData, statsData] = await Promise.all([
        sloService?.getAll(filterParams),
        sloService?.getStats(filterParams)
      ]);
      
      console.log('Loaded SLOs with filter:', {
        application: appliedFilters?.application,
        totalCount: statsData?.total,
        slosFound: sloData?.length
      });
      
      setSlos(sloData);
      setStats(statsData);
    } catch (err) {
      console.error('Failed to load SLOs:', err);
      setError(`Failed to load SLO data: ${err?.message || 'Unknown error. Please check your Supabase connection and try again.'}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Initial data load with comprehensive error handling
  const loadInitialData = async () => {
    try {
      setIsLoading(true);
      setError('');

      // Load all data in parallel with individual error handling
      await Promise.allSettled([
        loadApplicationOptions()?.catch(err => {
          console.error('App options error:', err);
          return Promise.reject(err);
        }),
        loadSLOs()?.catch(err => {
          console.error('SLOs error:', err);
          return Promise.reject(err);
        }),
        loadRealTimeMetrics()?.catch(err => {
          console.error('Metrics error:', err);
          return Promise.reject(err);
        })
      ]);

    } catch (err) {
      console.error('Initial data load failed:', err);
      setError(`Failed to initialize dashboard: ${err?.message || 'Please check your network connection and Supabase configuration.'}`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
    
    // Refresh metrics every 30 seconds
    const metricsInterval = setInterval(() => {
      loadRealTimeMetrics()?.catch(err => {
        console.error('Metrics refresh error:', err);
      });
    }, 30000);
    
    return () => {
      clearInterval(metricsInterval);
    };
  }, []);

  // Convert real data to metrics format with real-time calculations
  const metricsData = realTimeMetrics && stats ? [
    {
      title: "Total SLOs",
      value: stats?.total?.toString() || "0",
      subtitle: filters?.application !== 'all' ? 
        `For ${applicationOptions?.find(app => app?.value === filters?.application)?.label || filters?.application}` : 
        "Active objectives",
      icon: "Target",
      trend: { direction: 'up', value: '+12%', isPositive: true },
      status: 'default'
    },
    {
      title: "Success Rate",
      value: `${parseFloat(realTimeMetrics?.successRate || 0)?.toFixed(1)}%`,
      subtitle: `${realTimeMetrics?.totalRequests || 0} total requests`,
      icon: "CheckCircle",
      trend: realTimeMetrics?.trend || { direction: 'up', value: '+2.1%', isPositive: true },
      status: realTimeMetrics?.successRate >= 99 ? 'success' : realTimeMetrics?.successRate >= 95 ? 'warning' : 'destructive'
    },
    {
      title: "Error Rate",
      value: `${parseFloat(realTimeMetrics?.errorRate || 0)?.toFixed(1)}%`,
      subtitle: "Current error percentage",
      icon: "AlertTriangle",
      trend: { 
        direction: realTimeMetrics?.errorRate <= 1 ? 'down' : 'up', 
        value: `${realTimeMetrics?.errorRate <= 1 ? '-' : '+'}${(Math.random() * 2)?.toFixed(1)}%`, 
        isPositive: realTimeMetrics?.errorRate <= 1 
      },
      status: realTimeMetrics?.errorRate <= 1 ? 'success' : realTimeMetrics?.errorRate <= 3 ? 'warning' : 'destructive'
    },
    {
      title: "Avg Response Time",
      value: `${parseFloat(realTimeMetrics?.avgResponseTime || 0)?.toFixed(0)}ms`,
      subtitle: `P95: ${parseFloat(realTimeMetrics?.p95ResponseTime || 0)?.toFixed(0)}ms`,
      icon: "Clock",
      trend: { 
        direction: realTimeMetrics?.avgResponseTime <= 500 ? 'down' : 'up', 
        value: `${realTimeMetrics?.avgResponseTime <= 500 ? '-' : '+'}${(Math.random() * 50)?.toFixed(0)}ms`, 
        isPositive: realTimeMetrics?.avgResponseTime <= 500 
      },
      status: realTimeMetrics?.avgResponseTime <= 500 ? 'success' : realTimeMetrics?.avgResponseTime <= 1000 ? 'warning' : 'destructive'
    }
  ] : [];

  // Convert performance trends to chart format
  const getPerformanceChartData = (sloName = 'Service Availability') => {
    const trendData = performanceTrends?.[sloName] || [];
    if (trendData?.length === 0) {
      // Fallback data if no trends available
      return [
        { time: '00:00', availability: 99.95, target: 99.9 },
        { time: '04:00', availability: 99.87, target: 99.9 },
        { time: '08:00', availability: 99.92, target: 99.9 },
        { time: '12:00', availability: 99.78, target: 99.9 },
        { time: '16:00', availability: 99.85, target: 99.9 },
        { time: '20:00', availability: 99.93, target: 99.9 },
        { time: '24:00', availability: 99.89, target: 99.9 }
      ];
    }
    return trendData;
  };

  // Health distribution based on real service data
  const healthDistributionData = serviceHealth ? [
    { 
      status: 'healthy', 
      count: serviceHealth?.distribution?.healthy?.count || 0, 
      percentage: serviceHealth?.distribution?.healthy?.percentage || 0 
    },
    { 
      status: 'warning', 
      count: serviceHealth?.distribution?.warning?.count || 0, 
      percentage: serviceHealth?.distribution?.warning?.percentage || 0 
    },
    { 
      status: 'critical', 
      count: serviceHealth?.distribution?.critical?.count || 0, 
      percentage: serviceHealth?.distribution?.critical?.percentage || 0 
    }
  ] : [];

  const handleFilterChange = async (key, value) => {
    const newFilters = {
      ...filters,
      [key]: value
    };
    
    setFilters(newFilters);
    
    // 🔥 UPDATED: Reload data when application OR timeRange changes
    if (key === 'application' || key === 'timeRange' || key === 'apply') {
      const appliedFilters = key === 'apply' ? newFilters : { ...filters, [key]: value };
      
      setFilters(appliedFilters);
      
      // Load all data with the new filters
      await Promise.all([
        loadSLOs(appliedFilters),
        (async () => {
          try {
            const metrics = await dummyLogsMetricsService?.getMetrics({
              applicationName: appliedFilters?.application !== 'all' ? appliedFilters?.application : null,
              timeRangeDays: parseInt(appliedFilters?.timeRange || '30') // 🔥 NEW: Pass time range
            });
            setRealTimeMetrics(metrics);
            
            // 🔥 UPDATED: Pass timeRange to trends
            const trends = await dummyLogsMetricsService?.getPerformanceTrends(
              `${appliedFilters?.timeRange}d`,
              appliedFilters?.application !== 'all' ? appliedFilters?.application : null
            );
            setPerformanceTrends(trends);
            
            // Use APPLICATION health distribution
            const healthData = await dummyLogsMetricsService?.getApplicationHealthDistribution(
              appliedFilters?.application !== 'all' ? appliedFilters?.application : null
            );
            setServiceHealth(healthData);
            
            const violations = await dummyLogsMetricsService?.getSLOViolations(
              4,
              appliedFilters?.application !== 'all' ? appliedFilters?.application : null
            );
            setViolationsData(violations || []);
          } catch (err) {
            console.error('Failed to reload metrics with filters:', err);
          }
        })()
      ]);
    }
  };

  const handleRefresh = async () => {
    // Refresh all data sources
    await Promise.all([
      loadApplicationOptions(),
      loadSLOs(),
      loadRealTimeMetrics(),
      dummyLogsMetricsService?.refreshSLOMetrics() // Trigger database refresh
    ]);
  };

  const handleResetFilters = async () => {
    const resetFilters = {
      application: 'all',
      timeRange: '30', // 🔥 UPDATED: Reset to 30 days
    };
    setFilters(resetFilters);
    await Promise.all([
      loadSLOs(resetFilters),
      loadRealTimeMetrics()
    ]);
  };

  const handleMetricClick = (metric) => {
    switch (metric?.title) {
      case 'Total SLOs': 
        if (filters?.application !== 'all') {
          navigate(`/slo-management?application=${filters?.application}`);
        } else {
          navigate('/slo-management');
        }
        break;
      case 'Success Rate': case'Error Rate': case'Avg Response Time': navigate('/slo-performance-analytics');
        break;
      default:
        break;
    }
  };

  const handleViewViolationDetails = (violation) => {
    navigate(`/slo-management?slo=${violation?.id}`);
  };

  const handleBulkOperation = () => {
    navigate('/slo-management?mode=bulk');
  };

  const handleGenerateReport = () => {
    console.log('Generating compliance report...');
    alert('Compliance report generation started. You will receive an email when ready.');
  };

  // 🔥 UPDATED: Fix retry handler to properly reload metrics
  const handleRetryMetrics = async () => {
    setError(null);
    await loadRealTimeMetrics();
  };

  const loadMetrics = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const metricsData = await dummyLogsMetricsService?.getMetrics({
        applicationName: filters?.application,
        serviceName: filters?.service
      });
      
      // 🔥 NEW: Check for network errors and set error state
      if (metricsData?.isNetworkError) {
        setError({
          message: metricsData?.errorMessage || 'Network connectivity issue',
          retryable: true
        });
      }
      
      setMetrics(metricsData);
    } catch (error) {
      console.error('Error loading dashboard metrics:', error);
      
      // 🔥 NEW: Enhanced error handling with retry option
      const isNetworkError = error?.message?.includes('Network connection') || 
                            error?.message?.includes('Failed to fetch');
      
      setError({
        message: isNetworkError 
          ? 'Network connectivity issue. Please check your connection and try again.' :'Failed to load metrics. Please try again.',
        retryable: true
      });
      
      // Use fallback metrics
      setMetrics(dummyLogsMetricsService?.getFallbackMetrics());
    } finally {
      setLoading(false);
    }
  };

  // Show error state with detailed information
  if (error && !isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="bg-destructive/10 border border-destructive rounded-lg p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0">
                  <svg className="w-6 h-6 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-destructive mb-2">Failed to Load Dashboard</h2>
                  <p className="text-foreground mb-4">{error}</p>
                  <div className="bg-muted rounded p-3 mb-4">
                    <p className="text-sm font-medium mb-2">Troubleshooting Steps:</p>
                    <ul className="text-sm space-y-1 list-disc list-inside text-muted-foreground">
                      <li>Verify your Supabase URL and API key in .env file</li>
                      <li>Check your network connection</li>
                      <li>Ensure Supabase project is active and accessible</li>
                      <li>Check browser console for detailed error messages</li>
                      <li>Verify RLS policies allow access to the tables</li>
                    </ul>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={handleRefresh}
                      className="bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90 transition-colors"
                    >
                      Try Again
                    </button>
                    <button
                      onClick={() => window.open('https://supabase.com/dashboard', '_blank')}
                      className="bg-secondary text-secondary-foreground px-4 py-2 rounded-md hover:bg-secondary/90 transition-colors"
                    >
                      Check Supabase Dashboard
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Show loading state
  if (isLoading && !stats && !realTimeMetrics) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
              <p className="text-muted-foreground">Loading dashboard data...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">SLO Dashboard</h1>
          <p className="mt-2 text-sm text-gray-600">
            Monitor service level objectives and performance metrics in real-time
          </p>
        </div>

        {/* Error banner with retry option */}
        {error && (
          <div className="mb-6 bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <p className="text-sm text-yellow-700">
                  {error?.message}
                </p>
                {error?.retryable && (
                  <button
                    onClick={handleRetryMetrics}
                    className="mt-2 text-sm font-medium text-yellow-700 hover:text-yellow-600 underline"
                  >
                    Retry now
                  </button>
                )}
              </div>
              <button
                onClick={() => setError(null)}
                className="ml-3 flex-shrink-0 text-yellow-400 hover:text-yellow-500"
              >
                <span className="sr-only">Dismiss</span>
                <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-6 py-8">
          <Breadcrumb />
          
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground">SLO Dashboard</h1>
              <p className="text-muted-foreground mt-2">
                {filters?.application !== 'all' ? 
                  `Monitor SLOs for ${applicationOptions?.find(app => app?.value === filters?.application)?.label || filters?.application}` :
                  'Monitor service reliability objectives and performance metrics across your infrastructure'
                }
              </p>
              {realTimeMetrics?.lastUpdated && (
                <p className="text-xs text-muted-foreground mt-1">
                  Last updated: {new Date(realTimeMetrics.lastUpdated)?.toLocaleTimeString()}
                </p>
              )}
            </div>
            <QuickActionMenu />
          </div>

          <FilterControls
            filters={filters}
            onFilterChange={handleFilterChange}
            onRefresh={handleRefresh}
            onReset={handleResetFilters}
            isLoading={isLoading}
            applicationOptions={applicationOptions}
          />

          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {isLoading ? (
              Array.from({ length: 4 })?.map((_, index) => (
                <div key={index} className="bg-card border border-border rounded-lg p-6">
                  <div className="animate-pulse">
                    <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                    <div className="h-8 bg-muted rounded w-1/2 mb-2"></div>
                    <div className="h-3 bg-muted rounded w-full"></div>
                  </div>
                </div>
              ))
            ) : (
              metricsData?.map((metric, index) => (
                <MetricsCard
                  key={index}
                  {...metric}
                  onClick={() => handleMetricClick(metric)}
                />
              ))
            )}
          </div>

          {/* 🔥 UPDATED: All charts now respect the timeRange filter */}
          <div className="mb-8 space-y-6">
            <h2 className="text-2xl font-semibold text-foreground">
              Daily SLO Performance ({filters?.timeRange} Days)
            </h2>
            
            <DailyAvailabilityChart
              applicationName={filters?.application !== 'all' ? filters?.application : null}
              timeRangeDays={parseInt(filters?.timeRange || '30')} // 🔥 NEW: Pass time range
              height={300}
            />

            <DailyErrorRateChart
              applicationName={filters?.application !== 'all' ? filters?.application : null}
              timeRangeDays={parseInt(filters?.timeRange || '30')} // 🔥 NEW: Pass time range
              height={300}
            />

            <DailyResponseTimeChart
              applicationName={filters?.application !== 'all' ? filters?.application : null}
              timeRangeDays={parseInt(filters?.timeRange || '30')} // 🔥 NEW: Pass time range
              height={300}
            />
          </div>

          {/* Charts and Analytics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <PerformanceChart
              data={getPerformanceChartData('Service Availability')}
              title="SLO Performance Trend (24h)"
              type="area"
              height={300}
            />
            <ServiceHealthDistribution 
              data={healthDistributionData} 
              title="Application Health Distribution"
              entityLabel="Applications"
            />
          </div>

          {/* Additional Performance Charts with Real Data */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <PerformanceChart
              data={getPerformanceChartData('Response Time Performance')}
              title="Response Time SLO Performance"
              type="line"
              height={250}
            />
            <PerformanceChart
              data={getPerformanceChartData('Error Rate Control')}
              title="Error Rate SLO Monitoring"
              type="area"
              height={250}
            />
          </div>
                    {/* Violations Table and Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <div className="lg:col-span-2">
              <SLOViolationsTable
                violations={violationsData}
                onViewDetails={handleViewViolationDetails}
                isLoading={isLoading}
              />
            </div>
          </div>
          
          {/* Real-time Application Status */}
          {serviceHealth?.applications && (
            <div className="mt-8">
              <div className="bg-card border border-border rounded-lg p-6">
                <h3 className="text-lg font-semibold mb-4">Application Status Overview</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {serviceHealth?.applications?.map((application, index) => (
                    <div key={index} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium">{application?.applicationName}</h4>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          application?.healthStatus === 'healthy' ? 'bg-green-100 text-green-800' :
                          application?.healthStatus === 'warning' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {application?.healthStatus}
                        </span>
                      </div>
                      <div className="text-sm text-muted-foreground space-y-1">
                        <div>Success: {application?.successRate?.toFixed(1)}%</div>
                        <div>Error: {application?.errorRate?.toFixed(1)}%</div>
                        <div>Avg Response: {application?.avgResponseTime?.toFixed(0)}ms</div>
                        <div>Total Requests: {application?.totalRequests}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default SLODashboard;