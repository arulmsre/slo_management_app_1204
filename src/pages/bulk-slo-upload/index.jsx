import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/ui/Header';
import Breadcrumb from '../../components/ui/Breadcrumb';
import Button from '../../components/ui/Button';
import { Upload, FileText, AlertCircle, CheckCircle, Info, Eye, RefreshCw } from 'lucide-react';
import SLOImportTemplates from '../../components/slo-import-templates/SLOImportTemplates';
import { sloImportService } from '../../services/sloImportService';

const BulkSLOUpload = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  
  // Component state
  const [uploadState, setUploadState] = useState('idle'); // idle, uploading, preview, complete
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewResults, setPreviewResults] = useState(null);
  const [importResults, setImportResults] = useState(null);
  const [error, setError] = useState('');

  // File upload handler
  const handleFileSelect = () => {
    fileInputRef?.current?.click();
  };

  const handleFileChange = async (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;

    // Reset previous states
    setSelectedFile(file);
    setError('');
    setPreviewResults(null);
    setImportResults(null);
    setUploadState('preview');

    try {
      // Read and validate file
      const fileContent = await readFileContent(file);
      const fileType = getFileType(file);
      
      // Generate preview
      const previewResult = await sloImportService?.validateImportPreview(fileContent, fileType);
      setPreviewResults(previewResult);

    } catch (err) {
      console.error('File preview error:', err);
      setError(err?.message || 'Failed to preview file. Please check the file format.');
      setUploadState('idle');
    }

    // Clear file input
    event.target.value = '';
  };

  const handleImport = async () => {
    if (!selectedFile || !previewResults?.success) return;

    setUploadState('uploading');
    setError('');

    try {
      const fileContent = await readFileContent(selectedFile);
      const fileType = getFileType(selectedFile);
      
      const importResult = await sloImportService?.importSLOs(fileContent, fileType);
      setImportResults(importResult);
      setUploadState('complete');

    } catch (err) {
      console.error('Import error:', err);
      setError(err?.message || 'Import failed. Please check your data and try again.');
      setUploadState('preview');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewResults(null);
    setImportResults(null);
    setError('');
    setUploadState('idle');
  };

  // Utility functions
  const readFileContent = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error('Failed to read file'));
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

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i))?.toFixed(2)) + ' ' + sizes?.[i];
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Breadcrumb />
          
          {/* Header Section */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Bulk SLO Upload</h1>
              <p className="text-muted-foreground mt-2">
                Import multiple SLOs from CSV or JSON files with validation and error checking
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() => navigate('/slo-management')}
              >
                <Eye className="w-4 h-4 mr-2" />
                View SLOs
              </Button>
              <Button
                variant="outline"
                onClick={handleReset}
                disabled={uploadState === 'idle'}
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Reset
              </Button>
            </div>
          </div>

          {/* Upload Process Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column - Upload Area */}
            <div className="lg:col-span-2 space-y-6">
              {/* Upload Status Steps */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-lg font-semibold mb-4">Upload Process</h2>
                <div className="flex items-center space-x-4">
                  {/* Step 1 */}
                  <div className={`flex items-center space-x-2 ${
                    uploadState !== 'idle' ? 'text-green-600' : 'text-gray-500'
                  }`}>
                    {uploadState !== 'idle' ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-current" />
                    )}
                    <span className="font-medium">Select File</span>
                  </div>
                  
                  <div className="flex-1 h-0.5 bg-gray-200">
                    <div className={`h-full bg-green-600 transition-all duration-300 ${
                      uploadState !== 'idle' ? 'w-full' : 'w-0'
                    }`} />
                  </div>

                  {/* Step 2 */}
                  <div className={`flex items-center space-x-2 ${
                    uploadState === 'preview' || uploadState === 'uploading' || uploadState === 'complete' 
                      ? 'text-green-600' : 'text-gray-500'
                  }`}>
                    {(uploadState === 'preview' || uploadState === 'uploading' || uploadState === 'complete') ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-current" />
                    )}
                    <span className="font-medium">Preview</span>
                  </div>

                  <div className="flex-1 h-0.5 bg-gray-200">
                    <div className={`h-full bg-green-600 transition-all duration-300 ${
                      uploadState === 'uploading' || uploadState === 'complete' ? 'w-full' : 'w-0'
                    }`} />
                  </div>

                  {/* Step 3 */}
                  <div className={`flex items-center space-x-2 ${
                    uploadState === 'complete' ? 'text-green-600' : 'text-gray-500'
                  }`}>
                    {uploadState === 'complete' ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-current" />
                    )}
                    <span className="font-medium">Import</span>
                  </div>
                </div>
              </div>

              {/* File Upload Area */}
              {uploadState === 'idle' && (
                <div className="bg-white rounded-lg border border-gray-200 p-8">
                  <div className="text-center">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.csv"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div
                      onClick={handleFileSelect}
                      className="border-2 border-dashed border-gray-300 rounded-lg p-8 hover:border-blue-400 cursor-pointer transition-colors"
                    >
                      <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">
                        Upload SLO File
                      </h3>
                      <p className="text-gray-600 mb-4">
                        Select a CSV or JSON file containing your SLO definitions
                      </p>
                      <div className="flex justify-center">
                        <Button>
                          Select File
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-4">
                      Supported formats: CSV, JSON • Maximum file size: 10MB
                    </p>
                  </div>
                </div>
              )}

              {/* File Preview */}
              {uploadState === 'preview' && selectedFile && (
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">File Preview</h3>
                    <Button variant="outline" onClick={handleFileSelect}>
                      Change File
                    </Button>
                  </div>

                  {/* File Info */}
                  <div className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg mb-4">
                    <FileText className="w-8 h-8 text-blue-500" />
                    <div className="flex-1">
                      <p className="font-medium">{selectedFile?.name}</p>
                      <p className="text-sm text-gray-500">
                        {formatFileSize(selectedFile?.size)} • {getFileType(selectedFile)?.toUpperCase()}
                      </p>
                    </div>
                  </div>

                  {/* Validation Results */}
                  {previewResults && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-4 gap-4">
                        <div className="text-center p-4 bg-blue-50 rounded-lg">
                          <div className="text-2xl font-bold text-blue-600">
                            {previewResults?.totalCount || 0}
                          </div>
                          <div className="text-sm text-gray-600">Total SLOs</div>
                        </div>
                        <div className="text-center p-4 bg-green-50 rounded-lg">
                          <div className="text-2xl font-bold text-green-600">
                            {previewResults?.validCount || 0}
                          </div>
                          <div className="text-sm text-gray-600">Valid</div>
                        </div>
                        <div className="text-center p-4 bg-red-50 rounded-lg">
                          <div className="text-2xl font-bold text-red-600">
                            {previewResults?.invalidCount || 0}
                          </div>
                          <div className="text-sm text-gray-600">Invalid</div>
                        </div>
                        <div className="text-center p-4 bg-yellow-50 rounded-lg">
                          <div className="text-2xl font-bold text-yellow-600">
                            {previewResults?.warningCount || 0}
                          </div>
                          <div className="text-sm text-gray-600">Warnings</div>
                        </div>
                      </div>

                      {/* Validation Details */}
                      {previewResults?.results?.some(r => !r?.isValid || r?.warnings?.length > 0) && (
                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                          <div className="bg-gray-50 px-4 py-2 border-b">
                            <h4 className="font-medium">Validation Issues</h4>
                          </div>
                          <div className="max-h-64 overflow-y-auto">
                            {previewResults?.results?.map((result, index) => (
                              (!result?.isValid || result?.warnings?.length > 0) && (
                                <div key={index} className="p-4 border-b border-gray-100 last:border-b-0">
                                  <div className="flex items-center space-x-2 mb-2">
                                    <span className="font-medium">{result?.name}</span>
                                    <span className={`px-2 py-1 text-xs rounded ${
                                      !result?.isValid ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                                    }`}>
                                      {!result?.isValid ? 'Error' : 'Warning'}
                                    </span>
                                  </div>
                                  {result?.errors?.map((error, i) => (
                                    <div key={i} className="text-sm text-red-600 flex items-center space-x-2">
                                      <AlertCircle className="w-4 h-4" />
                                      <span>{error}</span>
                                    </div>
                                  ))}
                                  {result?.warnings?.map((warning, i) => (
                                    <div key={i} className="text-sm text-yellow-600 flex items-center space-x-2">
                                      <Info className="w-4 h-4" />
                                      <span>{warning}</span>
                                    </div>
                                  ))}
                                </div>
                              )
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex justify-between items-center pt-4">
                        <Button variant="outline" onClick={handleReset}>
                          Cancel
                        </Button>
                        <Button
                          onClick={handleImport}
                          disabled={!previewResults?.success || previewResults?.validCount === 0}
                          className="flex items-center space-x-2"
                        >
                          <Upload className="w-4 h-4" />
                          <span>Import {previewResults?.validCount || 0} Valid SLOs</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Upload Progress */}
              {uploadState === 'uploading' && (
                <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
                  <div className="animate-spin w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                  <h3 className="text-lg font-medium mb-2">Importing SLOs...</h3>
                  <p className="text-gray-600">Please wait while we process your file</p>
                </div>
              )}

              {/* Import Results */}
              {uploadState === 'complete' && importResults && (
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="text-center mb-6">
                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold mb-2">Import Complete!</h3>
                    <p className="text-gray-600">
                      Successfully processed your SLO import
                    </p>
                  </div>

                  {/* Results Summary */}
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">
                        {importResults?.importedCount || 0}
                      </div>
                      <div className="text-sm text-gray-600">Imported</div>
                    </div>
                    <div className="text-center p-4 bg-red-50 rounded-lg">
                      <div className="text-2xl font-bold text-red-600">
                        {importResults?.failedCount || 0}
                      </div>
                      <div className="text-sm text-gray-600">Failed</div>
                    </div>
                    <div className="text-center p-4 bg-yellow-50 rounded-lg">
                      <div className="text-2xl font-bold text-yellow-600">
                        {importResults?.warningCount || 0}
                      </div>
                      <div className="text-sm text-gray-600">Warnings</div>
                    </div>
                  </div>

                  {/* Failed Imports Details */}
                  {importResults?.failed?.length > 0 && (
                    <div className="border border-red-200 rounded-lg overflow-hidden mb-6">
                      <div className="bg-red-50 px-4 py-2 border-b">
                        <h4 className="font-medium text-red-800">Failed Imports</h4>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {importResults?.failed?.map((failed, index) => (
                          <div key={index} className="p-4 border-b border-red-100 last:border-b-0">
                            <div className="font-medium text-red-800 mb-1">{failed?.slo}</div>
                            {failed?.errors?.map((error, i) => (
                              <div key={i} className="text-sm text-red-600">{error}</div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex justify-center space-x-4">
                    <Button variant="outline" onClick={handleReset}>
                      Upload Another File
                    </Button>
                    <Button onClick={() => navigate('/slo-management')}>
                      View Imported SLOs
                    </Button>
                  </div>
                </div>
              )}

              {/* Error Display */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-center space-x-2">
                    <AlertCircle className="w-5 h-5 text-red-500" />
                    <div>
                      <h4 className="font-medium text-red-800">Upload Error</h4>
                      <pre className="text-sm text-red-600 mt-1 whitespace-pre-wrap">{error}</pre>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column - Help & Templates */}
            <div className="space-y-6">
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
                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                    <span>Simple SLOs automatically get one default SLI created</span>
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

              {/* Format Support */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h3 className="text-lg font-semibold mb-4">Supported Formats</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-blue-500" />
                      <span className="font-medium">CSV Files</span>
                    </div>
                    <span className="text-sm text-gray-500">.csv</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-green-500" />
                      <span className="font-medium">JSON Files</span>
                    </div>
                    <span className="text-sm text-gray-500">.json</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Templates Section */}
          <div className="mt-12">
            <SLOImportTemplates />
          </div>
        </div>
      </main>
    </div>
  );
};

export default BulkSLOUpload;