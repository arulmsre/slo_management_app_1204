import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import Icon from '../../../components/AppIcon';

const DailyTrendChart = ({ 
  data, 
  loading, 
  targetPercentage, 
  warningThreshold,
  dateRange,
  onDateRangeChange 
}) => {
  const formatTooltip = (value, name) => {
    if (name === 'Actual Performance') {
      return [`${value?.toFixed(2)}%`, 'Actual'];
    }
    return [`${value?.toFixed(2)}%`, name];
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
        <div className="mb-4 md:mb-0">
          <h2 className="text-xl font-semibold text-foreground mb-2 flex items-center">
            <Icon name="TrendingUp" size={20} className="mr-2" />
            Daily Performance Trend
          </h2>
          <p className="text-sm text-muted-foreground">
            Target vs Actual performance over time
          </p>
        </div>
        
        {/* Date Range Selector */}
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium text-muted-foreground">Time Range:</label>
          <select
            value={dateRange}
            onChange={(e) => onDateRangeChange?.(e?.target?.value)}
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
      {loading ? (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading chart data...</p>
          </div>
        </div>
      ) : data?.length === 0 ? (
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
        <>
          <ResponsiveContainer width="100%" height={400}>
            <LineChart 
              data={data}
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
                formatter={formatTooltip}
              />
              <Legend 
                wrapperStyle={{ paddingTop: '20px' }}
              />
              
              {/* Reference Lines */}
              <ReferenceLine 
                y={parseFloat(targetPercentage || 0)} 
                stroke="#10b981" 
                strokeDasharray="5 5"
                label={{ value: 'Target', position: 'right', fill: '#10b981' }}
              />
              <ReferenceLine 
                y={parseFloat(warningThreshold || 0)} 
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
        </>
      )}
    </div>
  );
};

export default DailyTrendChart;