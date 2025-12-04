import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { dummyLogsMetricsService } from '../../../services/dummyLogsMetricsService';



const DailyAvailabilityChart = ({ 
  applicationName = null, 
  timeRangeDays = 30,
  height = 300 
}) => {
  const [chartData, setChartData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      console.log('🔥 DailyAvailabilityChart: Fetching data', {
        applicationName: applicationName || 'all',
        timeRangeDays
      });
      
      // Call the service to get daily SLO metrics with time range support
      const metrics = await dummyLogsMetricsService?.getDailySLOMetrics(
        applicationName && applicationName !== 'all' ? applicationName : null
      );
      
      console.log('✅ DailyAvailabilityChart: Data received', {
        metricsCount: metrics?.length,
        firstMetric: metrics?.[0]
      });

      if (!metrics || metrics?.length === 0) {
        console.warn('⚠️ No daily SLO metrics found');
        setChartData([]);
        setIsLoading(false);
        return;
      }

      // 🔥 UPDATED: Filter to exclude today and future dates, include yesterday to last 30 days
      const today = new Date();
      today?.setHours(0, 0, 0, 0); // Start of today
      
      const yesterday = new Date(today);
      yesterday?.setDate(yesterday?.getDate() - 1); // Yesterday
      
      const cutoffDate = new Date(today);
      cutoffDate?.setDate(cutoffDate?.getDate() - timeRangeDays); // 30 days ago from today
      
      const filteredMetrics = metrics
        ?.filter(metric => {
          const metricDate = new Date(metric?.date);
          metricDate?.setHours(0, 0, 0, 0);
          
          // Include only dates from cutoffDate to yesterday (exclude today and future)
          return metricDate >= cutoffDate && metricDate < today;
        })
        // 🔥 NEW: Sort by date in ascending order (oldest to newest)
        ?.sort((a, b) => new Date(a?.date) - new Date(b?.date));

      // Transform data for the chart
      const transformedData = filteredMetrics?.map(metric => ({
        name: new Date(metric?.date)?.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric' 
        }),
        Availability: parseFloat(metric?.availability || 0),
        Target: 99.9, // Standard SLO target
        fullDate: metric?.date
      }));

      setChartData(transformedData);
      setIsLoading(false);
    } catch (err) {
      console.error('❌ DailyAvailabilityChart: Error fetching data', err);
      setError(err?.message || 'Failed to load availability data');
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [applicationName, timeRangeDays]);

  if (isLoading) {
    return (
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-muted rounded w-1/3 mb-4"></div>
          <div className="h-64 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center gap-2 text-destructive">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{error}</span>
        </div>
      </div>
    );
  }

  // Calculate average and min/max availability
  const avgAvailability = chartData?.length > 0 
    ? (chartData?.reduce((sum, d) => sum + d?.Availability, 0) / chartData?.length)
    : 0;
  const minAvailability = chartData?.length > 0 
    ? Math.min(...chartData?.map(d => d?.Availability))
    : 0;
  const maxAvailability = chartData?.length > 0 
    ? Math.max(...chartData?.map(d => d?.Availability))
    : 0;

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            Daily Availability
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {applicationName || 'All Applications'} - Last {timeRangeDays} Days
          </p>
        </div>
      </div>

      {chartData?.length === 0 ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <p>No availability data available for the selected period</p>
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={height}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorAvailability" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis 
                dataKey="name" 
                tick={{ fill: '#6b7280', fontSize: 12 }}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis 
                tick={{ fill: '#6b7280', fontSize: 12 }}
                domain={[95, 100]}
                label={{ 
                  value: 'Availability %', 
                  angle: -90, 
                  position: 'insideLeft',
                  style: { fill: '#6b7280', fontSize: 12 }
                }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#fff', 
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
                formatter={(value, name) => {
                  if (name === 'Target') return [`${value?.toFixed(1)}%`, 'SLO Target'];
                  return [`${value?.toFixed(2)}%`, name];
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: '20px' }}
                iconType="line"
              />
              <Area
                type="monotone"
                dataKey="Availability"
                stroke="#10b981"
                fill="url(#colorAvailability)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="Target"
                stroke="#3b82f6"
                strokeDasharray="5 5"
                fill="none"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>

          {/* Summary Statistics */}
          <div className="mt-6 pt-6 border-t border-border grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Average</p>
              <p className="text-lg font-semibold text-green-600">
                {avgAvailability?.toFixed(2)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Minimum</p>
              <p className="text-lg font-semibold text-foreground">
                {minAvailability?.toFixed(2)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Maximum</p>
              <p className="text-lg font-semibold text-foreground">
                {maxAvailability?.toFixed(2)}%
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default DailyAvailabilityChart;