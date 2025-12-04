import React from 'react';
import { Link } from 'react-router-dom';

import Icon from '../../../components/AppIcon';

const QuickActions = ({ onBulkOperation, onGenerateReport }) => {
  const actions = [
    {
      label: 'Create New SLO',
      description: 'Define a new service level objective',
      icon: 'Plus',
      variant: 'default',
      path: '/create-slo'
    },
    {
      label: 'Bulk Operations',
      description: 'Manage multiple SLOs at once',
      icon: 'Settings',
      variant: 'outline',
      action: onBulkOperation
    },
    {
      label: 'Compliance Report',
      description: 'Generate SLO compliance report',
      icon: 'FileText',
      variant: 'outline',
      action: onGenerateReport
    },
    {
      label: 'View Analytics',
      description: 'Detailed performance analytics',
      icon: 'BarChart3',
      variant: 'ghost',
      path: '/slo-performance-analytics'
    }
  ];

  return (
    <div className="bg-card rounded-lg shadow-elevation-1 p-6">
      <h3 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {actions?.map((action, index) => (
          <div key={index} className="group">
            {action?.path ? (
              <Link to={action?.path} className="block">
                <div className="flex items-start space-x-4 p-4 rounded-lg border border-border hover:border-primary/50 hover:bg-primary/5 transition-smooth">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center group-hover:bg-primary/20 transition-smooth">
                      <Icon name={action?.icon} size={20} className="text-primary" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-smooth">
                      {action?.label}
                    </h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      {action?.description}
                    </p>
                  </div>
                  <Icon name="ArrowRight" size={16} className="text-muted-foreground group-hover:text-primary transition-smooth" />
                </div>
              </Link>
            ) : (
              <button
                onClick={action?.action}
                className="w-full text-left flex items-start space-x-4 p-4 rounded-lg border border-border hover:border-primary/50 hover:bg-primary/5 transition-smooth"
              >
                <div className="flex-shrink-0">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center group-hover:bg-primary/20 transition-smooth">
                    <Icon name={action?.icon} size={20} className="text-primary" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-smooth">
                    {action?.label}
                  </h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    {action?.description}
                  </p>
                </div>
                <Icon name="ArrowRight" size={16} className="text-muted-foreground group-hover:text-primary transition-smooth" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default QuickActions;