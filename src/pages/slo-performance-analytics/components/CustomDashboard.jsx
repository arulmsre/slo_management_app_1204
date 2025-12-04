import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const CustomDashboard = ({ widgets, onWidgetAdd, onWidgetRemove, onWidgetReorder }) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [showWidgetLibrary, setShowWidgetLibrary] = useState(false);

  const availableWidgets = [
    {
      id: 'slo-summary',
      title: 'SLO Summary',
      description: 'Overview of all SLO compliance rates',
      icon: 'Target',
      category: 'Overview'
    },
    {
      id: 'error-budget-trend',
      title: 'Error Budget Trend',
      description: 'Historical error budget consumption',
      icon: 'TrendingDown',
      category: 'Trends'
    },
    {
      id: 'service-health',
      title: 'Service Health',
      description: 'Real-time service status indicators',
      icon: 'Activity',
      category: 'Monitoring'
    },
    {
      id: 'violation-alerts',
      title: 'Violation Alerts',
      description: 'Recent SLO violations and alerts',
      icon: 'AlertTriangle',
      category: 'Alerts'
    },
    {
      id: 'team-performance',
      title: 'Team Performance',
      description: 'SLO performance by team',
      icon: 'Users',
      category: 'Teams'
    },
    {
      id: 'predictive-analysis',
      title: 'Predictive Analysis',
      description: 'ML-powered SLO forecasting',
      icon: 'Brain',
      category: 'Analytics'
    }
  ];

  const categories = [...new Set(availableWidgets.map(w => w.category))];

  const renderWidget = (widget) => {
    const widgetConfig = availableWidgets?.find(w => w?.id === widget?.id);
    if (!widgetConfig) return null;

    return (
      <div
        key={widget?.id}
        className={`bg-card border border-border rounded-lg p-6 relative transition-all ${
          isEditMode ? 'hover:border-primary cursor-move' : ''
        }`}
      >
        {isEditMode && (
          <div className="absolute top-2 right-2 flex items-center space-x-1">
            <button
              onClick={() => onWidgetRemove(widget?.id)}
              className="p-1 text-muted-foreground hover:text-error rounded"
            >
              <Icon name="Trash2" size={16} />
            </button>
            <button className="p-1 text-muted-foreground hover:text-foreground rounded cursor-move">
              <Icon name="GripVertical" size={16} />
            </button>
          </div>
        )}
        <div className="flex items-center space-x-3 mb-4">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Icon name={widgetConfig?.icon} size={20} className="text-primary" />
          </div>
          <div>
            <h4 className="font-medium text-foreground">{widgetConfig?.title}</h4>
            <p className="text-sm text-muted-foreground">{widgetConfig?.description}</p>
          </div>
        </div>
        {/* Widget Content Placeholder */}
        <div className="h-32 bg-muted/50 rounded-lg flex items-center justify-center">
          <div className="text-center">
            <Icon name={widgetConfig?.icon} size={32} className="text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Widget Content</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-2">
            Custom Dashboard
          </h3>
          <p className="text-sm text-muted-foreground">
            Personalized monitoring views with widget-based layout
          </p>
        </div>
        
        <div className="flex items-center space-x-2 mt-4 lg:mt-0">
          <Button
            variant="outline"
            size="sm"
            iconName="Plus"
            iconPosition="left"
            onClick={() => setShowWidgetLibrary(true)}
          >
            Add Widget
          </Button>
          <Button
            variant={isEditMode ? "default" : "outline"}
            size="sm"
            iconName={isEditMode ? "Check" : "Edit3"}
            iconPosition="left"
            onClick={() => setIsEditMode(!isEditMode)}
          >
            {isEditMode ? 'Done' : 'Edit'}
          </Button>
        </div>
      </div>
      {widgets?.length === 0 ? (
        <div className="text-center py-12">
          <Icon name="Layout" size={48} className="text-muted-foreground mx-auto mb-4" />
          <h4 className="text-lg font-medium text-foreground mb-2">
            No Widgets Added
          </h4>
          <p className="text-muted-foreground mb-4">
            Start building your custom dashboard by adding widgets
          </p>
          <Button
            variant="default"
            iconName="Plus"
            iconPosition="left"
            onClick={() => setShowWidgetLibrary(true)}
          >
            Add Your First Widget
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {widgets?.map(renderWidget)}
        </div>
      )}
      {/* Widget Library Modal */}
      {showWidgetLibrary && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-popover border border-border rounded-lg p-6 max-w-4xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h4 className="text-xl font-semibold text-foreground">
                Widget Library
              </h4>
              <button
                onClick={() => setShowWidgetLibrary(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <Icon name="X" size={24} />
              </button>
            </div>
            
            {categories?.map((category) => (
              <div key={category} className="mb-8">
                <h5 className="text-lg font-medium text-foreground mb-4">
                  {category}
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {availableWidgets?.filter(widget => widget?.category === category)?.map((widget) => {
                      const isAdded = widgets?.some(w => w?.id === widget?.id);
                      return (
                        <div
                          key={widget?.id}
                          className={`border rounded-lg p-4 transition-all ${
                            isAdded 
                              ? 'border-success bg-success/5' :'border-border hover:border-primary cursor-pointer'
                          }`}
                          onClick={() => !isAdded && onWidgetAdd(widget)}
                        >
                          <div className="flex items-start space-x-3">
                            <div className="p-2 bg-primary/10 rounded-lg">
                              <Icon name={widget?.icon} size={20} className="text-primary" />
                            </div>
                            <div className="flex-1">
                              <h6 className="font-medium text-foreground mb-1">
                                {widget?.title}
                              </h6>
                              <p className="text-sm text-muted-foreground mb-3">
                                {widget?.description}
                              </p>
                              {isAdded ? (
                                <div className="flex items-center space-x-1 text-success text-sm">
                                  <Icon name="Check" size={16} />
                                  <span>Added</span>
                                </div>
                              ) : (
                                <div className="flex items-center space-x-1 text-primary text-sm">
                                  <Icon name="Plus" size={16} />
                                  <span>Add Widget</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomDashboard;