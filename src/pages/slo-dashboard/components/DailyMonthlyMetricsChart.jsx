import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { dummyLogsMetricsService } from '../../../services/dummyLogsMetricsService';

const DailyMonthlyMetricsChart = ({ 
  applicationName = null,
  timeRange = 'daily',
  height = 400
}) => {
  const [chartData, setChartData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedMetric, setSelectedMetric] = useState('all');

  const loadChartData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      let data = [];
      if (timeRange === 'daily') {
        data = await dummyLogsMetricsService?.getCurrentMonthDailyTrends(applicationName);
      } else {
        data = await dummyLogsMetricsService?.getMonthlySLOMetrics(applicationName);
      }

      // Transform data for recharts
      const transformedData = data?.map(item => ({
        name: timeRange === 'daily' ? 
          `Day ${item?.day}` : 
          new Date(item?.monthStart)?.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        date: timeRange === 'daily' ? item?.date : item?.monthStart,
        Availability: item?.availability,
        'Error Rate': item?.errorRate,
        'Avg Response Time': item?.avgResponseTime,
        requests: item?.totalRequests
      }));

      setChartData(transformedData);
    } catch (err) {
      console.error('Failed to load chart data:', err);
      setError(err?.message || 'Failed to load metrics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadChartData();
  }, [applicationName, timeRange]);

  const getChartConfig = () => {
    switch (selectedMetric) {
      case 'availability':
        return {
          dataKeys: ['Availability'],
          colors: ['#10b981'],
          yAxisLabel: 'Availability %'
        };
      case 'errorRate':
        return {
          dataKeys: ['Error Rate'],
          colors: ['#ef4444'],
          yAxisLabel: 'Error Rate %'
        };
      case 'responseTime':
        return {
          dataKeys: ['Avg Response Time'],
          colors: ['#3b82f6'],
          yAxisLabel: 'Response Time (ms)'
        };
      default:
        return {
          dataKeys: ['Availability', 'Error Rate', 'Avg Response Time'],
          colors: ['#10b981', '#ef4444', '#3b82f6'],
          yAxisLabel: 'Value'
        };
    }
  };

  const config = getChartConfig();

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

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            {timeRange === 'daily' ? 'Daily' : 'Monthly'} SLO Metrics
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {applicationName || 'All Applications'} - Current Month Performance
          </p>
        </div>
        
        <div className="flex gap-2">
          <select
            value={selectedMetric}
            onChange={(e) => setSelectedMetric(e?.target?.value)}
            className="px-3 py-2 border border-border rounded-md bg-background text-sm"
          >
            <option value="all">All Metrics</option>
            <option value="availability">Availability</option>
            <option value="errorRate">Error Rate</option>
            <option value="responseTime">Response Time</option>
          </select>
        </div>
      </div>
      {chartData?.length === 0 ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <p>No data available for the selected period</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorAvailability" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorErrorRate" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorResponseTime" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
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
              label={{ 
                value: config?.yAxisLabel, 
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
                if (name === 'Avg Response Time') {
                  return [`${value?.toFixed(2)} ms`, name];
                }
                return [`${value?.toFixed(2)}%`, name];
              }}
            />
            <Legend 
              wrapperStyle={{ paddingTop: '20px' }}
              iconType="line"
            />
            {config?.dataKeys?.map((key, index) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                stroke={config?.colors?.[index]}
                fill={`url(#color${key?.replace(/\s+/g, '')})`}
                strokeWidth={2}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      )}
      {/* Summary Statistics */}
      {chartData?.length > 0 && (
        <div className="mt-6 pt-6 border-t border-border grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Avg Availability</p>
            <p className="text-lg font-semibold text-foreground">
              {(chartData?.reduce((sum, d) => sum + d?.Availability, 0) / chartData?.length)?.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Avg Error Rate</p>
            <p className="text-lg font-semibold text-foreground">
              {(chartData?.reduce((sum, d) => sum + d?.['Error Rate'], 0) / chartData?.length)?.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Avg Response Time</p>
            <p className="text-lg font-semibold text-foreground">
              {(chartData?.reduce((sum, d) => sum + d?.['Avg Response Time'], 0) / chartData?.length)?.toFixed(0)} ms
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Requests</p>
            <p className="text-lg font-semibold text-foreground">
              {chartData?.reduce((sum, d) => sum + (d?.requests || 0), 0)?.toLocaleString()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default DailyMonthlyMetricsChart;