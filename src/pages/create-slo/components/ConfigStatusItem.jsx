import React from 'react';
import Icon from '../../../components/AppIcon';

const ConfigStatusItem = ({ 
  label, 
  status = 'pending', 
  description, 
  actionButton,
  className = '' 
}) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'completed':
        return {
          icon: 'CheckCircle',
          iconColor: 'text-green-600',
          bgColor: 'bg-green-50',
          borderColor: 'border-green-200',
          textColor: 'text-green-800'
        };
      case 'warning':
        return {
          icon: 'AlertTriangle',
          iconColor: 'text-yellow-600',
          bgColor: 'bg-yellow-50',
          borderColor: 'border-yellow-200',
          textColor: 'text-yellow-800'
        };
      case 'error':
        return {
          icon: 'XCircle',
          iconColor: 'text-red-600',
          bgColor: 'bg-red-50',
          borderColor: 'border-red-200',
          textColor: 'text-red-800'
        };
      case 'pending':
      default:
        return {
          icon: 'Clock',
          iconColor: 'text-gray-500',
          bgColor: 'bg-gray-50',
          borderColor: 'border-gray-200',
          textColor: 'text-gray-700'
        };
    }
  };

  const statusConfig = getStatusConfig();

  return (
    <div className={`flex items-center justify-between p-4 rounded-lg border ${statusConfig?.bgColor} ${statusConfig?.borderColor} ${className}`}>
      <div className="flex items-center space-x-3">
        <div className={`flex-shrink-0`}>
          <Icon 
            name={statusConfig?.icon} 
            size={20} 
            className={statusConfig?.iconColor} 
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-medium ${statusConfig?.textColor}`}>
            {label}
          </div>
          {description && (
            <div className="text-xs text-muted-foreground mt-1">
              {description}
            </div>
          )}
        </div>
      </div>
      {actionButton && (
        <div className="flex-shrink-0 ml-4">
          {actionButton}
        </div>
      )}
    </div>
  );
};

export default ConfigStatusItem;