import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import Icon from '../../../components/AppIcon';


const PerformanceChart = ({ chartData, title, type = 'line' }) => {
  const [chartType, setChartType] = useState(type);
  const [selectedMetrics, setSelectedMetrics] = useState(['compliance', 'errorBudget']);

  const chartTypes = [
    { value: 'line', label: 'Line Chart', icon: 'TrendingUp' },
    { value: 'bar', label: 'Bar Chart', icon: 'BarChart3' },
    { value: 'area', label: 'Area Chart', icon: 'Activity' }
  ];

  const metricOptions = [
    { key: 'compliance', label: 'Compliance %', color: '#059669' },
    { key: 'errorBudget', label: 'Error Budget %', color: '#D97706' },
    { key: 'availability', label: 'Availability %', color: '#1E40AF' },
    { key: 'latency', label: 'Latency P99', color: '#DC2626' }
  ];

  const toggleMetric = (metricKey) => {
    setSelectedMetrics(prev => 
      prev?.includes(metricKey) 
        ? prev?.filter(m => m !== metricKey)
        : [...prev, metricKey]
    );
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload?.length) {
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-elevation-2">
          <p className="text-sm font-medium text-foreground mb-2">{label}</p>
          {payload?.map((entry, index) => (
            <div key={index} className="flex items-center space-x-2 text-sm">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: entry?.color }}
              />
              <span className="text-muted-foreground">{entry?.name}:</span>
              <span className="font-medium text-foreground">
                {entry?.value}
                {entry?.name?.includes('%') ? '%' : 'ms'}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const renderChart = () => {
    const commonProps = {
      data: chartData,
      margin: { top: 5, right: 30, left: 20, bottom: 5 }
    };

    if (chartType === 'bar') {
      return (
        <BarChart {...commonProps}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis 
            dataKey="timestamp" 
            stroke="var(--color-muted-foreground)"
            fontSize={12}
          />
          <YAxis 
            stroke="var(--color-muted-foreground)"
            fontSize={12}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          {selectedMetrics?.map(metric => {
            const metricConfig = metricOptions?.find(m => m?.key === metric);
            return (
              <Bar
                key={metric}
                dataKey={metric}
                fill={metricConfig?.color}
                name={metricConfig?.label}
              />
            );
          })}
        </BarChart>
      );
    }

    return (
      <LineChart {...commonProps}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
        <XAxis 
          dataKey="timestamp" 
          stroke="var(--color-muted-foreground)"
          fontSize={12}
        />
        <YAxis 
          stroke="var(--color-muted-foreground)"
          fontSize={12}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend />
        {selectedMetrics?.map(metric => {
          const metricConfig = metricOptions?.find(m => m?.key === metric);
          return (
            <Line
              key={metric}
              type="monotone"
              dataKey={metric}
              stroke={metricConfig?.color}
              strokeWidth={2}
              dot={{ fill: metricConfig?.color, strokeWidth: 2, r: 4 }}
              name={metricConfig?.label}
            />
          );
        })}
      </LineChart>
    );
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground mb-4 lg:mb-0">
          {title}
        </h3>
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          {/* Chart Type Selector */}
          <div className="flex items-center space-x-1 bg-muted rounded-lg p-1">
            {chartTypes?.map((type) => (
              <button
                key={type?.value}
                onClick={() => setChartType(type?.value)}
                className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-micro ${
                  chartType === type?.value
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon name={type?.icon} size={16} />
                <span className="hidden sm:inline">{type?.label}</span>
              </button>
            ))}
          </div>

          {/* Metric Toggles */}
          <div className="flex flex-wrap gap-2">
            {metricOptions?.map((metric) => (
              <button
                key={metric?.key}
                onClick={() => toggleMetric(metric?.key)}
                className={`flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium transition-micro border ${
                  selectedMetrics?.includes(metric?.key)
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:border-primary'
                }`}
              >
                <div 
                  className="w-2 h-2 rounded-full" 
                  style={{ backgroundColor: metric?.color }}
                />
                <span>{metric?.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          {renderChart()}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default PerformanceChart;