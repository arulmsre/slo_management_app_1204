import React, { useState, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from '../AppIcon';
import Button from './Button';
import { sloImportService } from '../../services/sloImportService';

const QuickActionMenu = ({ className = "" }) => {
  const location = useLocation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const fileInputRef = useRef(null);

  const quickActions = [
    {
      label: 'Create SLO',
      path: '/create-slo',
      icon: 'Plus',
      variant: 'default',
      description: 'Define new service level objective'
    },
    {
      label: 'Bulk Upload',
      path: '/bulk-slo-upload',
      icon: 'Upload',
      variant: 'outline',
      description: 'Upload multiple SLOs from file with templates'
    },
    {
      label: 'Import SLOs',
      action: 'import',
      icon: 'FileUp',
      variant: 'outline',
      description: 'Quick import from CSV/JSON file'
    },
    {
      label: 'Export Data',
      action: 'export',
      icon: 'Download',
      variant: 'outline',
      description: 'Export SLO performance data'
    }
  ];

  const contextualActions = {
    '/slo-dashboard': [
      {
        label: 'Refresh Data',
        action: 'refresh',
        icon: 'RefreshCw',
        variant: 'ghost'
      },
      {
        label: 'View Alerts',
        action: 'alerts',
        icon: 'AlertTriangle',
        variant: 'ghost'
      }
    ],
    '/slo-management': [
      {
        label: 'Bulk Edit',
        action: 'bulk-edit',
        icon: 'Edit3',
        variant: 'outline'
      },
      {
        label: 'Archive Selected',
        action: 'archive',
        icon: 'Archive',
        variant: 'outline'
      }
    ]
  };

  const handleImportSLOs = () => {
    // Trigger file input
    fileInputRef?.current?.click();
  };

  const processFileImport = async (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportMessage('');

    try {
      const fileContent = await readFileContent(file);
      const fileType = getFileType(file);
      
      // CRITICAL FIX: Enhanced error handling with detailed validation feedback
      const importResult = await sloImportService?.importSLOs(fileContent, fileType);
      
      if (importResult?.success) {
        let message = `Successfully imported ${importResult?.importedCount} SLO(s).`;
        
        if (importResult?.failedCount > 0) {
          message += ` ${importResult?.failedCount} failed to import.`;
        }
        
        if (importResult?.warningCount > 0) {
          message += ` ${importResult?.warningCount} warnings generated.`;
        }
        
        // Show detailed errors if any
        if (importResult?.failed?.length > 0) {
          console.warn('Failed SLOs:', importResult?.failed);
          
          // ENHANCED: Show detailed validation errors to user
          const failedDetails = importResult?.failed?.map((item, index) => 
            `${index + 1}. ${item?.slo}: ${item?.errors?.join(', ')}`
          )?.join('\n');
          
          if (importResult?.importedCount === 0) {
            // All failed - show detailed errors
            message = `Import failed for all SLOs:\n${failedDetails}`;
          } else {
            // Partial success - show summary with details in console
            message += `\n\nFailed imports:\n${failedDetails}`;
          }
        }
        
        setImportMessage(message);
      } else {
        // ENHANCED: Better error message handling with specific validation details
        let errorMessage = 'Import failed due to validation errors';
        
        if (importResult?.errors?.length > 0) {
          const detailedErrors = importResult?.errors?.map((error, index) => 
            `${index + 1}. ${error}`
          )?.join('\n');
          errorMessage = `Import validation failed:\n${detailedErrors}`;
        }
        
        // Check for specific constraint violations and provide helpful guidance
        if (importResult?.failed?.length > 0) {
          const constraintErrors = [];
          importResult?.failed?.forEach(failedItem => {
            failedItem?.errors?.forEach(error => {
              if (error?.includes('metric_query') && error?.includes('empty')) {
                constraintErrors?.push('• Metric queries cannot be empty for active SLOs');
              }
              if (error?.includes('warning_percentage') && error?.includes('target_percentage')) {
                constraintErrors?.push('• Warning percentage must be greater than target percentage');
              }
              if (error?.includes('required')) {
                constraintErrors?.push(`• Missing required field: ${error}`);
              }
              if (error?.includes('between 0 and 100')) {
                constraintErrors?.push('• Percentage values must be between 0 and 100');
              }
            });
          });
          
          if (constraintErrors?.length > 0) {
            errorMessage = `Import validation failed:\n\nCommon issues found:\n${constraintErrors?.join('\n')}\n\nSuggested fixes:\n• Ensure all required fields are filled\n• Use valid metric queries for your metric source\n• Set warning percentage higher than target percentage\n• Keep percentage values between 0-100`;
          }
        }
        
        throw new Error(errorMessage);
      }
      
      // Clear file input
      event.target.value = '';
      
      // Refresh data if on management page
      if (location?.pathname === '/slo-management') {
        window.location?.reload();
      }

    } catch (error) {
      console.error('Import error:', error);
      
      // ENHANCED: More helpful error messages with actionable guidance
      let userMessage = error?.message || 'Import failed due to validation errors';
      
      // Provide context-specific help based on error type
      if (userMessage?.includes('JSON')) {
        userMessage += '\n\nTip: Check your JSON file format and ensure it contains valid SLO data.';
      } else if (userMessage?.includes('CSV')) {
        userMessage += '\n\nTip: Ensure your CSV has proper headers and comma-separated values.';
      } else if (userMessage?.includes('constraint')) {
        userMessage += '\n\nTip: Check that your data meets all SLO requirements (percentages, required fields, etc.).';
      } else if (userMessage?.includes('validation')) {
        userMessage += '\n\nTip: Use the SLO Import Templates for proper formatting examples.';
      }
      
      setImportMessage(userMessage);
    } finally {
      setIsImporting(false);
      setTimeout(() => setImportMessage(''), 12000); // Show error messages longer
    }
  };

  const readFileContent = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = (e) => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  };

  const getFileType = (file) => {
    if (file?.type === 'application/json' || file?.name?.endsWith('.json')) {
      return 'json';
    } else if (file?.type === 'text/csv' || file?.name?.endsWith('.csv')) {
      return 'csv';
    } else {
      throw new Error('Unsupported file format. Please use JSON or CSV files.');
    }
  };

  const handleAction = (action) => {
    switch (action) {
      case 'import':
        handleImportSLOs();
        break;
      case 'export':
        console.log('Export data triggered');
        break;
      case 'refresh': console.log('Refresh data triggered');
        break;
      case 'alerts': console.log('View alerts triggered');
        break;
      case 'bulk-edit': console.log('Bulk edit triggered');
        break;
      case 'archive': console.log('Archive selected triggered');
        break;
      default:
        break;
    }
    setIsExpanded(false);
  };

  const currentContextActions = contextualActions?.[location?.pathname] || [];
  const showQuickActions = ['/slo-dashboard', '/slo-management']?.includes(location?.pathname);

  if (!showQuickActions) {
    return null;
  }

  return (
    <div className={`relative ${className}`}>
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.csv"
        onChange={processFileImport}
        style={{ display: 'none' }}
        aria-label="Import SLO file"
      />
      
      {/* Import Status Message */}
      {importMessage && (
        <div className="fixed top-4 right-4 z-[60] max-w-sm">
          <div className={`p-4 rounded-lg shadow-lg ${
            importMessage?.includes('failed') || importMessage?.includes('error')
              ? 'bg-destructive text-destructive-foreground' :'bg-green-500 text-white'
          }`}>
            <div className="flex items-center space-x-2">
              {isImporting ? (
                <Icon name="Loader2" size={16} className="animate-spin" />
              ) : (
                <Icon name={importMessage?.includes('failed') ? 'AlertCircle' : 'CheckCircle'} size={16} />
              )}
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {isImporting ? 'Importing SLOs...' : 'Import Complete'}
                </p>
                <p className="text-xs opacity-90">{importMessage}</p>
              </div>
              {!isImporting && (
                <button 
                  onClick={() => setImportMessage('')}
                  className="text-xs opacity-70 hover:opacity-100"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Desktop Actions */}
      <div className="hidden md:flex items-center space-x-3">
        {quickActions?.slice(0, 2)?.map((action) => (
          action?.path ? (
            <Link key={action?.label} to={action?.path}>
              <Button
                variant={action?.variant}
                size="sm"
                iconName={action?.icon}
                iconPosition="left"
                disabled={isImporting}
              >
                {action?.label}
              </Button>
            </Link>
          ) : (
            <Button
              key={action?.label}
              variant={action?.variant}
              size="sm"
              iconName={isImporting && action?.action === 'import' ? 'Loader2' : action?.icon}
              iconPosition="left"
              onClick={() => handleAction(action?.action)}
              disabled={isImporting}
              className={isImporting && action?.action === 'import' ? 'animate-pulse' : ''}
            >
              {isImporting && action?.action === 'import' ? 'Importing...' : action?.label}
            </Button>
          )
        ))}

        {currentContextActions?.map((action) => (
          <Button
            key={action?.label}
            variant={action?.variant}
            size="sm"
            iconName={action?.icon}
            onClick={() => handleAction(action?.action)}
            disabled={isImporting}
          />
        ))}

        {quickActions?.length > 2 && (
          <div className="relative">
            <Button
              variant="ghost"
              size="sm"
              iconName="MoreHorizontal"
              onClick={() => setIsExpanded(!isExpanded)}
              disabled={isImporting}
            />
            
            {isExpanded && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-popover border border-border rounded-lg shadow-elevation-3 z-50">
                <div className="p-2">
                  {quickActions?.slice(2)?.map((action) => (
                    action?.path ? (
                      <Link
                        key={action?.label}
                        to={action?.path}
                        onClick={() => setIsExpanded(false)}
                        className="flex items-center space-x-3 px-3 py-2 rounded-md text-sm hover:bg-muted transition-micro"
                      >
                        <Icon name={action?.icon} size={16} />
                        <div>
                          <div className="font-medium">{action?.label}</div>
                          <div className="text-xs text-muted-foreground">{action?.description}</div>
                        </div>
                      </Link>
                    ) : (
                      <button
                        key={action?.label}
                        onClick={() => handleAction(action?.action)}
                        disabled={isImporting}
                        className="w-full flex items-center space-x-3 px-3 py-2 rounded-md text-sm hover:bg-muted transition-micro text-left disabled:opacity-50"
                      >
                        <Icon name={isImporting && action?.action === 'import' ? 'Loader2' : action?.icon} size={16} />
                        <div>
                          <div className="font-medium">
                            {isImporting && action?.action === 'import' ? 'Importing...' : action?.label}
                          </div>
                          <div className="text-xs text-muted-foreground">{action?.description}</div>
                        </div>
                      </button>
                    )
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* Mobile Floating Action Button */}
      <div className="md:hidden fixed bottom-6 right-6 z-40">
        <div className="relative">
          <Button
            variant="default"
            size="lg"
            iconName={isExpanded ? "X" : "Plus"}
            onClick={() => setIsExpanded(!isExpanded)}
            className="rounded-full shadow-elevation-3 w-14 h-14"
            disabled={isImporting}
          />
          
          {isExpanded && (
            <div className="absolute bottom-16 right-0 w-64 bg-popover border border-border rounded-lg shadow-elevation-3">
              <div className="p-3">
                <div className="text-sm font-medium text-foreground mb-3">Quick Actions</div>
                {quickActions?.map((action) => (
                  action?.path ? (
                    <Link
                      key={action?.label}
                      to={action?.path}
                      onClick={() => setIsExpanded(false)}
                      className="flex items-center space-x-3 px-3 py-3 rounded-md text-sm hover:bg-muted transition-micro"
                    >
                      <Icon name={action?.icon} size={18} />
                      <div>
                        <div className="font-medium">{action?.label}</div>
                        <div className="text-xs text-muted-foreground">{action?.description}</div>
                      </div>
                    </Link>
                  ) : (
                    <button
                      key={action?.label}
                      onClick={() => handleAction(action?.action)}
                      disabled={isImporting}
                      className="w-full flex items-center space-x-3 px-3 py-3 rounded-md text-sm hover:bg-muted transition-micro text-left disabled:opacity-50"
                    >
                      <Icon name={isImporting && action?.action === 'import' ? 'Loader2' : action?.icon} size={18} />
                      <div>
                        <div className="font-medium">
                          {isImporting && action?.action === 'import' ? 'Importing...' : action?.label}
                        </div>
                        <div className="text-xs text-muted-foreground">{action?.description}</div>
                      </div>
                    </button>
                  )
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Mobile Backdrop */}
      {isExpanded && (
        <div
          className="md:hidden fixed inset-0 bg-black/20 backdrop-blur-sm z-30"
          onClick={() => setIsExpanded(false)}
        />
      )}
    </div>
  );
};

export default QuickActionMenu;