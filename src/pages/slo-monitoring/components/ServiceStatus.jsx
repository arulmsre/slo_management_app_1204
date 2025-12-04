import React, { useState, useEffect } from 'react';
import { Server, CheckCircle, AlertTriangle, XCircle, Activity, Clock } from 'lucide-react';
import Icon from '../../../components/AppIcon';


const ServiceStatus = ({ expanded = false }) => {
  const [services, setServices] = useState([
    {
      id: 1,
      name: 'payment-order-service',
      status: 'degraded',
      sloCompliance: 97.2,
      errorBudgetUsed: 23.5,
      lastIncident: '5m ago',
      responseTime: 520,
      errorRate: 2.8,
      throughput: 1250,
      endpoints: [
        { path: '/getPaymentOrders', status: 'healthy', latency: 180 },
        { path: '/createPayment', status: 'degraded', latency: 850 },
        { path: '/updatePayment', status: 'healthy', latency: 220 }
      ]
    },
    {
      id: 2,
      name: 'payment-dates-service',
      status: 'healthy',
      sloCompliance: 99.8,
      errorBudgetUsed: 5.2,
      lastIncident: '2h ago',
      responseTime: 145,
      errorRate: 0.2,
      throughput: 890,
      endpoints: [
        { path: '/client-api/v2/restricted-dates', status: 'healthy', latency: 145 },
        { path: '/client-api/v2/business-dates', status: 'healthy', latency: 132 }
      ]
    },
    {
      id: 3,
      name: 'arrangement-manager',
      status: 'healthy',
      sloCompliance: 99.5,
      errorBudgetUsed: 12.8,
      lastIncident: '1d ago',
      responseTime: 280,
      errorRate: 0.5,
      throughput: 2100,
      endpoints: [
        { path: '/client-api/v2/productsummary', status: 'healthy', latency: 280 },
        { path: '/client-api/v2/arrangements', status: 'healthy', latency: 310 }
      ]
    },
    {
      id: 4,
      name: 'payment-order-m2m',
      status: 'critical',
      sloCompliance: 94.1,
      errorBudgetUsed: 78.3,
      lastIncident: '2m ago',
      responseTime: 890,
      errorRate: 5.9,
      throughput: 450,
      endpoints: [
        { path: '/client-api/v1/member-accounts', status: 'critical', latency: 890 },
        { path: '/client-api/v1/account-balance', status: 'degraded', latency: 650 }
      ]
    }
  ]);

  // Simulate real-time service status updates
  useEffect(() => {
    const interval = setInterval(() => {
      setServices(prev => prev?.map(service => ({
        ...service,
        responseTime: Math.max(50, service?.responseTime + (Math.random() - 0.5) * 50),
        errorRate: Math.max(0, service?.errorRate + (Math.random() - 0.5) * 1),
        throughput: Math.max(100, service?.throughput + (Math.random() - 0.5) * 100)
      })));
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const getStatusConfig = (status) => {
    const configs = {
      healthy: {
        icon: CheckCircle,
        color: 'text-green-500',
        bgColor: 'bg-green-50',
        borderColor: 'border-green-200',
        label: 'Healthy'
      },
      degraded: {
        icon: AlertTriangle,
        color: 'text-yellow-500',
        bgColor: 'bg-yellow-50',
        borderColor: 'border-yellow-200',
        label: 'Degraded'
      },
      critical: {
        icon: XCircle,
        color: 'text-red-500',
        bgColor: 'bg-red-50',
        borderColor: 'border-red-200',
        label: 'Critical'
      }
    };
    return configs?.[status] || configs?.healthy;
  };

  const getComplianceColor = (compliance) => {
    if (compliance >= 99.5) return 'text-green-600';
    if (compliance >= 98) return 'text-yellow-600';
    return 'text-red-600';
  };

  const displayServices = expanded ? services : services?.slice(0, 4);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Server className="h-5 w-5 text-gray-500" />
            <h3 className="text-lg font-semibold text-gray-900">Service Status</h3>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2 text-sm">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span className="text-gray-600">{services?.filter(s => s?.status === 'healthy')?.length} Healthy</span>
            </div>
            <div className="flex items-center space-x-2 text-sm">
              <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
              <span className="text-gray-600">{services?.filter(s => s?.status === 'degraded')?.length} Degraded</span>
            </div>
            <div className="flex items-center space-x-2 text-sm">
              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
              <span className="text-gray-600">{services?.filter(s => s?.status === 'critical')?.length} Critical</span>
            </div>
          </div>
        </div>
      </div>
      <div className="p-6">
        <div className="space-y-4">
          {displayServices?.map((service) => {
            const statusConfig = getStatusConfig(service?.status);
            const Icon = statusConfig?.icon;

            return (
              <div
                key={service?.id}
                className={`p-4 rounded-lg border ${statusConfig?.bgColor} ${statusConfig?.borderColor}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <Icon className={`h-5 w-5 ${statusConfig?.color}`} />
                    <div>
                      <h4 className="font-medium text-gray-900">{service?.name}</h4>
                      <span className={`text-sm ${statusConfig?.color}`}>{statusConfig?.label}</span>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className={`text-lg font-bold ${getComplianceColor(service?.sloCompliance)}`}>
                      {service?.sloCompliance}%
                    </div>
                    <div className="text-xs text-gray-500">SLO Compliance</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                  <div>
                    <div className="text-sm text-gray-500">Response Time</div>
                    <div className="font-medium">{Math.round(service?.responseTime)}ms</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500">Error Rate</div>
                    <div className="font-medium">{service?.errorRate?.toFixed(1)}%</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500">Throughput</div>
                    <div className="font-medium">{Math.round(service?.throughput)}/min</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500">Error Budget</div>
                    <div className="font-medium">{service?.errorBudgetUsed}% used</div>
                  </div>
                </div>
                {expanded && (
                  <div className="mt-4">
                    <h5 className="text-sm font-medium text-gray-700 mb-2">Endpoints</h5>
                    <div className="grid grid-cols-1 gap-2">
                      {service?.endpoints?.map((endpoint, idx) => {
                        const endpointStatus = getStatusConfig(endpoint?.status);
                        const EndpointIcon = endpointStatus?.icon;
                        
                        return (
                          <div key={idx} className="flex items-center justify-between py-2 px-3 bg-white rounded border">
                            <div className="flex items-center space-x-2">
                              <EndpointIcon className={`h-4 w-4 ${endpointStatus?.color}`} />
                              <span className="text-sm font-mono">{endpoint?.path}</span>
                            </div>
                            <div className="text-sm text-gray-600">
                              {endpoint?.latency}ms
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center space-x-1">
                    <Clock className="h-3 w-3" />
                    <span>Last incident: {service?.lastIncident}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Activity className="h-3 w-3" />
                    <span>Live monitoring</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ServiceStatus;