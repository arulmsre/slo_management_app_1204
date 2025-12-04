import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Download, Copy, Check, AlertTriangle, Info, CheckCircle } from 'lucide-react';
import Button from '../ui/Button';

const SLOImportTemplates = () => {
  const [expandedSections, setExpandedSections] = useState({
    csv: false,
    json: false,
    composite: false,
    guidelines: true
  });
  const [copiedTemplates, setCopiedTemplates] = useState({});
  const [activeTemplate, setActiveTemplate] = useState(null);

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev?.[section]
    }));
  };

  const copyToClipboard = async (content, templateType) => {
    try {
      await navigator.clipboard?.writeText(content);
      setCopiedTemplates(prev => ({ ...prev, [templateType]: true }));
      setTimeout(() => {
        setCopiedTemplates(prev => ({ ...prev, [templateType]: false }));
      }, 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const downloadTemplate = (content, filename) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body?.appendChild(link);
    link?.click();
    document.body?.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // CSV Template - Enhanced with SLI information guidance
  const csvTemplate = `name,description,application,slo_type,target_percentage,warning_percentage,metric_source,metric_query,evaluation_window,author,timezone,effective_date,qualifier,end_date,critical_slo,status,sli_name,sli_service,sli_url,sli_threshold
API_Response_Latency_SLO,"API response time under 500ms",petclinic,simple,95.00,97.50,prometheus,"histogram_quantile(0.95, sum(rate(http_server_requests_seconds_bucket{application=""petclinic""}[5m])))",30d,John Doe,UTC,2024-01-01,500ms,2024-12-31,true,active,Response Time Check,petclinic-service,GET /api/health,95.0
Payment_Service_Availability,"Payment service 99% availability target",payment-service,simple,99.00,99.50,prometheus,"sum(rate(http_requests_total{service=""payment"",status=~""2..""}[5m]))/sum(rate(http_requests_total{service=""payment""}[5m]))*100",7d,Jane Smith,UTC,2024-01-01,99%,2024-12-31,true,active,Payment Availability Check,payment-service,POST /api/payments,99.0
Database_Error_Rate_SLO,"Database error rate must stay below 1%",user-management,simple,99.00,99.20,prometheus,"(sum(rate(mysql_errors_total[5m]))/sum(rate(mysql_queries_total[5m])))*100",1h,Mike Johnson,UTC,2024-01-01,1%,2024-12-31,false,active,DB Error Check,database-service,GET /db/health,99.0
Throughput_Performance_SLO,"Minimum 1000 requests per minute throughput",api-gateway,simple,95.00,98.00,prometheus,"sum(rate(http_requests_total[1m]))",1m,Sarah Wilson,UTC,2024-01-01,1000rpm,2024-12-31,false,active,Throughput Check,gateway-service,GET /metrics,95.0`;

  // JSON Template for Simple SLOs - ENHANCED with explicit SLI details
  const jsonSimpleTemplate = `[
  {
    "name": "API_Response_Latency_SLO",
    "description": "API response time under 500ms for critical endpoints",
    "application": "petclinic",
    "slo_type": "simple",
    "target_percentage": 95.00,
    "warning_percentage": 97.50,
    "metric_source": "prometheus", 
    "metric_query": "histogram_quantile(0.95, sum(rate(http_server_requests_seconds_bucket{application=\\"petclinic\\"}[5m])))",
    "evaluation_window": "30d",
    "author": "John Doe",
    "timezone": "UTC",
    "effective_date": "2024-01-01",
    "qualifier": "500ms",
    "end_date": "2024-12-31",
    "critical_slo": true,
    "status": "active",
    "slis": [
      {
        "name": "Response Time Check",
        "service": "petclinic-service",
        "sli_url": "GET /api/health",
        "is_critical": true,
        "call_type": "parallel",
        "sequence": 1,
        "threshold": 95.0,
        "weight": 1,
        "status": "healthy"
      }
    ]
  },
  {
    "name": "Payment_Service_Availability",
    "description": "Payment service 99% availability target",
    "application": "payment-service",
    "slo_type": "simple",
    "target_percentage": 99.00,
    "warning_percentage": 99.50,
    "metric_source": "prometheus",
    "metric_query": "sum(rate(http_requests_total{service=\\"payment\\",status=~\\"2..\\"}[5m]))/sum(rate(http_requests_total{service=\\"payment\\"}[5m]))*100",
    "evaluation_window": "7d",
    "author": "Jane Smith",
    "timezone": "UTC",
    "effective_date": "2024-01-01",
    "qualifier": "99%",
    "end_date": "2024-12-31",
    "critical_slo": true,
    "status": "active",
    "slis": [
      {
        "name": "Payment Availability Check",
        "service": "payment-service",
        "sli_url": "POST /api/payments",
        "is_critical": true,
        "call_type": "parallel",
        "sequence": 1,
        "threshold": 99.0,
        "weight": 1,
        "status": "healthy"
      }
    ]
  }
]`;

  // JSON Template for Composite SLOs - Fixed constraint issues
  const jsonCompositeTemplate = `[
  {
    "name": "E_Commerce_Platform_Composite",
    "description": "End-to-end e-commerce platform performance composite SLO",
    "application": "e-commerce-platform",
    "slo_type": "composite",
    "target_percentage": 95.00,
    "warning_percentage": 97.00,
    "metric_source": "prometheus",
    "metric_query": "avg(sli_success_rate)",
    "evaluation_window": "30d",
    "qualifier": "Platform-wide SLA",
    "critical_slo": true,
    "author": "Platform Team",
    "effective_date": "2024-01-01",
    "end_date": "9999-12-31",
    "status": "active",
    "timezone": "UTC",
    "slis": [
      {
        "name": "User_Authentication_SLI",
        "sli_url": "POST /auth/login",
        "service": "authentication-service",
        "is_critical": true,
        "call_type": "sequential",
        "sequence": 1,
        "threshold": 95.0,
        "weight": 30
      },
      {
        "name": "Product_Catalog_SLI", 
        "sli_url": "GET /api/v1/products",
        "service": "catalog-service",
        "is_critical": true,
        "call_type": "parallel",
        "sequence": 2,
        "threshold": 97.0,
        "weight": 25
      },
      {
        "name": "Shopping_Cart_SLI",
        "sli_url": "POST /api/v1/cart/items",
        "service": "cart-service", 
        "is_critical": false,
        "call_type": "parallel",
        "sequence": 3,
        "threshold": 95.0,
        "weight": 20
      },
      {
        "name": "Payment_Processing_SLI",
        "sli_url": "POST /api/v1/payments/process",
        "service": "payment-gateway",
        "is_critical": true,
        "call_type": "sequential",
        "sequence": 4,
        "threshold": 99.0,
        "weight": 25
      }
    ]
  }
]`;

  // Banking Composite SLO Template
  const bankingCompositeTemplate = `[
  {
    "name": "Digital_Banking_Transaction_Flow",
    "description": "Complete digital banking transaction flow composite SLO",
    "application": "digital-banking-platform", 
    "slo_type": "composite",
    "target_percentage": 99.00,
    "warning_percentage": 99.50,
    "metric_source": "prometheus",
    "metric_query": "avg_over_time(sli_composite_success_rate[5m])",
    "evaluation_window": "24h",
    "qualifier": "Critical banking operations",
    "critical_slo": true,
    "author": "Banking Platform Team",
    "effective_date": "2024-01-01",
    "end_date": "2025-12-31",
    "status": "active",
    "timezone": "UTC",
    "slis": [
      {
        "name": "Account_Balance_Inquiry_SLI",
        "sli_url": "GET /api/v2/accounts/{id}/balance",
        "service": "account-service",
        "is_critical": true,
        "call_type": "parallel",
        "sequence": 1,
        "threshold": 99.5,
        "weight": 20
      },
      {
        "name": "Transaction_Authorization_SLI",
        "sli_url": "POST /api/v2/transactions/authorize",
        "service": "authorization-service",
        "is_critical": true,
        "call_type": "sequential",
        "sequence": 2,
        "threshold": 99.9,
        "weight": 35
      },
      {
        "name": "Payment_Settlement_SLI",
        "sli_url": "POST /api/v2/payments/settle",
        "service": "settlement-service",
        "is_critical": true,
        "call_type": "sequential",
        "sequence": 3,
        "threshold": 99.8,
        "weight": 30
      },
      {
        "name": "Notification_Delivery_SLI",
        "sli_url": "POST /api/v2/notifications/send",
        "service": "notification-service",
        "is_critical": false,
        "call_type": "parallel",
        "sequence": 4,
        "threshold": 98.0,
        "weight": 15
      }
    ]
  }
]`;

  const templates = [
    { id: 'csv', title: 'CSV Template', description: 'Simple CSV format for basic SLOs' },
    { id: 'json', title: 'JSON Simple Template', description: 'JSON format for simple SLOs' },
    { id: 'composite', title: 'JSON Composite Template', description: 'JSON format for composite SLOs' }
  ];

  const validationRules = [
    {
      icon: <AlertTriangle className="w-4 h-4 text-red-500" />,
      title: "CRITICAL: Simple SLO with SLI Requirement",
      description: "Each simple SLO MUST have exactly one SLI defined. If not provided, a default SLI will be auto-created.",
      type: "error"
    },
    {
      icon: <AlertTriangle className="w-4 h-4 text-red-500" />,
      title: "CRITICAL: Constraint Violation Fix",
      description: "Ensure metric_query is never empty and matches metric_source requirements",
      type: "error"
    },
    {
      icon: <Info className="w-4 h-4 text-blue-500" />,
      title: "Warning > Target Rule",
      description: "warning_percentage MUST be >= target_percentage (database constraint)",
      type: "warning"
    },
    {
      icon: <Info className="w-4 h-4 text-green-600" />,
      title: "Percentage Range",
      description: "Both target_percentage and warning_percentage must be 0.00-100.00",
      type: "success"
    },
    {
      icon: <Info className="w-4 h-4 text-yellow-600" />,
      title: "Required Fields",
      description: "name, application, author, metric_query, evaluation_window are mandatory",
      type: "info"
    }
  ];

  const metricSourceExamples = {
    prometheus: 'histogram_quantile(0.95, sum(rate(http_requests_duration_seconds_bucket[5m])))',
    datadog: 'avg:system.cpu.usage{env:prod}',
    newrelic: 'SELECT average(duration) FROM Transaction WHERE appName = "MyApp"',
    grafana: 'rate(http_requests_total[5m])',
    cloudwatch: 'AWS/ApplicationELB RequestCount',
    stackdriver: 'compute.googleapis.com/instance/cpu/usage_time'
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6 border border-blue-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">SLO Import Templates</h2>
        <p className="text-gray-600">
          Pre-validated templates to prevent constraint violations and ensure successful SLO imports.
          All templates include proper metric_query validation and percentage constraints.
        </p>
      </div>
      {/* Critical Validation Rules */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('guidelines')}
        >
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            Critical Import Guidelines
          </h3>
          {expandedSections?.guidelines ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </div>
        
        {expandedSections?.guidelines && (
          <div className="mt-4 space-y-3">
            {validationRules?.map((rule, index) => (
              <div key={index} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                {rule?.icon}
                <div>
                  <h4 className="font-medium text-gray-900">{rule?.title}</h4>
                  <p className="text-sm text-gray-600">{rule?.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* CSV Template */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('csv')}
        >
          <h3 className="text-lg font-semibold text-gray-900">CSV Template Format</h3>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e?.stopPropagation();
                downloadTemplate(csvTemplate, 'slo-import-template.csv');
              }}
            >
              <Download className="w-4 h-4 mr-2" />
              Download CSV
            </Button>
            {expandedSections?.csv ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
          </div>
        </div>
        
        {expandedSections?.csv && (
          <div className="mt-4">
            <div className="relative">
              <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto border">
                <code>{csvTemplate}</code>
              </pre>
              <Button
                variant="ghost"
                size="sm"
                className="absolute top-2 right-2"
                onClick={() => copyToClipboard(csvTemplate, 'csv')}
              >
                {copiedTemplates?.csv ? (
                  <Check className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
      {/* JSON Simple Template */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('json')}
        >
          <h3 className="text-lg font-semibold text-gray-900">JSON Simple SLO Template</h3>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e?.stopPropagation();
                downloadTemplate(jsonSimpleTemplate, 'simple-slo-template.json');
              }}
            >
              <Download className="w-4 h-4 mr-2" />
              Download JSON
            </Button>
            {expandedSections?.json ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
          </div>
        </div>
        
        {expandedSections?.json && (
          <div className="mt-4">
            <div className="relative">
              <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto border max-h-96">
                <code>{jsonSimpleTemplate}</code>
              </pre>
              <Button
                variant="ghost"
                size="sm"
                className="absolute top-2 right-2"
                onClick={() => copyToClipboard(jsonSimpleTemplate, 'json-simple')}
              >
                {copiedTemplates?.['json-simple'] ? (
                  <Check className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
      {/* JSON Composite Template */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={() => toggleSection('composite')}
        >
          <h3 className="text-lg font-semibold text-gray-900">JSON Composite SLO Template</h3>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e?.stopPropagation();
                downloadTemplate(jsonCompositeTemplate, 'composite-slo-template.json');
              }}
            >
              <Download className="w-4 h-4 mr-2" />
              E-Commerce
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e?.stopPropagation();
                downloadTemplate(bankingCompositeTemplate, 'banking-slo-template.json');
              }}
            >
              <Download className="w-4 h-4 mr-2" />
              Banking
            </Button>
            {expandedSections?.composite ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
          </div>
        </div>
        
        {expandedSections?.composite && (
          <div className="mt-4 space-y-4">
            <div>
              <h4 className="font-medium text-gray-900 mb-2">E-Commerce Platform Template</h4>
              <div className="relative">
                <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto border max-h-80">
                  <code>{jsonCompositeTemplate}</code>
                </pre>
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute top-2 right-2"
                  onClick={() => copyToClipboard(jsonCompositeTemplate, 'json-composite')}
                >
                  {copiedTemplates?.['json-composite'] ? (
                    <Check className="w-4 h-4 text-green-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            <div>
              <h4 className="font-medium text-gray-900 mb-2">Banking Platform Template</h4>
              <div className="relative">
                <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto border max-h-80">
                  <code>{bankingCompositeTemplate}</code>
                </pre>
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute top-2 right-2"
                  onClick={() => copyToClipboard(bankingCompositeTemplate, 'json-banking')}
                >
                  {copiedTemplates?.['json-banking'] ? (
                    <Check className="w-4 h-4 text-green-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
      {/* Metric Source Examples */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Metric Query Examples by Source</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(metricSourceExamples)?.map(([source, query]) => (
            <div key={source} className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 capitalize mb-2">{source}</h4>
              <code className="text-sm text-gray-600 bg-gray-50 p-2 rounded block">
                {query}
              </code>
            </div>
          ))}
        </div>
      </div>
      {/* Quick Stats */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold mb-4">Quick Tips</h3>
        <div className="space-y-3 text-sm">
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
            <span>Use the templates below for proper formatting</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
            <span>Ensure warning % ≥ target % (database constraint)</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-blue-500 mt-0.5" />
            <span><strong>IMPORTANT:</strong> Simple SLOs should include one SLI in the template</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-blue-500 mt-0.5" />
            <span>If no SLI is provided, a default SLI will be auto-generated</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
            <span>Composite SLOs can have multiple SLIs with weights</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
            <span>Validate metric queries match your metric source</span>
          </div>
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
            <span>Preview validates before import</span>
          </div>
        </div>
      </div>
      {/* Field Reference */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Field Reference</h3>
        
        {/* SLO Fields */}
        <h4 className="font-medium text-gray-900 mb-3">SLO Fields</h4>
        <div className="overflow-x-auto mb-6">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Field</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Required</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200 text-sm">
              <tr>
                <td className="px-6 py-4 font-mono">name</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">Unique SLO identifier</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">application</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">Application name (must exist or use "Add New App")</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">target_percentage</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">decimal</td>
                <td className="px-6 py-4">SLO target (0.00-100.00, must be ≤ warning_percentage)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">warning_percentage</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">decimal</td>
                <td className="px-6 py-4">Warning threshold (0.00-100.00, must be ≥ target_percentage)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">metric_query</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">Valid query for selected metric_source (CANNOT be empty)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">metric_source</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">enum</td>
                <td className="px-6 py-4">prometheus, datadog, newrelic, grafana, cloudwatch, stackdriver</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">slo_type</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">enum</td>
                <td className="px-6 py-4">simple, composite</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">evaluation_window</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">Time window (e.g., 1m, 5m, 1h, 1d, 7d, 30d)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">author</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">Creator/owner name</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">effective_date</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">date</td>
                <td className="px-6 py-4">Start date (YYYY-MM-DD format)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">slis</td>
                <td className="px-6 py-4"><span className="text-blue-600">Recommended</span></td>
                <td className="px-6 py-4">array</td>
                <td className="px-6 py-4">Array of SLI objects (auto-created if not provided)</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* SLI Fields */}
        <h4 className="font-medium text-gray-900 mb-3">SLI Fields (for slis array)</h4>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Field</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Required</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200 text-sm">
              <tr>
                <td className="px-6 py-4 font-mono">name</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">SLI identifier (e.g., "Response Time Check")</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">service</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">Service name this SLI monitors</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">sli_url</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">string</td>
                <td className="px-6 py-4">API endpoint (e.g., "GET /api/health")</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">threshold</td>
                <td className="px-6 py-4"><span className="text-red-600">Yes</span></td>
                <td className="px-6 py-4">decimal</td>
                <td className="px-6 py-4">SLI threshold percentage (0.00-100.00)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">is_critical</td>
                <td className="px-6 py-4"><span className="text-gray-600">No</span></td>
                <td className="px-6 py-4">boolean</td>
                <td className="px-6 py-4">Whether SLI is critical (default: false)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">call_type</td>
                <td className="px-6 py-4"><span className="text-gray-600">No</span></td>
                <td className="px-6 py-4">enum</td>
                <td className="px-6 py-4">parallel or sequential (default: parallel)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">sequence</td>
                <td className="px-6 py-4"><span className="text-gray-600">No</span></td>
                <td className="px-6 py-4">integer</td>
                <td className="px-6 py-4">Execution order for sequential calls</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">weight</td>
                <td className="px-6 py-4"><span className="text-gray-600">No</span></td>
                <td className="px-6 py-4">integer</td>
                <td className="px-6 py-4">Weight for composite SLO calculation (default: 1)</td>
              </tr>
              <tr>
                <td className="px-6 py-4 font-mono">status</td>
                <td className="px-6 py-4"><span className="text-gray-600">No</span></td>
                <td className="px-6 py-4">enum</td>
                <td className="px-6 py-4">healthy, warning, critical (default: healthy)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SLI Structure Examples */}
      <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Info className="w-5 h-5 text-blue-600" />
          Understanding SLI Structure for Simple SLOs
        </h3>
        <div className="space-y-4">
          <div className="bg-white rounded-lg p-4 border border-blue-100">
            <h4 className="font-medium text-gray-900 mb-2">CSV Format with SLI Fields</h4>
            <p className="text-sm text-gray-600 mb-2">
              Include SLI details as additional columns: sli_name, sli_service, sli_url, sli_threshold
            </p>
            <pre className="bg-gray-50 p-3 rounded text-xs overflow-x-auto">
              <code>name,application,slo_type,target_percentage,warning_percentage,metric_source,metric_query,evaluation_window,author,effective_date,sli_name,sli_service,sli_url,sli_threshold
API_Latency_SLO,myapp,simple,95.00,97.00,prometheus,"up",30d,John Doe,2024-01-01,Latency Check,myapp-service,GET /health,95.0</code>
            </pre>
          </div>

          <div className="bg-white rounded-lg p-4 border border-blue-100">
            <h4 className="font-medium text-gray-900 mb-2">JSON Format with SLIs Array</h4>
            <p className="text-sm text-gray-600 mb-2">
              Include a "slis" array with one object containing SLI details
            </p>
            <pre className="bg-gray-50 p-3 rounded text-xs overflow-x-auto">
              <code>{`{
  "name": "API_Latency_SLO",
  "application": "myapp",
  "slo_type": "simple",
  "target_percentage": 95.00,
  "warning_percentage": 97.00,
  "metric_source": "prometheus",
  "metric_query": "up",
  "evaluation_window": "30d",
  "author": "John Doe",
  "effective_date": "2024-01-01",
  "slis": [
    {
      "name": "Latency Check",
      "service": "myapp-service",
      "sli_url": "GET /health",
      "threshold": 95.0,
      "is_critical": true,
      "call_type": "parallel",
      "sequence": 1,
      "weight": 1
    }
  ]
}`}</code>
            </pre>
          </div>

          <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
            <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-600" />
              Auto-Creation Behavior
            </h4>
            <p className="text-sm text-gray-700">
              If you don't provide SLI details in your template, the system will automatically create a default SLI for simple SLOs using:
            </p>
            <ul className="list-disc list-inside text-sm text-gray-700 mt-2 space-y-1">
              <li>SLI name: [SLO Name] - Default SLI</li>
              <li>Service: Same as application name</li>
              <li>URL: /api/health</li>
              <li>Threshold: Same as SLO target_percentage</li>
              <li>Weight: 1, Status: healthy, Call Type: parallel</li>
            </ul>
          </div>
        </div>
      </div>
      {/* Import Instructions */}
      <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Import Instructions</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-700">
          <li>Click "Import SLOs" button on your dashboard</li>
          <li>Choose your preferred template format (CSV or JSON)</li>
          <li>Download or copy the appropriate template</li>
          <li>Fill in your SLO data following the field requirements</li>
          <li>Ensure warning_percentage ≥ target_percentage (critical constraint)</li>
          <li>Verify metric_query is valid for your metric_source</li>
          <li>Upload your file - the system will validate before import</li>
          <li>Review any validation errors and correct them</li>
          <li>Confirm import to create your SLOs</li>
        </ol>
      </div>
    </div>
  );
};

export default SLOImportTemplates;