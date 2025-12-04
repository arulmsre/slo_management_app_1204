import React, { useState, useEffect } from 'react';
import { AlertTriangle, TrendingUp, Clock, Activity, Bell, Database } from 'lucide-react';
import Header from '../../components/ui/Header';
import MonitoringMetrics from './components/MonitoringMetrics';
import RealTimeAlerts from './components/RealTimeAlerts';
import PerformanceTrends from './components/PerformanceTrends';
import ServiceStatus from './components/ServiceStatus';
import AlertConfiguration from './components/AlertConfiguration';
import Icon from '../../components/AppIcon';


const SLOMonitoring = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [refreshInterval, setRefreshInterval] = useState(30); // seconds
  const [isRealTimeEnabled, setIsRealTimeEnabled] = useState(true);

  // Simulate real-time data updates
  useEffect(() => {
    if (!isRealTimeEnabled) return;

    const interval = setInterval(() => {
      // This would typically connect to Supabase real-time subscriptions
      console.log('Refreshing monitoring data...');
    }, refreshInterval * 1000);

    return () => clearInterval(interval);
  }, [refreshInterval, isRealTimeEnabled]);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'alerts', label: 'Alerts', icon: Bell },
    { id: 'trends', label: 'Trends', icon: TrendingUp },
    { id: 'services', label: 'Services', icon: Database },
    { id: 'config', label: 'Configuration', icon: AlertTriangle }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">SLO Monitoring</h1>
              <p className="mt-2 text-gray-600">Real-time monitoring and alerting for your Service Level Objectives</p>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Real-time Toggle */}
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-gray-500" />
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={isRealTimeEnabled}
                    onChange={(e) => setIsRealTimeEnabled(e?.target?.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Real-time</span>
                </label>
              </div>

              {/* Refresh Interval */}
              <select
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(Number(e?.target?.value))}
                className="rounded-md border-gray-300 text-sm focus:border-blue-500 focus:ring-blue-500"
              >
                <option value={10}>10s</option>
                <option value={30}>30s</option>
                <option value={60}>1m</option>
                <option value={300}>5m</option>
              </select>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-gray-200 mb-8">
          <nav className="-mb-px flex space-x-8">
            {tabs?.map((tab) => {
              const Icon = tab?.icon;
              return (
                <button
                  key={tab?.id}
                  onClick={() => setActiveTab(tab?.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                    activeTab === tab?.id
                      ? 'border-blue-500 text-blue-600' :'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab?.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="space-y-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <MonitoringMetrics />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <RealTimeAlerts />
                <ServiceStatus />
              </div>
            </div>
          )}

          {activeTab === 'alerts' && <RealTimeAlerts expanded />}
          {activeTab === 'trends' && <PerformanceTrends />}
          {activeTab === 'services' && <ServiceStatus expanded />}
          {activeTab === 'config' && <AlertConfiguration />}
        </div>
      </div>
    </div>
  );
};

export default SLOMonitoring;