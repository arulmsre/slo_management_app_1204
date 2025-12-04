import React, { useState, useEffect } from 'react';
import { AlertTriangle, Bell, Clock, CheckCircle, XCircle, Info } from 'lucide-react';
import Icon from '../../../components/AppIcon';


const RealTimeAlerts = ({ expanded = false }) => {
  const [alerts, setAlerts] = useState([
    {
      id: 1,
      severity: 'critical',
      title: 'Payment Service SLO Violation',
      message: 'Mem_Pymt_Trans_Latency exceeded threshold (>500ms) for 5 minutes',
      service: 'payment-order-service',
      timestamp: new Date(Date.now() - 5 * 60 * 1000),
      status: 'active',
      errorBudget: '23%',
      slo: 'Mem_Pymt_Trans_Latency'
    },
    {
      id: 2,
      severity: 'warning',
      title: 'Error Budget Consumption Alert',
      message: 'Member accounts service approaching error budget limit (85%)',
      service: 'member-accounts-service',
      timestamp: new Date(Date.now() - 15 * 60 * 1000),
      status: 'active',
      errorBudget: '85%',
      slo: 'Member_Account_Availability'
    },
    {
      id: 3,
      severity: 'info',
      title: 'SLO Compliance Restored',
      message: 'Product summary service returned to normal operation',
      service: 'arrangement-manager',
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      status: 'resolved',
      errorBudget: '12%',
      slo: 'Product_Summary_Latency'
    },
    {
      id: 4,
      severity: 'warning',
      title: 'High Latency Detected',
      message: 'Payment dates service showing increased response times',
      service: 'payment-dates-service',
      timestamp: new Date(Date.now() - 45 * 60 * 1000),
      status: 'investigating',
      errorBudget: '67%',
      slo: 'Payment_Dates_Latency'
    }
  ]);

  const [filterSeverity, setFilterSeverity] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Simulate real-time alert updates
  useEffect(() => {
    const interval = setInterval(() => {
      // Simulate new alerts or status updates
      if (Math.random() > 0.8) {
        const newAlert = {
          id: Date.now(),
          severity: ['info', 'warning', 'critical']?.[Math.floor(Math.random() * 3)],
          title: 'New Alert Generated',
          message: 'Real-time monitoring detected an issue',
          service: 'monitoring-service',
          timestamp: new Date(),
          status: 'active',
          errorBudget: `${Math.floor(Math.random() * 100)}%`,
          slo: 'Monitoring_SLO'
        };
        
        setAlerts(prev => [newAlert, ...prev?.slice(0, 9)]);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const getSeverityConfig = (severity) => {
    const configs = {
      critical: {
        icon: XCircle,
        bgColor: 'bg-red-50',
        borderColor: 'border-red-200',
        textColor: 'text-red-800',
        iconColor: 'text-red-500',
        badgeColor: 'bg-red-100 text-red-800'
      },
      warning: {
        icon: AlertTriangle,
        bgColor: 'bg-yellow-50',
        borderColor: 'border-yellow-200',
        textColor: 'text-yellow-800',
        iconColor: 'text-yellow-500',
        badgeColor: 'bg-yellow-100 text-yellow-800'
      },
      info: {
        icon: Info,
        bgColor: 'bg-blue-50',
        borderColor: 'border-blue-200',
        textColor: 'text-blue-800',
        iconColor: 'text-blue-500',
        badgeColor: 'bg-blue-100 text-blue-800'
      }
    };
    return configs?.[severity] || configs?.info;
  };

  const getStatusConfig = (status) => {
    const configs = {
      active: { color: 'bg-red-500', label: 'Active' },
      investigating: { color: 'bg-yellow-500', label: 'Investigating' },
      resolved: { color: 'bg-green-500', label: 'Resolved' }
    };
    return configs?.[status] || configs?.active;
  };

  const filteredAlerts = alerts?.filter(alert => {
    const severityMatch = filterSeverity === 'all' || alert?.severity === filterSeverity;
    const statusMatch = filterStatus === 'all' || alert?.status === filterStatus;
    return severityMatch && statusMatch;
  });

  const displayAlerts = expanded ? filteredAlerts : filteredAlerts?.slice(0, 5);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="h-5 w-5 text-gray-500" />
            <h3 className="text-lg font-semibold text-gray-900">
              Real-time Alerts
            </h3>
            <span className="bg-red-100 text-red-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
              {alerts?.filter(a => a?.status === 'active')?.length} Active
            </span>
          </div>
          
          {expanded && (
            <div className="flex space-x-2">
              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e?.target?.value)}
                className="text-sm border-gray-300 rounded-md focus:border-blue-500 focus:ring-blue-500"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical</option>
                <option value="warning">Warning</option>
                <option value="info">Info</option>
              </select>
              
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e?.target?.value)}
                className="text-sm border-gray-300 rounded-md focus:border-blue-500 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="investigating">Investigating</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
          )}
        </div>
      </div>
      <div className="p-6">
        {displayAlerts?.length === 0 ? (
          <div className="text-center py-8">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3" />
            <p className="text-gray-500">No alerts match your current filters</p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayAlerts?.map((alert) => {
              const severityConfig = getSeverityConfig(alert?.severity);
              const statusConfig = getStatusConfig(alert?.status);
              const Icon = severityConfig?.icon;

              return (
                <div
                  key={alert?.id}
                  className={`p-4 rounded-lg border ${severityConfig?.bgColor} ${severityConfig?.borderColor}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <Icon className={`h-5 w-5 mt-0.5 ${severityConfig?.iconColor}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className={`font-medium ${severityConfig?.textColor}`}>
                            {alert?.title}
                          </h4>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${severityConfig?.badgeColor}`}>
                            {alert?.severity?.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{alert?.message}</p>
                        <div className="flex items-center space-x-4 text-xs text-gray-500">
                          <span>Service: {alert?.service}</span>
                          <span>SLO: {alert?.slo}</span>
                          <span>Error Budget: {alert?.errorBudget}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-3">
                      <div className="flex items-center space-x-1">
                        <div className={`w-2 h-2 rounded-full ${statusConfig?.color}`}></div>
                        <span className="text-xs text-gray-600">{statusConfig?.label}</span>
                      </div>
                      <div className="flex items-center space-x-1 text-xs text-gray-500">
                        <Clock className="h-3 w-3" />
                        <span>{alert?.timestamp?.toLocaleTimeString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        
        {!expanded && filteredAlerts?.length > 5 && (
          <div className="text-center mt-4">
            <button className="text-blue-600 hover:text-blue-700 text-sm font-medium">
              View all {filteredAlerts?.length} alerts
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RealTimeAlerts;