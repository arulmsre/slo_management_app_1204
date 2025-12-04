import React from 'react';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const ErrorBudgetDistribution = ({ slis, totalErrorBudget }) => {
  const chartData = slis?.map(sli => ({
    name: sli?.name,
    allocated: sli?.errorBudgetAllocated,
    consumed: sli?.errorBudgetConsumed,
    remaining: sli?.errorBudgetAllocated - sli?.errorBudgetConsumed
  }));

  const pieData = slis?.map(sli => ({
    name: sli?.name,
    value: sli?.errorBudgetAllocated,
    consumed: sli?.errorBudgetConsumed
  }));

  const COLORS = ['#1E40AF', '#0EA5E9', '#059669', '#D97706', '#DC2626', '#7C3AED'];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload?.length) {
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-elevation-2">
          <p className="font-medium text-foreground">{label}</p>
          {payload?.map((entry, index) => (
            <p key={index} className="text-sm" style={{ color: entry?.color }}>
              {entry?.dataKey}: {entry?.value}%
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const calculateTotalConsumed = () => {
    return slis?.reduce((total, sli) => total + sli?.errorBudgetConsumed, 0);
  };

  const calculateHealthScore = () => {
    const totalConsumed = calculateTotalConsumed();
    const healthScore = Math.max(0, 100 - (totalConsumed / totalErrorBudget) * 100);
    // Round to 2 decimal places
    return parseFloat(healthScore)?.toFixed(2);
  };

  return (
    <div className="bg-card border border-border rounded-lg shadow-elevation-1">
      <div className="p-6 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Error Budget Distribution</h2>
            <p className="text-sm text-muted-foreground">Budget allocation and consumption across SLIs</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-foreground">{calculateHealthScore()}%</div>
            <div className="text-sm text-muted-foreground">Health Score</div>
          </div>
        </div>
      </div>
      <div className="p-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <div className="text-xl font-bold text-foreground">{totalErrorBudget}%</div>
            <div className="text-sm text-muted-foreground">Total Budget</div>
          </div>
          <div className="bg-error/10 rounded-lg p-4 text-center">
            <div className="text-xl font-bold text-error">{parseFloat(calculateTotalConsumed())?.toFixed(2)}%</div>
            <div className="text-sm text-muted-foreground">Consumed</div>
          </div>
          <div className="bg-success/10 rounded-lg p-4 text-center">
            <div className="text-xl font-bold text-success">{parseFloat(totalErrorBudget - calculateTotalConsumed())?.toFixed(2)}%</div>
            <div className="text-sm text-muted-foreground">Remaining</div>
          </div>
          <div className="bg-primary/10 rounded-lg p-4 text-center">
            <div className="text-xl font-bold text-primary">{slis?.length}</div>
            <div className="text-sm text-muted-foreground">Active SLIs</div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Bar Chart */}
          <div>
            <h3 className="text-md font-medium text-foreground mb-4">Budget vs Consumption</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis 
                    dataKey="name" 
                    stroke="var(--color-muted-foreground)"
                    fontSize={12}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="allocated" fill="var(--color-primary)" name="Allocated" />
                  <Bar dataKey="consumed" fill="var(--color-error)" name="Consumed" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pie Chart */}
          <div>
            <h3 className="text-md font-medium text-foreground mb-4">Budget Allocation</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}%`}
                    labelLine={false}
                  >
                    {pieData?.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS?.[index % COLORS?.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Detailed Breakdown */}
        <div className="mt-6">
          <h3 className="text-md font-medium text-foreground mb-4">Detailed Breakdown</h3>
          <div className="space-y-3">
            {slis?.map((sli, index) => (
              <div key={sli?.id} className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: COLORS?.[index % COLORS?.length] }}
                  ></div>
                  <div>
                    <div className="font-medium text-foreground">{sli?.name}</div>
                    <div className="text-sm text-muted-foreground">{sli?.service}</div>
                  </div>
                </div>
                
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <div className="text-sm font-medium text-foreground">{parseFloat(sli?.errorBudgetAllocated || 0)?.toFixed(2)}%</div>
                    <div className="text-xs text-muted-foreground">Allocated</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-error">{parseFloat(sli?.errorBudgetConsumed || 0)?.toFixed(2)}%</div>
                    <div className="text-xs text-muted-foreground">Consumed</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-success">
                      {parseFloat((sli?.errorBudgetAllocated || 0) - (sli?.errorBudgetConsumed || 0))?.toFixed(2)}%
                    </div>
                    <div className="text-xs text-muted-foreground">Remaining</div>
                  </div>
                  <div className="w-24 bg-border rounded-full h-2">
                    <div 
                      className="bg-error h-2 rounded-full transition-all duration-300"
                      style={{ 
                        width: `${Math.min(100, (sli?.errorBudgetConsumed / sli?.errorBudgetAllocated) * 100)}%` 
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ErrorBudgetDistribution;