import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import Icon from '../../../components/AppIcon';

const ServiceHealthDistribution = ({ data, title = 'Application Health Distribution', entityLabel = 'Applications' }) => {
  const COLORS = {
    healthy: 'var(--color-success)',
    warning: 'var(--color-warning)',
    critical: 'var(--color-error)',
    unknown: 'var(--color-muted-foreground)'
  };

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload?.length) {
      const data = payload?.[0]?.payload;
      return (
        <div className="bg-popover border border-border rounded-lg shadow-elevation-2 p-3">
          <div className="flex items-center space-x-2 mb-2">
            <div 
              className="w-3 h-3 rounded-full" 
              style={{ backgroundColor: COLORS?.[data?.status] }}
            />
            <span className="font-medium text-foreground capitalize">{data?.status}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {entityLabel}: <span className="font-medium text-foreground">{data?.count}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Percentage: <span className="font-medium text-foreground">{parseFloat(data?.percentage || 0)?.toFixed(2)}%</span>
          </p>
        </div>
      );
    }
    return null;
  };

  const CustomLegend = ({ payload }) => {
    return (
      <div className="flex flex-wrap justify-center gap-4 mt-4">
        {payload?.map((entry, index) => (
          <div key={index} className="flex items-center space-x-2">
            <div 
              className="w-3 h-3 rounded-full" 
              style={{ backgroundColor: entry?.color }}
            />
            <span className="text-sm text-muted-foreground capitalize">
              {entry?.payload?.status} ({entry?.payload?.count})
            </span>
          </div>
        ))}
      </div>
    );
  };

  const totalEntities = data?.reduce((sum, item) => sum + item?.count, 0);

  return (
    <div className="bg-card rounded-lg shadow-elevation-1 p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
          <Icon name="Activity" size={16} />
          <span>{totalEntities} Total {entityLabel}</span>
        </div>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={2}
              dataKey="count"
            >
              {data?.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS?.[entry?.status]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend content={<CustomLegend />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-border">
        {data?.map((item, index) => (
          <div key={index} className="text-center">
            <div className="flex items-center justify-center mb-2">
              <div 
                className="w-4 h-4 rounded-full mr-2" 
                style={{ backgroundColor: COLORS?.[item?.status] }}
              />
              <span className="text-sm font-medium text-foreground capitalize">
                {item?.status}
              </span>
            </div>
            <div className="text-2xl font-bold text-foreground">{item?.count}</div>
            <div className="text-sm text-muted-foreground">{parseFloat(item?.percentage || 0)?.toFixed(2)}%</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ServiceHealthDistribution;