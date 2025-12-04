import React from 'react';
import { AlertTriangle } from 'lucide-react';

export const ErrorMessage = ({ message, className = '' }) => {
  return (
    <div className={`flex items-center p-4 bg-red-50 border border-red-200 rounded-lg ${className}`}>
      <AlertTriangle className="h-5 w-5 text-red-500 mr-3 flex-shrink-0" />
      <div>
        <p className="text-sm text-red-800 font-medium">Error</p>
        <p className="text-sm text-red-700">{message}</p>
      </div>
    </div>
  );
};