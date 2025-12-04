import { sloService } from './sloService';
import { supabase } from '../lib/supabase';

// Enhanced SLO Import Service with improved constraint violation prevention
export const sloImportService = {
  
  // Improved SLO data validation with better field detection
  validateSLOData(sloData) {
    const errors = [];
    const warnings = [];

    // ENHANCED: Better field value extraction with multiple naming patterns
    const getFieldValue = (data, fieldName) => {
      // Try multiple naming conventions
      const variations = [
        fieldName,
        fieldName?.replace(/_([a-z])/g, (match, letter) => letter?.toUpperCase()), // snake_case to camelCase
        fieldName?.toLowerCase(),
        fieldName?.toUpperCase()
      ];

      for (const variation of variations) {
        let value = data?.[variation];
        if (value !== undefined && value !== null && value !== '') {
          return typeof value === 'string' ? value?.trim() : value;
        }
      }
      return null;
    };

    // CRITICAL FIX: Improved required field validation with better value detection
    const requiredFields = [
      'name', 'application', 'author', 'metric_source', 
      'evaluation_window', 'target_percentage', 'warning_percentage'
    ];

    requiredFields?.forEach(field => {
      let value = getFieldValue(sloData, field);
      
      if (!value || (typeof value === 'string' && value?.trim() === '')) {
        errors?.push(`Missing required field: ${field} is required and cannot be empty`);
      }
    });

    // ENHANCED: Better metric_query validation
    const metricQuery = getFieldValue(sloData, 'metric_query');
    const status = getFieldValue(sloData, 'status') || 'active';
    
    if (status === 'draft') {
      // Draft SLOs can have empty metric queries
      if (!metricQuery || metricQuery?.toString()?.trim() === '') {
        warnings?.push('Metric query is empty. This is allowed for draft SLOs but will need to be filled before activation.');
      }
    } else {
      // Active SLOs must have valid metric queries
      if (!metricQuery || metricQuery?.toString()?.trim() === '') {
        errors?.push('Missing required field: metric_query is required and cannot be empty for active SLOs (violates slos_metric_query_check constraint)');
      } else {
        // Validate metric query format based on metric source
        const metricSource = getFieldValue(sloData, 'metric_source');
        if (metricSource) {
          const queryValidation = this.validateMetricQuery(metricQuery?.toString()?.trim(), metricSource);
          if (!queryValidation?.isValid) {
            errors?.push(`Invalid metric_query for ${metricSource}: ${queryValidation?.error}`);
          }
        }
      }
    }

    // ENHANCED: Better percentage validation with improved field detection
    const targetPercentageValue = getFieldValue(sloData, 'target_percentage');
    const warningPercentageValue = getFieldValue(sloData, 'warning_percentage');
    
    let targetPercentage = parseFloat(targetPercentageValue);
    let warningPercentage = parseFloat(warningPercentageValue);

    if (!isNaN(targetPercentage)) {
      if (targetPercentage < 0 || targetPercentage > 100) {
        errors?.push('target_percentage must be between 0 and 100');
      }
    }

    if (!isNaN(warningPercentage)) {
      if (warningPercentage < 0 || warningPercentage > 100) {
        errors?.push('warning_percentage must be between 0 and 100');
      }
      
      // CRITICAL: warning >= target constraint (if both are provided)
      if (!isNaN(targetPercentage) && warningPercentage < targetPercentage) {
        errors?.push('warning_percentage must be greater than or equal to target_percentage (database constraint)');
      }
    }

    // Enhanced validations for other fields
    const sloType = getFieldValue(sloData, 'slo_type');
    if (sloType && !['simple', 'composite']?.includes(sloType)) {
      errors?.push('slo_type must be either "simple" or "composite"');
    }

    const metricSource = getFieldValue(sloData, 'metric_source');
    const validSources = ['prometheus', 'datadog', 'newrelic', 'grafana', 'cloudwatch', 'stackdriver', 'supabase'];
    if (metricSource && !validSources?.includes(metricSource)) {
      errors?.push(`metric_source must be one of: ${validSources?.join(', ')}`);
    }

    if (status && !['active', 'inactive', 'draft', 'archived']?.includes(status)) {
      errors?.push('status must be one of: active, inactive, draft, archived');
    }

    // Date format validation
    const effectiveDate = getFieldValue(sloData, 'effective_date');
    if (effectiveDate && !this.isValidDate(effectiveDate)) {
      errors?.push('effective_date must be in YYYY-MM-DD format');
    }

    const endDate = getFieldValue(sloData, 'end_date');
    if (endDate && !this.isValidDate(endDate)) {
      errors?.push('end_date must be in YYYY-MM-DD format');
    }

    // Evaluation window validation
    const evaluationWindow = getFieldValue(sloData, 'evaluation_window');
    if (evaluationWindow && !this.isValidEvaluationWindow(evaluationWindow)) {
      warnings?.push('evaluation_window format may not be standard (use: 1m, 5m, 1h, 1d, 7d, 30d)');
    }

    return {
      isValid: errors?.length === 0,
      errors,
      warnings
    };
  },

  // Enhanced metric query validation with constraint-safe defaults
  validateMetricQuery(query, metricSource) {
    if (!query || query?.toString()?.trim()?.length === 0) {
      return { isValid: false, error: 'Query cannot be empty' };
    }

    const trimmedQuery = query?.toString()?.trim();
    
    // Basic non-empty validation (constraint requirement)
    if (trimmedQuery?.length === 0) {
      return { isValid: false, error: 'Query cannot be empty or whitespace-only' };
    }

    // Enhanced validation patterns for different metric sources
    const patterns = {
      prometheus: /^[a-zA-Z_:][a-zA-Z0-9_:]*.*$|^up$|^[a-zA-Z_][a-zA-Z0-9_]*\(.*\).*$/,
      datadog: /^(avg|sum|min|max|count):[a-zA-Z0-9_.-]+.*$|^[a-zA-Z0-9_.-]+$/,
      newrelic: /^(SELECT|select).*FROM.*$|^[a-zA-Z_][a-zA-Z0-9_]*.*$/,
      grafana: /^[a-zA-Z_][a-zA-Z0-9_]*.*$|^.*$/,
      cloudwatch: /^[A-Z]+\/[A-Za-z0-9]+\s+[A-Za-z]+$|^[a-zA-Z0-9_.-]+$/,
      stackdriver: /^[a-z]+\.googleapis\.com\/.*$|^[a-zA-Z0-9_.-]+$/,
      supabase: /^SELECT\s+.*\s+FROM\s+.*$|^.*$/
    };

    const pattern = patterns?.[metricSource];
    if (!pattern) {
      // If no specific pattern, just ensure it's not empty
      return { isValid: trimmedQuery?.length > 0, error: null };
    }

    if (!pattern?.test(trimmedQuery)) {
      return { 
        isValid: false, 
        error: `Query doesn't match expected ${metricSource} format. Use a valid ${metricSource} query syntax.` 
      };
    }

    return { isValid: true, error: null };
  },

  // Sanitize metric query to ensure constraint compliance
  sanitizeMetricQuery(query, metricSource) {
    if (!query) {
      // Provide source-specific defaults
      const defaults = {
        prometheus: 'up',
        datadog: 'system.cpu.idle',
        newrelic: 'SELECT count(*) FROM Transaction',
        grafana: 'up',
        cloudwatch: 'AWS/EC2 CPUUtilization',
        stackdriver: 'compute.googleapis.com/instance/cpu/utilization',
        supabase: 'SELECT * FROM dummy_application_logs LIMIT 1'
      };
      return defaults?.[metricSource] || 'up';
    }

    const sanitized = query?.toString()?.trim();
    
    // If empty after trimming, use default
    if (!sanitized || sanitized?.length === 0) {
      const defaults = {
        prometheus: 'up',
        datadog: 'system.cpu.idle', 
        newrelic: 'SELECT count(*) FROM Transaction',
        grafana: 'up',
        cloudwatch: 'AWS/EC2 CPUUtilization',
        stackdriver: 'compute.googleapis.com/instance/cpu/utilization',
        supabase: 'SELECT * FROM dummy_application_logs LIMIT 1'
      };
      return defaults?.[metricSource] || 'up';
    }

    return sanitized;
  },

  // Validate date format
  isValidDate(dateString) {
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex?.test(dateString)) return false;
    
    const date = new Date(dateString);
    return date instanceof Date && !isNaN(date);
  },

  // Validate evaluation window format
  isValidEvaluationWindow(window) {
    const regex = /^\d+[smhd]$/;
    return regex?.test(window);
  },

  // ENHANCED: Improved CSV parsing with better error handling
  parseCSV(csvContent) {
    const lines = csvContent?.trim()?.split('\n');
    if (lines?.length < 2) {
      throw new Error('CSV must contain at least a header row and one data row');
    }

    // Better header parsing - handle quotes and trim whitespace
    const headerLine = lines?.[0];
    const headers = this.parseCSVLine(headerLine)?.map(h => h?.trim()?.replace(/^["']|["']$/g, ''));
    
    const slos = [];
    const errors = [];

    console.log('CSV Headers detected:', headers);

    for (let i = 1; i < lines?.length; i++) {
      const line = lines?.[i]?.trim();
      if (!line) continue; // Skip empty lines

      try {
        const values = this.parseCSVLine(line);
        
        if (values?.length !== headers?.length) {
          errors?.push(`Row ${i + 1}: Column count mismatch (expected ${headers?.length}, got ${values?.length})`);
          continue;
        }

        const slo = {};
        headers?.forEach((header, index) => {
          let value = values?.[index];
          
          // Better value parsing - handle quotes and convert types
          if (value) {
            // Remove surrounding quotes
            value = value?.toString()?.trim()?.replace(/^["']|["']$/g, '');
            
            // Convert string representations of booleans and numbers
            if (value?.toLowerCase() === 'true') {
              value = true;
            } else if (value?.toLowerCase() === 'false') {
              value = false;
            } else if (!isNaN(value) && value !== '' && value !== null && !isNaN(parseFloat(value))) {
              value = parseFloat(value);
            }
          }
          
          slo[header] = value || '';
        });

        console.log(`Parsed SLO ${i}:`, slo);
        slos?.push(slo);
      } catch (error) {
        console.error(`Error parsing row ${i + 1}:`, error);
        errors?.push(`Row ${i + 1}: ${error?.message}`);
      }
    }

    return { slos, errors };
  },

  // Parse a single CSV line handling quotes and commas
  parseCSVLine(line) {
    const values = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line?.length; i++) {
      const char = line?.[i];
      
      if (char === '"') {
        if (inQuotes && line?.[i + 1] === '"') {
          current += '"';
          i++; // Skip next quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        values?.push(current?.trim());
        current = '';
      } else {
        current += char;
      }
    }
    
    values?.push(current?.trim());
    return values;
  },

  // Parse JSON content
  parseJSON(jsonContent) {
    try {
      let parsed = JSON.parse(jsonContent);
      const slos = Array.isArray(parsed) ? parsed : [parsed];
      return { slos, errors: [] };
    } catch (error) {
      throw new Error(`Invalid JSON format: ${error.message}`);
    }
  },

  // Import SLOs with enhanced constraint-safe processing
  async importSLOs(fileContent, fileType) {
    try {
      console.log('Starting SLO import process...');
      
      // Parse file content
      let parsed;
      if (fileType === 'csv') {
        parsed = this.parseCSV(fileContent);
      } else if (fileType === 'json') {
        parsed = this.parseJSON(fileContent);
      } else {
        throw new Error('Unsupported file type. Only CSV and JSON are supported.');
      }

      if (parsed?.errors?.length > 0) {
        return {
          success: false,
          errors: parsed?.errors,
          importedCount: 0,
          failedCount: parsed?.errors?.length
        };
      }

      const { slos } = parsed;
      const results = {
        success: true,
        imported: [],
        failed: [],
        warnings: []
      };

      console.log(`Processing ${slos?.length} SLO(s) for import...`);

      // Validate and import each SLO with enhanced error handling
      for (let i = 0; i < slos?.length; i++) {
        const sloData = slos?.[i];
        
        try {
          console.log(`\n=== Processing SLO ${i + 1}/${slos?.length} ===`);
          console.log('Raw SLO data:', sloData);

          // Pre-process and sanitize the SLO data
          const processedSLO = this.preprocessSLOData(sloData);
          console.log('Processed SLO data:', processedSLO);
          
          // Validate processed SLO data
          const validation = this.validateSLOData(processedSLO);
          console.log('Validation result:', validation);
          
          if (!validation?.isValid) {
            console.warn(`Validation failed for SLO ${processedSLO?.name}:`, validation?.errors);
            results?.failed?.push({
              slo: processedSLO?.name || `SLO #${i + 1}`,
              errors: validation?.errors,
              rowIndex: i + 1
            });
            continue;
          }

          // Add warnings to results
          if (validation?.warnings?.length > 0) {
            results?.warnings?.push({
              slo: processedSLO?.name,
              warnings: validation?.warnings,
              rowIndex: i + 1
            });
          }

          // Normalize field names and prepare for database
          const normalizedSLO = this.normalizeSLOFields(processedSLO);
          console.log('Normalized SLO data:', normalizedSLO);
          
          // Get current user ID from auth context
          if (!normalizedSLO?.user_id) {
            const { data: { user } } = await supabase?.auth?.getUser();
            if (user?.id) {
              normalizedSLO.user_id = user?.id;
            } else {
              throw new Error('Authentication required: Please log in to import SLOs');
            }
          }
          
          // Use existing sloService.create method with enhanced error handling
          console.log(`Creating SLO: ${normalizedSLO?.name}`);
          const createdSLO = await sloService?.create(normalizedSLO);
          
          console.log(`✅ Successfully created SLO: ${createdSLO?.name} (ID: ${createdSLO?.id})`);
          results?.imported?.push({
            slo: createdSLO?.name,
            id: createdSLO?.id,
            rowIndex: i + 1
          });

        } catch (error) {
          console.error(`❌ Error creating SLO ${sloData?.name || `#${i + 1}`}:`, error);
          
          // Enhanced error message handling
          let errorMessage = error?.message || 'Unknown error occurred';
          
          // Handle specific database constraint violations
          if (error?.message?.includes('slos_metric_query_check')) {
            errorMessage = 'Metric queries cannot be empty for active SLOs';
          } else if (error?.message?.includes('check_warning_greater_than_target')) {
            errorMessage = 'Warning percentage must be greater than or equal to target percentage.';
          } else if (error?.message?.includes('violates not-null constraint')) {
            const field = error?.message?.match(/column "([^"]+)"/)?.[1];
            errorMessage = `Missing required field: ${field} is required and cannot be empty`;
          } else if (error?.code === '23514') {
            errorMessage = 'Database constraint violation: Please check percentage values and required fields.';
          } else if (error?.code === '23502') {
            errorMessage = 'Missing required field: Please ensure all mandatory fields are provided.';
          } else if (error?.code === '23505') {
            errorMessage = 'Duplicate SLO name. SLO names must be unique.';
          }
          
          results?.failed?.push({
            slo: sloData?.name || `SLO #${i + 1}`,
            errors: [errorMessage],
            rowIndex: i + 1,
            originalError: error?.message // Keep original for debugging
          });
        }
      }

      // Final result processing
      const finalResult = {
        success: results?.failed?.length === 0,
        importedCount: results?.imported?.length,
        failedCount: results?.failed?.length,
        warningCount: results?.warnings?.length,
        imported: results?.imported,
        failed: results?.failed,
        warnings: results?.warnings
      };

      console.log(`\n=== Import Summary ===`);
      console.log(`✅ Imported: ${finalResult?.importedCount}`);
      console.log(`❌ Failed: ${finalResult?.failedCount}`);
      console.log(`⚠️ Warnings: ${finalResult?.warningCount}`);
      
      return finalResult;

    } catch (error) {
      console.error('Import process failed:', error);
      return {
        success: false,
        errors: [error?.message || 'Import process failed'],
        importedCount: 0,
        failedCount: 1
      };
    }
  },

  // Enhanced preprocessing with better field handling
  preprocessSLOData(sloData) {
    const processed = { ...sloData };

    // Sanitize metric query to prevent constraint violations
    const metricSource = processed?.metric_source || processed?.metricSource;
    const metricQuery = processed?.metric_query || processed?.metricQuery;
    
    if (metricSource) {
      processed.metric_query = this.sanitizeMetricQuery(metricQuery, metricSource);
    }

    // Ensure status is valid
    if (!processed?.status || !['active', 'inactive', 'draft', 'archived']?.includes(processed?.status)) {
      processed.status = 'active'; // Default status
    }

    // Trim string fields to prevent whitespace issues
    const stringFields = ['name', 'description', 'application', 'author', 'evaluation_window'];
    stringFields?.forEach(field => {
      if (processed?.[field] && typeof processed?.[field] === 'string') {
        processed[field] = processed?.[field]?.trim();
      }
    });

    return processed;
  },

  // Enhanced field normalization with constraint-safe defaults and automatic fixes
  normalizeSLOFields(sloData) {
    const normalized = { ...sloData };

    // Field mappings from various naming conventions to CAMELCASE for sloService compatibility
    const fieldMappings = {
      'warningThreshold': 'warningThreshold',
      'warningPercentage': 'warningThreshold', // Map to warningThreshold 
      'warning_percentage': 'warningThreshold', // CRITICAL: snake_case to camelCase
      'targetPercentage': 'targetPercentage',
      'target_percentage': 'targetPercentage', // CRITICAL: snake_case to camelCase
      'metricSource': 'metricSource',
      'metric_source': 'metricSource', // CRITICAL: snake_case to camelCase
      'metricQuery': 'metricQuery',
      'metric_query': 'metricQuery', // CRITICAL: snake_case to camelCase
      'sloType': 'sloType',
      'slo_type': 'sloType', // CRITICAL: snake_case to camelCase
      'evaluationWindow': 'evaluationWindow',
      'evaluation_window': 'evaluationWindow', // CRITICAL: snake_case to camelCase
      'effectiveDate': 'effectiveDate',
      'effective_date': 'effectiveDate', // CRITICAL: snake_case to camelCase
      'endDate': 'endDate',
      'end_date': 'endDate', // CRITICAL: snake_case to camelCase
      'criticalSlo': 'criticalSlo',
      'critical_slo': 'criticalSlo', // CRITICAL: snake_case to camelCase
      'alertChannels': 'alertChannels',
      'alert_channels': 'alertChannels', // CRITICAL: snake_case to camelCase
      'alertSeverity': 'alertSeverity',
      'alert_severity': 'alertSeverity', // CRITICAL: snake_case to camelCase
      'alertingEnabled': 'alertingEnabled',
      'alerting_enabled': 'alertingEnabled' // CRITICAL: snake_case to camelCase
    };

    // Apply field mappings to ensure camelCase for sloService
    Object.entries(fieldMappings)?.forEach(([oldName, newName]) => {
      if (normalized?.[oldName] !== undefined) {
        normalized[newName] = normalized?.[oldName];
        if (oldName !== newName) {
          delete normalized?.[oldName]; // Remove old snake_case fields
        }
      }
    });

    // 🚨 CRITICAL FIX: ENHANCED metricSource handling - ensure it's camelCase and valid
    const validMetricSources = ['prometheus', 'datadog', 'newrelic', 'grafana', 'cloudwatch', 'stackdriver', 'supabase'];
    
    // Get value from either camelCase or snake_case
    const metricSourceValue = normalized?.metricSource || normalized?.metric_source;
    
    if (
      !metricSourceValue || 
      metricSourceValue === '' || 
      metricSourceValue === null || 
      metricSourceValue === undefined ||
      typeof metricSourceValue !== 'string' ||
      metricSourceValue?.trim() === '' ||
      !validMetricSources?.includes(metricSourceValue?.toString()?.toLowerCase()?.trim())
    ) {
      console.log('⚠️ metricSource was missing/invalid, setting to "prometheus" as default:', metricSourceValue);
      normalized.metricSource = 'prometheus'; // FORCE to valid enum value (camelCase for sloService)
    } else {
      // Normalize to lowercase and validate enum value
      const normalizedMetricSource = metricSourceValue?.toString()?.toLowerCase()?.trim();
      if (validMetricSources?.includes(normalizedMetricSource)) {
        normalized.metricSource = normalizedMetricSource; // Use the valid normalized value (camelCase)
      } else {
        console.log('⚠️ metricSource was invalid enum value, setting to "prometheus":', metricSourceValue);
        normalized.metricSource = 'prometheus'; // Default to prometheus for invalid values
      }
    }

    // Remove snake_case version after processing
    delete normalized?.metric_source;

    // ADDITIONAL SAFETY CHECK: Ensure metricSource is never null after all processing
    if (!normalized?.metricSource || !validMetricSources?.includes(normalized?.metricSource)) {
      console.error('🚨 CRITICAL: metricSource is still invalid after normalization, forcing to "prometheus"');
      normalized.metricSource = 'prometheus';
    }

    // CRITICAL: Ensure metricQuery is constraint-compliant (camelCase for sloService)
    const metricQueryValue = normalized?.metricQuery || normalized?.metric_query;
    if (normalized?.metricSource) {
      normalized.metricQuery = this.sanitizeMetricQuery(metricQueryValue, normalized?.metricSource);
    }
    // Remove snake_case version
    delete normalized?.metric_query;

    // CRITICAL FIX: Auto-provide required percentages with safe defaults (camelCase)
    const targetPercentageValue = normalized?.targetPercentage || normalized?.target_percentage;
    const warningPercentageValue = normalized?.warningThreshold || normalized?.warning_percentage;
    
    let targetPercentage = parseFloat(targetPercentageValue);
    let warningPercentage = parseFloat(warningPercentageValue);

    // Set safe defaults for missing target percentage
    if (isNaN(targetPercentage) || !targetPercentageValue) {
      targetPercentage = 95.0; // Safe default
      normalized.targetPercentage = targetPercentage;
    } else {
      normalized.targetPercentage = targetPercentage;
    }

    // Auto-calculate warning percentage if missing or invalid
    if (isNaN(warningPercentage) || !warningPercentageValue) {
      // Auto-generate warning percentage (target + 2%, capped at 100%)
      warningPercentage = Math.min(targetPercentage + 2.0, 100.0);
      normalized.warningThreshold = warningPercentage;
    } else {
      normalized.warningThreshold = warningPercentage;
    }

    // CRITICAL: Ensure warning >= target constraint (auto-fix violations)
    if (warningPercentage < targetPercentage) {
      // Auto-correct: Set warning to target + 1%, capped at 100%
      normalized.warningThreshold = Math.min(targetPercentage + 1.0, 100.0);
    }

    // Remove snake_case versions after processing
    delete normalized?.target_percentage;
    delete normalized?.warning_percentage;

    // CRITICAL FIX: Handle effectiveDate format conversion and defaults (camelCase)
    const effectiveDateValue = normalized?.effectiveDate || normalized?.effective_date;
    if (effectiveDateValue) {
      // Try to parse and convert various date formats to YYYY-MM-DD
      const dateStr = effectiveDateValue?.toString();
      
      // Handle MM/DD/YYYY format
      if (dateStr?.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
        const [month, day, year] = dateStr?.split('/');
        normalized.effectiveDate = `${year}-${month?.padStart(2, '0')}-${day?.padStart(2, '0')}`;
      }
      // Handle DD/MM/YYYY format  
      else if (dateStr?.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/) && dateStr?.startsWith('2')) {
        const [day, month, year] = dateStr?.split('/');
        normalized.effectiveDate = `${year}-${month?.padStart(2, '0')}-${day?.padStart(2, '0')}`;
      }
      // Handle YYYY/MM/DD format
      else if (dateStr?.match(/^\d{4}\/\d{1,2}\/\d{1,2}$/)) {
        const [year, month, day] = dateStr?.split('/');
        normalized.effectiveDate = `${year}-${month?.padStart(2, '0')}-${day?.padStart(2, '0')}`;
      }
      // Handle ISO date format (extract date part)
      else if (dateStr?.match(/^\d{4}-\d{2}-\d{2}T/)) {
        normalized.effectiveDate = dateStr?.split('T')?.[0];
      }
      // Handle relative dates like "today", "now"
      else if (dateStr?.toLowerCase()?.includes('today') || dateStr?.toLowerCase()?.includes('now')) {
        normalized.effectiveDate = new Date()?.toISOString()?.split('T')?.[0];
      }
      // Handle partial dates or invalid formats
      else if (!dateStr?.match(/^\d{4}-\d{2}-\d{2}$/)) {
        // Use today's date as fallback
        normalized.effectiveDate = new Date()?.toISOString()?.split('T')?.[0];
      } else {
        normalized.effectiveDate = dateStr; // Already in correct format
      }
    } else {
      // Missing effectiveDate - use today
      normalized.effectiveDate = new Date()?.toISOString()?.split('T')?.[0];
    }
    // Remove snake_case version
    delete normalized?.effective_date;

    // CRITICAL FIX: Set default values for required fields with constraint-safe values
    normalized.status = normalized?.status || 'active';
    
    // CRITICAL FIX: ENHANCED sloType handling - ensure camelCase and valid enum
    const sloTypeValue = normalized?.sloType || normalized?.slo_type;
    if (
      !sloTypeValue || 
      sloTypeValue === '' || 
      sloTypeValue === null || 
      sloTypeValue === undefined ||
      typeof sloTypeValue !== 'string' ||
      sloTypeValue?.trim() === ''
    ) {
      console.log('⚠️ sloType was falsy, setting to "simple" as default:', sloTypeValue);
      normalized.sloType = 'simple'; // FORCE to valid enum value (camelCase)
    } else {
      // Normalize and validate enum value
      const normalizedSloType = sloTypeValue?.toString()?.toLowerCase()?.trim();
      if (!['simple', 'composite']?.includes(normalizedSloType)) {
        console.log('⚠️ sloType was invalid enum value, setting to "simple":', sloTypeValue);
        normalized.sloType = 'simple'; // Default to simple for invalid values
      } else {
        normalized.sloType = normalizedSloType; // Use the valid normalized value (camelCase)
      }
    }

    // ADDITIONAL SAFETY CHECK: Ensure sloType is never null after all processing
    if (!normalized?.sloType) {
      console.error('🚨 CRITICAL: sloType is still falsy after normalization, forcing to "simple"');
      normalized.sloType = 'simple';
    }
    
    // Remove snake_case version
    delete normalized?.slo_type;
    
    // Handle other camelCase conversions
    normalized.timezone = normalized?.timezone || 'UTC';
    
    // Handle criticalSlo field (camelCase)
    const criticalSloValue = normalized?.criticalSlo || normalized?.critical_slo;
    normalized.criticalSlo = criticalSloValue || false;
    delete normalized?.critical_slo;
    
    // Handle alertingEnabled field (camelCase)  
    const alertingEnabledValue = normalized?.alertingEnabled || normalized?.alerting_enabled;
    normalized.alertingEnabled = alertingEnabledValue !== false; // Default to true
    delete normalized?.alerting_enabled;

    // Provide default evaluationWindow if missing (camelCase)
    const evaluationWindowValue = normalized?.evaluationWindow || normalized?.evaluation_window;
    if (!evaluationWindowValue) {
      normalized.evaluationWindow = '30d'; // Safe default
    } else {
      normalized.evaluationWindow = evaluationWindowValue;
    }
    delete normalized?.evaluation_window;

    // Provide default author if missing
    if (!normalized?.author) {
      normalized.author = 'Imported User'; // Safe default
    }

    // ENHANCED: Auto-create SLI for simple SLOs if not provided
    // This ensures that every simple SLO gets at least one SLI during bulk upload
    if (normalized?.sloType === 'simple' && (!normalized?.slis || normalized?.slis?.length === 0)) {
      // Create a default SLI for the simple SLO
      const defaultSli = {
        name: `${normalized?.name} - Default SLI`,
        service: normalized?.application || 'Default Service',
        sliUrl: normalized?.sli_url || '/api/health', // Use camelCase
        isCritical: normalized?.criticalSlo || false, // Use camelCase
        callType: 'parallel', // Use camelCase
        sequence: 1,
        status: 'healthy',
        threshold: normalized?.targetPercentage || 95.0,
        weight: 1,
        apiEndpoint: normalized?.sli_url || '/api/health', // Use camelCase
        errorBudgetAllocated: 0, // Use camelCase
        errorBudgetConsumed: 0 // Use camelCase
      };

      normalized.slis = [defaultSli];
      
      console.log(`✅ Auto-created default SLI for simple SLO: ${normalized?.name}`);
    }

    // Handle existing SLIs for composite SLOs or user-provided SLIs (convert to camelCase)
    if (normalized?.slis && Array.isArray(normalized?.slis)) {
      normalized.slis = normalized?.slis?.map((sli, index) => ({
        ...sli,
        name: sli?.name || `SLI ${index + 1}`,
        service: sli?.service || normalized?.application || 'Default Service',
        sliUrl: sli?.sliUrl || sli?.sli_url || sli?.apiEndpoint || '/api/health', // Use camelCase
        isCritical: sli?.isCritical || sli?.is_critical || sli?.critical_sli || false, // Use camelCase
        callType: sli?.callType || sli?.call_type || 'parallel', // Use camelCase
        sequence: sli?.sequence || (index + 1),
        threshold: parseFloat(sli?.threshold) || normalized?.targetPercentage || 95.0,
        weight: parseInt(sli?.weight) || 1,
        apiEndpoint: sli?.apiEndpoint || sli?.api_endpoint || sli?.sliUrl || sli?.sli_url || '/api/health', // Use camelCase
        errorBudgetAllocated: sli?.errorBudgetAllocated || sli?.error_budget_allocated || 0, // Use camelCase
        errorBudgetConsumed: sli?.errorBudgetConsumed || sli?.error_budget_consumed || 0, // Use camelCase
        status: sli?.status || 'healthy'
      }));
    }

    // FINAL SAFETY CHECKS: Log final values to ensure they're valid
    console.log(`✅ Final sloType for "${normalized?.name}": "${normalized?.sloType}"`);
    console.log(`✅ Final metricSource for "${normalized?.name}": "${normalized?.metricSource}"`);

    return normalized;
  },

  // Get validation summary for preview before import
  async validateImportPreview(fileContent, fileType) {
    try {
      let parsed;
      if (fileType === 'csv') {
        parsed = this.parseCSV(fileContent);
      } else {
        parsed = this.parseJSON(fileContent);
      }

      if (parsed?.errors?.length > 0) {
        return {
          success: false,
          parseErrors: parsed?.errors
        };
      }

      const validationResults = parsed?.slos?.map((slo, index) => {
        const processedSLO = this.preprocessSLOData(slo);
        const validation = this.validateSLOData(processedSLO);
        return {
          index: index + 1,
          name: processedSLO?.name || `SLO #${index + 1}`,
          isValid: validation?.isValid,
          errors: validation?.errors,
          warnings: validation?.warnings
        };
      });

      const validCount = validationResults?.filter(r => r?.isValid)?.length;
      const invalidCount = validationResults?.filter(r => !r?.isValid)?.length;
      const warningCount = validationResults?.filter(r => r?.warnings?.length > 0)?.length;

      return {
        success: true,
        totalCount: parsed?.slos?.length,
        validCount,
        invalidCount,
        warningCount,
        results: validationResults
      };

    } catch (error) {
      return {
        success: false,
        parseErrors: [error?.message]
      };
    }
  }
};

export default sloImportService;