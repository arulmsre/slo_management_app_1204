import React, { useState } from 'react';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';

const ImportTemplateModal = ({ isOpen, onClose, onImport }) => {
  const [activeTab, setActiveTab] = useState('template');
  const [selectedFormat, setSelectedFormat] = useState('csv');

  if (!isOpen) return null;

  // CSV template data - Fixed: Changed 'active' to 'status'
  const csvTemplate = `name,description,application,sloType,targetPercentage,metricSource,metricQuery,evaluationWindow,warningThreshold,criticalSlo,status,author,timezone,effectiveDate
"Payment Processing Latency","Payment system response time SLO","payment-service","simple",99.5,"prometheus","histogram_quantile(0.95, rate(payment_request_duration_seconds_bucket[5m]))","30d",99.0,true,"active","John Doe","UTC","2025-01-01"
"User Authentication Success","Authentication service availability","auth-service","simple",99.9,"datadog","avg:auth.success_rate{service:auth}","7d",99.5,false,"active","Jane Smith","UTC","2025-01-01"
"E-commerce Platform Composite","Overall platform availability","e-commerce","composite",99.8,"mixed","composite_calculation","30d",99.5,true,"active","DevOps Team","UTC","2025-01-01"`;

  // JSON template data - Fixed: Changed 'active' to 'status'
  const jsonTemplate = [
    {
      "name": "Payment Processing Latency",
      "description": "Payment system response time SLO with 95th percentile latency monitoring",
      "application": "payment-service",
      "sloType": "simple",
      "qualifier": "Critical Path",
      "version": "v1.0",
      "criticalSlo": true,
      "status": "active",
      "metricSource": "prometheus",
      "metricQuery": "histogram_quantile(0.95, rate(payment_request_duration_seconds_bucket[5m]))",
      "targetPercentage": 99.5,
      "warningThreshold": 99.0,
      "evaluationWindow": "30d",
      "sliUrl": "https://monitoring.company.com/payment-latency-sli",
      "alertingEnabled": true,
      "burnRateAlerting": true,
      "alertChannels": ["email", "slack"],
      "alertSeverity": "high",
      "alertRecipients": "devops-team@company.com",
      "escalationTimeout": "15m",
      "burnRateFastWindow": "1h",
      "burnRateSlowWindow": "6h",
      "fastBurnThreshold": "14.4",
      "slowBurnThreshold": "1.0",
      "effectiveDate": "2025-01-01",
      "endDate": "",
      "timezone": "UTC",
      "author": "John Doe",
      "autoActivate": true,
      "lifecycleNotifications": true,
      "archiveOnExpiration": false
    },
    {
      "name": "User Authentication Success",
      "description": "Authentication service availability with success rate monitoring",
      "application": "auth-service",
      "sloType": "simple",
      "qualifier": "High Availability",
      "version": "v2.1",
      "criticalSlo": false,
      "status": "active",
      "metricSource": "datadog",
      "metricQuery": "avg:auth.success_rate{service:auth}",
      "targetPercentage": 99.9,
      "warningThreshold": 99.5,
      "evaluationWindow": "7d",
      "sliUrl": "https://monitoring.company.com/auth-success-sli",
      "alertingEnabled": true,
      "burnRateAlerting": false,
      "alertChannels": ["email"],
      "alertSeverity": "medium",
      "alertRecipients": "auth-team@company.com",
      "escalationTimeout": "30m",
      "effectiveDate": "2025-01-01",
      "timezone": "UTC",
      "author": "Jane Smith",
      "autoActivate": true,
      "lifecycleNotifications": true,
      "archiveOnExpiration": false
    }
  ];

  // Composite SLO template with multiple SLIs - Fixed: Changed 'active' to 'status'
  const compositeSloTemplate = {
    "name": "E-commerce Platform Availability",
    "description": "Composite SLO tracking overall platform availability across critical user journeys",
    "application": "e-commerce-platform",
    "sloType": "composite",
    "qualifier": "Critical Path",
    "version": "v1.0",
    "criticalSlo": true,
    "status": "active",
    "targetPercentage": 99.8,
    "warningThreshold": 99.5,
    "evaluationWindow": "30d",
    "alertingEnabled": true,
    "burnRateAlerting": true,
    "alertChannels": ["email", "slack", "pagerduty"],
    "alertSeverity": "critical",
    "alertRecipients": "platform-team@company.com",
    "escalationTimeout": "10m",
    "effectiveDate": "2025-01-01",
    "timezone": "UTC",
    "author": "Platform Team",
    "autoActivate": true,
    "slis": [
      {
        "name": "User Authentication Success Rate",
        "sliUrl": "https://monitoring.company.com/auth-sli",
        "service": "auth-service",
        "apiEndpoint": "POST /api/v1/auth/login",
        "callType": "parallel",
        "threshold": 99.9,
        "weight": 25,
        "isCritical": true,
        "sequence": 1
      },
      {
        "name": "Product Catalog Response Time",
        "sliUrl": "https://monitoring.company.com/catalog-sli",
        "service": "catalog-service",
        "apiEndpoint": "GET /api/v1/products",
        "callType": "parallel",
        "threshold": 95.0,
        "weight": 20,
        "isCritical": false,
        "sequence": 2
      },
      {
        "name": "Payment Processing Success",
        "sliUrl": "https://monitoring.company.com/payment-sli",
        "service": "payment-service",
        "apiEndpoint": "POST /api/v1/payments/process",
        "callType": "sequential",
        "threshold": 99.95,
        "weight": 30,
        "isCritical": true,
        "sequence": 3
      }
    ]
  };

  // Updated field descriptions - Fixed: Changed 'active' to 'status'
  const fieldDescriptions = [
    { field: 'name', description: 'Unique SLO identifier name', required: true, type: 'string' },
    { field: 'description', description: 'Detailed SLO description', required: true, type: 'string' },
    { field: 'application', description: 'Target application or service', required: true, type: 'string' },
    { field: 'sloType', description: 'SLO type: "simple" or "composite"', required: true, type: 'enum' },
    { field: 'targetPercentage', description: 'Target performance percentage (0-100)', required: true, type: 'number' },
    { field: 'metricSource', description: 'Monitoring source: "prometheus", "datadog", etc.', required: true, type: 'string' },
    { field: 'metricQuery', description: 'Query string for metric calculation', required: true, type: 'string' },
    { field: 'evaluationWindow', description: 'Time window: "1d", "7d", "30d"', required: true, type: 'string' },
    { field: 'warningThreshold', description: 'Warning threshold percentage', required: false, type: 'number' },
    { field: 'criticalSlo', description: 'Mark as critical SLO', required: false, type: 'boolean' },
    { field: 'status', description: 'SLO status: "active", "inactive", "draft", "archived"', required: false, type: 'enum' },
    { field: 'author', description: 'SLO creator name', required: true, type: 'string' },
    { field: 'timezone', description: 'Timezone (e.g., "UTC", "America/New_York")', required: true, type: 'string' },
    { field: 'effectiveDate', description: 'Start date (YYYY-MM-DD format)', required: true, type: 'date' }
  ];

  // Helper function to convert legacy 'active' field to 'status'
  const convertLegacyFields = (data) => {
    if (Array.isArray(data)) {
      return data?.map(item => convertLegacyFields(item));
    }
    
    if (typeof data === 'object' && data !== null) {
      const converted = { ...data };
      
      // Convert 'active' boolean to 'status' enum
      if (converted?.hasOwnProperty('active')) {
        converted.status = converted?.active ? 'active' : 'inactive';
        delete converted?.active;
      }
      
      return converted;
    }
    
    return data;
  };

  const handleDownloadTemplate = (format) => {
    let content, filename, mimeType;

    if (format === 'csv') {
      content = csvTemplate;
      filename = 'slo-import-template.csv';
      mimeType = 'text/csv';
    } else if (format === 'json-simple') {
      content = JSON.stringify(jsonTemplate, null, 2);
      filename = 'slo-import-template.json';
      mimeType = 'application/json';
    } else if (format === 'json-composite') {
      content = JSON.stringify(compositeSloTemplate, null, 2);
      filename = 'composite-slo-template.json';
      mimeType = 'application/json';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body?.appendChild(link);
    link?.click();
    document.body?.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        let content = e?.target?.result;
        let parsedData;

        if (file?.name?.endsWith('.csv')) {
          // Parse CSV (simplified parsing)
          const lines = content?.split('\n');
          const headers = lines?.[0]?.split(',')?.map(h => h?.replace(/"/g, '')?.trim());
          parsedData = lines?.slice(1)?.filter(line => line?.trim())?.map(line => {
              const values = line?.split(',')?.map(v => v?.replace(/"/g, '')?.trim());
              const obj = {};
              headers?.forEach((header, index) => {
                obj[header] = values?.[index] || '';
              });
              return obj;
            });
        } else if (file?.name?.endsWith('.json')) {
          parsedData = JSON.parse(content);
          if (!Array.isArray(parsedData)) {
            parsedData = [parsedData];
          }
        }

        // Convert legacy 'active' field to 'status' field for backward compatibility
        const convertedData = convertLegacyFields(parsedData);

        onImport?.(convertedData);
        onClose();
      } catch (error) {
        console.error('Error parsing file:', error);
        alert('Error parsing file. Please check the format and try again.');
      }
    };
    reader?.readAsText(file);
  };

  const tabs = [
    { id: 'template', label: 'Template Format', icon: 'FileText' },
    { id: 'examples', label: 'Examples', icon: 'Code' },
    { id: 'upload', label: 'Upload File', icon: 'Upload' }
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-lg shadow-elevation-3 w-full max-w-4xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h2 className="text-xl font-semibold text-foreground">SLO Import Templates</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Download templates and examples for bulk SLO import
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <Icon name="X" size={20} />
          </Button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border">
          {tabs?.map((tab) => (
            <button
              key={tab?.id}
              onClick={() => setActiveTab(tab?.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-micro ${
                activeTab === tab?.id
                  ? 'border-primary text-primary bg-primary/5' :'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              <Icon name={tab?.icon} size={16} />
              {tab?.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {activeTab === 'template' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
                <Button
                  variant="outline"
                  onClick={() => handleDownloadTemplate('csv')}
                  className="justify-center"
                  iconName="Download"
                  iconPosition="left"
                >
                  Download CSV Template
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleDownloadTemplate('json-simple')}
                  className="justify-center"
                  iconName="Download"
                  iconPosition="left"
                >
                  Download JSON Template
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleDownloadTemplate('json-composite')}
                  className="justify-center"
                  iconName="Download"
                  iconPosition="left"
                >
                  Download Composite Template
                </Button>
              </div>

              <div className="bg-muted/50 rounded-lg p-4">
                <h3 className="font-semibold text-foreground mb-3">Required Fields</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {fieldDescriptions?.map((field) => (
                    <div key={field?.field} className="flex items-start gap-3">
                      <div className={`w-2 h-2 rounded-full mt-2 ${field?.required ? 'bg-destructive' : 'bg-muted-foreground'}`} />
                      <div>
                        <div className="text-sm font-medium text-foreground">
                          {field?.field}
                          <span className="text-muted-foreground ml-1">({field?.type})</span>
                          {field?.required && <span className="text-destructive ml-1">*</span>}
                        </div>
                        <div className="text-xs text-muted-foreground">{field?.description}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Icon name="Info" size={16} className="text-primary mt-0.5" />
                  <div>
                    <div className="text-sm font-medium text-primary mb-2">Import Guidelines</div>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• CSV format: Use comma-separated values with quoted strings</li>
                      <li>• JSON format: Provide array of SLO objects or single SLO object</li>
                      <li>• Composite SLOs: Include "slis" array with SLI configurations</li>
                      <li>• Date format: Use ISO 8601 format (YYYY-MM-DD)</li>
                      <li>• Status values: Use "active", "inactive", "draft", or "archived"</li>
                      <li>• Boolean values: Use true/false (not 1/0)</li>
                      <li>• Maximum 100 SLOs per import batch</li>
                      <li>• Legacy "active" fields are automatically converted to "status"</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'examples' && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 mb-4">
                <label className="text-sm font-medium text-foreground">Format:</label>
                <select 
                  value={selectedFormat} 
                  onChange={(e) => setSelectedFormat(e?.target?.value)}
                  className="px-3 py-1 border border-border rounded-md bg-background text-foreground text-sm"
                >
                  <option value="csv">CSV Example</option>
                  <option value="json-simple">JSON Simple SLO</option>
                  <option value="json-composite">JSON Composite SLO</option>
                </select>
              </div>

              <div className="bg-card border border-border rounded-lg">
                <div className="flex items-center justify-between p-3 border-b border-border">
                  <span className="text-sm font-medium text-foreground">
                    {selectedFormat === 'csv' && 'CSV Format Example'}
                    {selectedFormat === 'json-simple' && 'JSON Simple SLO Example'}
                    {selectedFormat === 'json-composite' && 'JSON Composite SLO Example'}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownloadTemplate(selectedFormat)}
                    iconName="Download"
                    iconPosition="left"
                  >
                    Download
                  </Button>
                </div>
                <div className="p-3">
                  <pre className="text-xs text-muted-foreground overflow-x-auto">
                    {selectedFormat === 'csv' && csvTemplate}
                    {selectedFormat === 'json-simple' && JSON.stringify(jsonTemplate, null, 2)}
                    {selectedFormat === 'json-composite' && JSON.stringify(compositeSloTemplate, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="space-y-6">
              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                <Icon name="Upload" size={48} className="text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">Upload SLO File</h3>
                <p className="text-muted-foreground mb-4">
                  Choose a CSV or JSON file containing SLO definitions
                </p>
                <input
                  type="file"
                  accept=".csv,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload">
                  <Button variant="outline" className="cursor-pointer" iconName="Upload" iconPosition="left">
                    Select File
                  </Button>
                </label>
              </div>

              <div className="bg-warning/10 border border-warning/20 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Icon name="AlertTriangle" size={16} className="text-warning mt-0.5" />
                  <div>
                    <div className="text-sm font-medium text-warning mb-2">Pre-Import Validation</div>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• All required fields must be present</li>
                      <li>• SLO names must be unique within your organization</li>
                      <li>• Target percentages must be between 0 and 100</li>
                      <li>• Status must be: "active", "inactive", "draft", or "archived"</li>
                      <li>• Metric queries will be validated against selected source</li>
                      <li>• Date formats must be valid ISO 8601</li>
                      <li>• Legacy "active" boolean fields are automatically converted</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-border">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ImportTemplateModal;