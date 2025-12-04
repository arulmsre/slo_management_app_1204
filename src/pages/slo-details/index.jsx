import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import Button from '../../components/ui/Button';
import Icon from '../../components/AppIcon';
import { sloService } from '../../services/sloService';



const SLODetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [slo, setSlo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [metricsData, setMetricsData] = useState([]);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [dateRange, setDateRange] = useState('30'); // Default 30 days
  const [latestMetrics, setLatestMetrics] = useState(null); // NEW: Store latest calculated metrics

  useEffect(() => {
    loadSLO();
  }, [id]);

  useEffect(() => {
    if (slo?.id) {
      loadMetricsData();
      loadLatestCalculatedMetrics(); // NEW: Load latest metrics for cards
    }
  }, [slo?.id, dateRange]);

  const loadSLO = async () => {
    try {
      setLoading(true);
      const data = await sloService?.getById(id);
      setSlo(data);
    } catch (err) {
      setError(err?.message || 'Failed to load SLO');
      console.error('Error loading SLO:', err);
    } finally {
      setLoading(false);
    }
  };

  // NEW: Load latest calculated metrics for metric cards
  const loadLatestCalculatedMetrics = async () => {
    try {
      console.log('📊 Fetching latest calculated metrics for SLO:', slo?.id);
      
      const metrics = await sloService?.getLatestSLOCalculatedMetrics(slo?.id);
      
      if (metrics) {
        console.log('✅ Latest calculated metrics loaded:', {
          actualPercentage: metrics?.actualPercentage,
          errorBudgetRemaining: metrics?.errorBudgetRemaining,
          sloHealthStatus: metrics?.sloHealthStatus
        });
        setLatestMetrics(metrics);
      } else {
        console.warn('⚠️ No calculated metrics available, using SLO default values');
        setLatestMetrics(null);
      }
    } catch (err) {
      console.error('❌ Error loading latest calculated metrics:', err);
      // Don't show error to user, just use fallback values
      setLatestMetrics(null);
    }
  };

  const loadMetricsData = async () => {
    try {
      setMetricsLoading(true);
      
      console.log('📊 Fetching daily performance trends for SLO:', {
        sloId: slo?.id,
        application: slo?.application,
        dateRange: dateRange
      });

      // NEW: Fetch calculated metrics from slo_calculated_metrics table
      const calculatedMetrics = await sloService?.getSLOCalculatedMetrics(
        slo?.id,
        parseInt(dateRange)
      );

      console.log('✅ Fetched calculated metrics data:', {
        count: calculatedMetrics?.length || 0,
        sample: calculatedMetrics?.[0] || 'No data',
        allData: calculatedMetrics
      });

      if (!calculatedMetrics || calculatedMetrics?.length === 0) {
        console.warn('⚠️ No calculated metrics data available');
        setMetricsData([]);
        return;
      }

      // Transform data for chart - use actual values from slo_calculated_metrics
      const chartData = calculatedMetrics?.map(metric => {
        const actualPercentage = metric?.actualPercentage || 0;
        const targetPercentage = metric?.targetPercentage || 0;
        const warningPercentage = metric?.warningPercentage || 0;

        console.log('📈 Processing calculated metric:', {
          date: metric?.calculatedDate,
          actualPercentage,
          targetPercentage,
          warningPercentage,
          errorBudgetRemaining: metric?.errorBudgetRemaining
        });

        return {
          date: new Date(metric?.calculatedDate)?.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric' 
          }),
          timestamp: new Date(metric?.calculatedDate)?.getTime(),
          actual: actualPercentage,
          target: targetPercentage,
          warning: warningPercentage,
          errorBudgetRemaining: metric?.errorBudgetRemaining
        };
      });

      console.log('📊 Final chart data from slo_calculated_metrics:', {
        dataPoints: chartData?.length,
        sample: chartData?.[0],
        allData: chartData
      });

      setMetricsData(chartData);
    } catch (err) {
      console.error('❌ Error loading daily performance trends:', err);
      setError(err?.message || 'Failed to load metrics data');
    } finally {
      setMetricsLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'text-success bg-success/10 border-success/20';
      case 'inactive':
        return 'text-warning bg-warning/10 border-warning/20';
      case 'draft':
        return 'text-info bg-info/10 border-info/20';
      case 'archived':
        return 'text-muted-foreground bg-muted border-border';
      default:
        return 'text-muted-foreground bg-muted border-border';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString)?.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatPercentage = (value) => {
    if (value === null || value === undefined) return 'N/A';
    return `${parseFloat(value)?.toFixed(2)}%`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading SLO details...</p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error || !slo) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="text-center">
              <Icon name="AlertTriangle" size={48} className="text-error mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-foreground mb-2">SLO Not Found</h2>
              <p className="text-muted-foreground mb-6">
                {error || 'The requested SLO could not be found.'}
              </p>
              <Link to="/slo-management">
                <Button variant="default">Back to SLO Management</Button>
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          {/* Breadcrumb */}
          <Breadcrumb />

          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
            <div className="mb-4 lg:mb-0">
              {/* Application Name Display */}
              {slo?.application && (
                <div className="mb-4">
                  <div className="flex items-center space-x-3 px-4 py-3 bg-primary/10 border border-primary/20 rounded-lg">
                    <Icon name="Building" size={20} className="text-primary" />
                    <div>
                      <p className="text-sm font-medium text-primary mb-1">Application</p>
                      <p className="text-xl font-bold text-foreground">{slo?.application}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-3xl font-bold text-foreground">
                  {slo?.name || 'Unknown SLO'}
                </h1>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(slo?.status)}`}>
                  {slo?.status || 'Unknown'}
                </span>
              </div>
              <p className="text-muted-foreground">
                {slo?.description || 'No description available'}
              </p>
            </div>

            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                iconName="Edit3"
                iconPosition="left"
                onClick={() => navigate(`/edit-slo/${id}`)}
              >
                Edit SLO
              </Button>
              <Button
                variant="outline"
                iconName="History"
                iconPosition="left"
                onClick={() => navigate(`/slo-history?id=${id}`)}
              >
                View History
              </Button>
            </div>
          </div>

          {/* SLO Overview Cards - UPDATED with calculated metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-muted-foreground">Target</h3>
                <Icon name="Target" size={16} className="text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatPercentage(latestMetrics?.targetPercentage || slo?.targetPercentage)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Desired performance level
              </p>
            </div>

            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-muted-foreground">Warning</h3>
                <Icon name="AlertTriangle" size={16} className="text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatPercentage(latestMetrics?.warningPercentage || slo?.warningThreshold)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Alert trigger threshold
              </p>
            </div>

            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-muted-foreground">Actual</h3>
                <Icon name="Activity" size={16} className="text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatPercentage(latestMetrics?.actualPercentage || slo?.actualPercentage || slo?.currentPercentage)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Current performance
              </p>
              {latestMetrics?.calculatedDate && (
                <p className="text-xs text-muted-foreground mt-1">
                  As of {new Date(latestMetrics?.calculatedDate)?.toLocaleDateString()}
                </p>
              )}
            </div>

            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-muted-foreground">Error Budget</h3>
                <Icon name="TrendingDown" size={16} className="text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {latestMetrics?.errorBudgetRemaining !== null && latestMetrics?.errorBudgetRemaining !== undefined 
                  ? formatPercentage(latestMetrics?.errorBudgetRemaining)
                  : formatPercentage(slo?.errorBudget)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Remaining error budget
              </p>
              {latestMetrics?.errorBudgetUtilized !== null && latestMetrics?.errorBudgetUtilized !== undefined && (
                <p className="text-xs text-muted-foreground mt-1">
                  Utilized: {formatPercentage(latestMetrics?.errorBudgetUtilized)}
                </p>
              )}
            </div>
          </div>

          {/* Daily Trend Chart - UPDATED to show data from slo_calculated_metrics */}
          <div className="bg-card border border-border rounded-lg p-6 mb-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
              <div className="mb-4 md:mb-0">
                <h2 className="text-xl font-semibold text-foreground mb-2 flex items-center">
                  <Icon name="TrendingUp" size={20} className="mr-2" />
                  Daily Performance Trend
                </h2>
                <p className="text-sm text-muted-foreground">
                  Actual vs Target performance from calculated metrics
                </p>
              </div>
              
              {/* Date Range Selector */}
              <div className="flex items-center space-x-2">
                <label className="text-sm font-medium text-muted-foreground">Time Range:</label>
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e?.target?.value)}
                  className="px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="7">Last 7 Days</option>
                  <option value="14">Last 14 Days</option>
                  <option value="30">Last 30 Days</option>
                  <option value="60">Last 60 Days</option>
                  <option value="90">Last 90 Days</option>
                </select>
              </div>
            </div>

            {metricsLoading ? (
              <div className="flex items-center justify-center h-96">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading chart data...</p>
                </div>
              </div>
            ) : metricsData?.length === 0 ? (
              <div className="flex items-center justify-center h-96 bg-muted/10 rounded-lg">
                <div className="text-center">
                  <Icon name="BarChart2" size={48} className="text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground mb-2">No metrics data available</p>
                  <p className="text-sm text-muted-foreground">
                    Metrics will appear once data collection begins
                  </p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={400}>
                <LineChart 
                  data={metricsData}
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis 
                    dataKey="date" 
                    stroke="#6b7280"
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis 
                    stroke="#6b7280"
                    style={{ fontSize: '12px' }}
                    domain={[0, 100]}
                    tickFormatter={(value) => `${value}%`}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      padding: '12px'
                    }}
                    formatter={(value) => [`${value?.toFixed(2)}%`, '']}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '20px' }}
                  />
                  
                  {/* Reference Lines */}
                  <ReferenceLine 
                    y={parseFloat(slo?.targetPercentage || 0)} 
                    stroke="#10b981" 
                    strokeDasharray="5 5"
                    label={{ value: 'Target', position: 'right', fill: '#10b981' }}
                  />
                  <ReferenceLine 
                    y={parseFloat(slo?.warningThreshold || 0)} 
                    stroke="#f59e0b" 
                    strokeDasharray="5 5"
                    label={{ value: 'Warning', position: 'right', fill: '#f59e0b' }}
                  />
                  
                  {/* Data Lines */}
                  <Line 
                    type="monotone" 
                    dataKey="actual" 
                    stroke="#3b82f6" 
                    strokeWidth={2}
                    dot={{ fill: '#3b82f6', r: 4 }}
                    activeDot={{ r: 6 }}
                    name="Actual Performance"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="target" 
                    stroke="#10b981" 
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                    name="Target"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}

            {/* Chart Legend */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center space-x-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="h-3 w-3 bg-blue-500 rounded-full"></div>
                <div>
                  <p className="text-sm font-medium text-foreground">Actual Performance</p>
                  <p className="text-xs text-muted-foreground">Real-time SLO measurements</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="h-3 w-3 bg-green-500 rounded-full"></div>
                <div>
                  <p className="text-sm font-medium text-foreground">Target Line</p>
                  <p className="text-xs text-muted-foreground">Desired performance level</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="h-3 w-3 bg-yellow-500 rounded-full"></div>
                <div>
                  <p className="text-sm font-medium text-foreground">Warning Threshold</p>
                  <p className="text-xs text-muted-foreground">Alert trigger level</p>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Information Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Information */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                <Icon name="Info" size={20} className="mr-2" />
                Basic Information
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p className="text-foreground mt-1">{slo?.name || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Description</label>
                  <p className="text-foreground mt-1">{slo?.description || 'No description provided'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Application/Service</label>
                  <p className="text-foreground mt-1">{slo?.application || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Author</label>
                  <p className="text-foreground mt-1">{slo?.author || 'Unknown'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">SLO Type</label>
                  <p className="text-foreground mt-1">
                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-primary/10 text-primary">
                      {slo?.sloType || 'N/A'}
                    </span>
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Critical SLO</label>
                  <p className="text-foreground mt-1">
                    {slo?.criticalSlo ? (
                      <span className="inline-flex items-center text-error">
                        <Icon name="AlertTriangle" size={16} className="mr-1" />
                        Yes
                      </span>
                    ) : (
                      <span className="text-muted-foreground">No</span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Technical Configuration */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                <Icon name="Settings" size={20} className="mr-2" />
                Technical Configuration
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Target Percentage</label>
                  <p className="text-foreground mt-1">{formatPercentage(slo?.targetPercentage)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Warning Threshold</label>
                  <p className="text-foreground mt-1">{formatPercentage(slo?.warningThreshold)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Evaluation Window</label>
                  <p className="text-foreground mt-1">{slo?.evaluationWindow || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Metric Source</label>
                  <p className="text-foreground mt-1">
                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-secondary/10 text-secondary">
                      {slo?.metricSource || 'N/A'}
                    </span>
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Metric Query</label>
                  <div className="mt-1 p-3 bg-muted rounded-md">
                    <code className="text-sm text-foreground break-all">
                      {slo?.metricQuery || 'No query specified'}
                    </code>
                  </div>
                </div>
              </div>
            </div>

            {/* Scheduling & Lifecycle */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                <Icon name="Calendar" size={20} className="mr-2" />
                Scheduling & Lifecycle
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Effective Date</label>
                  <p className="text-foreground mt-1">{formatDate(slo?.effectiveDate)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">End Date</label>
                  <p className="text-foreground mt-1">{formatDate(slo?.endDate)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Timezone</label>
                  <p className="text-foreground mt-1">{slo?.timezone || 'UTC'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Auto Activate</label>
                  <p className="text-foreground mt-1">
                    {slo?.autoActivate ? (
                      <span className="text-success">Yes</span>
                    ) : (
                      <span className="text-muted-foreground">No</span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Archive on Expiration</label>
                  <p className="text-foreground mt-1">
                    {slo?.archiveOnExpiration ? (
                      <span className="text-success">Yes</span>
                    ) : (
                      <span className="text-muted-foreground">No</span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Version</label>
                  <p className="text-foreground mt-1">
                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-info/10 text-info">
                      {slo?.version || 'v1.0'}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Alerting Configuration */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                <Icon name="Bell" size={20} className="mr-2" />
                Alerting & Notifications
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Alerting Enabled</label>
                  <p className="text-foreground mt-1">
                    {slo?.alertingEnabled ? (
                      <span className="text-success">Yes</span>
                    ) : (
                      <span className="text-muted-foreground">No</span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Alert Severity</label>
                  <p className="text-foreground mt-1">
                    <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${
                      slo?.alertSeverity === 'critical' ? 'bg-red-100 text-red-700' :
                      slo?.alertSeverity === 'high' ? 'bg-orange-100 text-orange-700' :
                      slo?.alertSeverity === 'medium'? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                    }`}>
                      {slo?.alertSeverity || 'medium'}
                    </span>
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Alert Recipients</label>
                  <p className="text-foreground mt-1">{slo?.alertRecipients || 'Not configured'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Alert Channels</label>
                  <p className="text-foreground mt-1">
                    {slo?.alertChannels && slo?.alertChannels?.length > 0 ? 
                      slo?.alertChannels?.join(', ') : 'Not configured'
                    }
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Custom Alert Message</label>
                  <p className="text-foreground mt-1">{slo?.customAlertMessage || 'Default message'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Escalation Timeout</label>
                  <p className="text-foreground mt-1">{slo?.escalationTimeout || '15m'}</p>
                </div>
              </div>
            </div>

            {/* Burn Rate Configuration */}
            {slo?.burnRateAlerting && (
              <div className="bg-card border border-border rounded-lg p-6">
                <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                  <Icon name="TrendingUp" size={20} className="mr-2" />
                  Burn Rate Configuration
                </h2>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Fast Burn Threshold</label>
                    <p className="text-foreground mt-1">{slo?.fastBurnThreshold || 'N/A'}x</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Slow Burn Threshold</label>
                    <p className="text-foreground mt-1">{slo?.slowBurnThreshold || 'N/A'}x</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Fast Burn Window</label>
                    <p className="text-foreground mt-1">{slo?.burnRateFastWindow || '1h'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Slow Burn Window</label>
                    <p className="text-foreground mt-1">{slo?.burnRateSlowWindow || '6h'}</p>
                  </div>
                </div>
              </div>
            )}

            {/* API Integration */}
            {(slo?.apiBaseUrl || slo?.sliUrl) && (
              <div className="bg-card border border-border rounded-lg p-6">
                <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                  <Icon name="Globe" size={20} className="mr-2" />
                  API Integration
                </h2>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">API Base URL</label>
                    <p className="text-foreground mt-1 break-all">{slo?.apiBaseUrl || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">SLI URL</label>
                    <p className="text-foreground mt-1 break-all">{slo?.sliUrl || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Auth Method</label>
                    <p className="text-foreground mt-1">
                      <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-secondary/10 text-secondary">
                        {slo?.authMethod || 'none'}
                      </span>
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">API Timeout</label>
                    <p className="text-foreground mt-1">{slo?.apiTimeout || '30'}s</p>
                  </div>
                </div>
              </div>
            )}

            {/* SLIs for ALL SLO Types - Enhanced to show both simple and composite SLIs */}
            {slo?.slis && slo?.slis?.length > 0 && (
              <div className="lg:col-span-2 bg-card border border-border rounded-lg p-6">
                <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                  <Icon name="Layers" size={20} className="mr-2" />
                  Service Level Indicators ({slo?.slis?.length})
                  <span className="ml-2 text-sm text-muted-foreground">
                    ({slo?.sloType} SLO)
                  </span>
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 font-medium text-muted-foreground">Name</th>
                        <th className="text-left py-2 font-medium text-muted-foreground">Service</th>
                        <th className="text-left py-2 font-medium text-muted-foreground">SLI URL</th>
                        <th className="text-left py-2 font-medium text-muted-foreground">Threshold</th>
                        <th className="text-left py-2 font-medium text-muted-foreground">Weight</th>
                        <th className="text-left py-2 font-medium text-muted-foreground">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slo?.slis?.map((sli) => (
                        <tr key={sli?.id} className="border-b border-border/50">
                          <td className="py-3 font-medium text-foreground">
                            {sli?.name || 'N/A'}
                            {sli?.isCritical && (
                              <Icon name="AlertTriangle" size={14} className="ml-2 inline text-error" />
                            )}
                          </td>
                          <td className="py-3 text-foreground">{sli?.service || 'N/A'}</td>
                          <td className="py-3 text-foreground">
                            <code className="text-xs bg-muted px-2 py-1 rounded break-all">
                              {sli?.sliUrl || 'N/A'}
                            </code>
                          </td>
                          <td className="py-3 text-foreground">{formatPercentage(sli?.threshold)}</td>
                          <td className="py-3 text-foreground">{sli?.weight || 1}</td>
                          <td className="py-3">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              sli?.status === 'healthy' ? 'bg-green-100 text-green-700' :
                              sli?.status === 'warning' ? 'bg-yellow-100 text-yellow-700' :
                              sli?.status === 'critical'? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
                            }`}>
                              {sli?.status || 'unknown'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
                <Icon name="Clock" size={20} className="mr-2" />
                Metadata
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-foreground mt-1">{formatDate(slo?.createdAt)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Last Modified</label>
                  <p className="text-foreground mt-1">{formatDate(slo?.updatedAt)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Health Status</label>
                  <p className="text-foreground mt-1">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                      slo?.sloHealthStatus === 'healthy' ? 'bg-green-100 text-green-700' :
                      slo?.sloHealthStatus === 'warning' ? 'bg-yellow-100 text-yellow-700' :
                      slo?.sloHealthStatus === 'critical'? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {slo?.sloHealthStatus || 'unknown'}
                    </span>
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Qualifier</label>
                  <p className="text-foreground mt-1">{slo?.qualifier || 'N/A'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SLODetails;