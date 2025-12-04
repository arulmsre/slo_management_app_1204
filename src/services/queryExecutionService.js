import { supabase } from '../lib/supabase';

export const queryExecutionService = {
  // Enhanced executeQuery method with better SLI integration and fixed function calls
  async executeQuery(query, options = {}) {
    const {
      timeout = 30000,
      limit = 50,
      validateOnly = false,
      sliData = null
    } = options;

    try {
      if (!query?.trim()) {
        throw new Error('Query cannot be empty');
      }

      console.log('🔄 Executing query with options:', { validateOnly, sliData });

      let result;
      
      if (sliData && Object.keys(sliData)?.length > 0) {
        // Use SLI-enhanced query execution - FIXED: Use new safe function
        console.log('🎯 Using SLI-enhanced query execution');
        
        // Determine metric type from query or use default
        const metricType = this.detectMetricTypeFromQuery(query) || 'availability';
        
        const { data, error } = await supabase?.rpc('execute_sli_enhanced_query', {
          metric_type: metricType,
          sli_data: sliData
        });

        if (error) {
          console.error('❌ SLI-enhanced query execution error:', error);
          throw new Error(`Query execution failed: ${error.message}`);
        }

        result = data?.[0];
        
        return {
          success: result?.success || false,
          data: result?.data || [],
          error: result?.error || null,
          executionTime: result?.execution_time || 0,
          rowCount: Array.isArray(result?.data) ? result?.data?.length : 0,
          enhancedQuery: result?.enhanced_query,
          sliContext: result?.sli_context,
          metadata: {
            queryType: 'SLI_ENHANCED',
            columns: Array.isArray(result?.data) && result?.data?.length > 0 
              ? Object.keys(result?.data?.[0] || {})
              : []
          }
        };
      } else {
        // For direct queries without SLI enhancement, try to route to appropriate safe function
        const metricType = this.detectMetricTypeFromQuery(query);
        
        if (metricType && this.isSupabaseSLOQuery(query)) {
          // Route to safe calculation function
          const { data, error } = await this.executeSafeSupabaseQuery(metricType, query);
          
          if (error) {
            console.error('❌ Safe query execution error:', error);
            return {
              success: false,
              error: error?.message,
              data: [],
              executionTime: 0,
              rowCount: 0
            };
          }

          return {
            success: true,
            data: data || [],
            error: null,
            executionTime: Date.now(),
            rowCount: Array.isArray(data) ? data?.length : 0,
            metadata: {
              queryType: 'SAFE_SUPABASE',
              columns: Array.isArray(data) && data?.length > 0 ? Object.keys(data?.[0] || {}) : []
            }
          };
        } else {
          // For other queries, return validation message
          return {
            success: false,
            error: 'This query type is not supported by the safe execution engine. Please use the predefined SLO calculation functions.',
            data: [],
            executionTime: 0,
            rowCount: 0,
            metadata: {
              queryType: 'UNSUPPORTED',
              suggestion: 'Use metric type selection in the query builder for safe execution'
            }
          };
        }
      }
    } catch (error) {
      console.error('❌ Query execution service error:', error);
      return {
        success: false,
        error: error?.message || 'An unexpected error occurred',
        data: [],
        executionTime: 0,
        rowCount: 0
      };
    }
  },

  // NEW: Safe Supabase query execution method
  async executeSafeSupabaseQuery(metricType, originalQuery) {
    try {
      // Extract parameters from the original query if possible
      let serviceFilter = null;
      let urlFilter = null;
      let timeWindow = 60; // Default 1 hour
      let threshold = 200; // Default threshold

      // Simple parameter extraction from query
      const serviceMatch = originalQuery?.match(/ServiceName[^']*'([^']+)'/i);
      if (serviceMatch) serviceFilter = serviceMatch?.[1];

      const urlMatch = originalQuery?.match(/RequestURL[^']*'([^']+)'/i);
      if (urlMatch) urlFilter = urlMatch?.[1];

      const thresholdMatch = originalQuery?.match(/DurationMs[^0-9]*(\d+)/i);
      if (thresholdMatch) threshold = parseInt(thresholdMatch?.[1]);

      // Route to appropriate safe function
      switch (metricType) {
        case 'availability':
          return await supabase?.rpc('calculate_slo_availability', {
            service_filter: serviceFilter,
            url_filter: urlFilter,
            time_window_minutes: timeWindow
          });

        case 'latency':
          return await supabase?.rpc('calculate_slo_latency', {
            service_filter: serviceFilter,
            url_filter: urlFilter,
            time_window_minutes: timeWindow,
            latency_threshold: threshold
          });

        case 'error_rate':
          return await supabase?.rpc('calculate_slo_error_rate', {
            service_filter: serviceFilter,
            url_filter: urlFilter,
            time_window_minutes: timeWindow
          });

        default:
          throw new Error(`Unsupported metric type: ${metricType}`);
      }
    } catch (error) {
      console.error('❌ Safe Supabase query execution error:', error);
      return { data: null, error };
    }
  },

  // NEW: Detect metric type from query content
  detectMetricTypeFromQuery(query) {
    if (!query) return null;
    
    const lowerQuery = query?.toLowerCase();
    
    if (lowerQuery?.includes('durationms') && lowerQuery?.includes('<=')) {
      return 'latency';
    } else if (lowerQuery?.includes('responsecode') && lowerQuery?.includes('500')) {
      return 'availability';
    } else if (lowerQuery?.includes('responsecode') && lowerQuery?.includes('400')) {
      return 'error_rate';
    } else if (lowerQuery?.includes('availability')) {
      return 'availability';
    } else if (lowerQuery?.includes('latency') || lowerQuery?.includes('response_time')) {
      return 'latency';
    } else if (lowerQuery?.includes('error')) {
      return 'error_rate';
    }
    
    return 'availability'; // Default fallback
  },

  // NEW: Check if query is a Supabase SLO query
  isSupabaseSLOQuery(query) {
    if (!query) return false;
    
    const lowerQuery = query?.toLowerCase();
    return lowerQuery?.includes('dummy_application_logs') || 
           lowerQuery?.includes('slo_percentage') ||
           lowerQuery?.includes('good_events');
  },

  // Enhanced getSampleData method - using new safe function
  async getSampleData() {
    try {
      // Updated to match the corrected function parameter name
      const { data, error } = await supabase?.rpc('get_sample_application_logs', { 
          sample_limit: 5  // Changed from row_limit to sample_limit
        });

      if (error) {
        console.error('Error fetching sample data:', error);
        throw error;
      }

      // Parse the JSONB response
      const sampleData = data?.[0]?.sample_result || [];
      
      return {
        success: true,
        data: Array.isArray(sampleData) ? sampleData : [],
        message: `Retrieved ${Array.isArray(sampleData) ? sampleData?.length : 0} sample records`
      };
    } catch (error) {
      console.error('Sample data fetch failed:', error);
      return {
        success: false,
        data: [],
        error: error?.message || 'Failed to fetch sample data'
      };
    }
  },

  // Enhanced testSampleQuery method - using new safe function
  async testSampleQuery(metricType = 'latency', sliData = null) {
    try {
      console.log('🧪 Testing sample query:', { metricType, sliData });
      
      const { data, error } = await supabase?.rpc('test_slo_query_execution', {
        metric_type: metricType,
        sli_data: sliData
      });

      if (error) {
        console.error('❌ Sample query test error:', error);
        throw new Error(`Sample query test failed: ${error.message}`);
      }

      const testResult = data?.[0];
      
      if (!testResult?.success) {
        return {
          success: false,
          error: testResult?.error || 'Sample query test failed',
          data: []
        };
      }

      const resultData = Array.isArray(testResult?.data) ? testResult?.data : [];
      
      return {
        success: true,
        data: resultData,
        error: null,
        executionTime: testResult?.execution_time || 0,
        rowCount: resultData?.length,
        message: testResult?.message || `Sample ${metricType} SLO calculation results`,
        enhancedQuery: testResult?.enhanced_query,
        sliContext: testResult?.sli_context
      };
    } catch (error) {
      console.error('❌ Sample query test service error:', error);
      return {
        success: false,
        error: error?.message || 'Sample query test failed',
        data: []
      };
    }
  },

  // Enhanced query validation with robust error handling and retry mechanism
  async validateQueryWithSLI(query, sliData) {
    // First, perform client-side basic validation to avoid unnecessary network calls
    const clientValidation = this.validateQuery(query);
    if (!clientValidation?.isValid) {
      return {
        success: false,
        error: clientValidation?.error || 'Client-side validation failed'
      };
    }

    let attempts = 0;
    const maxAttempts = 3;
    const baseDelay = 1000; // 1 second

    while (attempts < maxAttempts) {
      try {
        attempts++;
        console.log(`🎯 Query validation attempt ${attempts}/${maxAttempts}`);

        // Sanitize SLI data to prevent parameter substitution issues
        const sanitizedSliData = this.sanitizeSliData(sliData);
        
        // Check network connectivity before making the request
        if (!navigator.onLine) {
          throw new Error('No network connection available');
        }

        // Call the database function with timeout handling
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller?.abort(), 15000); // 15 second timeout

        try {
          const { data, error } = await supabase?.rpc('validate_slo_query_syntax', {
            query_text: query,
            sli_context: sanitizedSliData
          });

          clearTimeout(timeoutId);

          if (error) {
            console.error('❌ Query validation database error:', error);
            
            // Handle specific error types
            if (error?.message?.includes('fetch')) {
              throw new Error('Network connection failed. Please check your internet connection and try again.');
            } else if (error?.message?.includes('timeout')) {
              throw new Error('Query validation timed out. Please try again.');
            } else if (error?.code === '22P02') {
              throw new Error('Invalid parameter format. Please check your query parameters.');
            }
            
            throw new Error(`Query validation failed: ${error?.message}`);
          }

          const validationResult = data?.[0];
          
          if (!validationResult) {
            throw new Error('No validation result returned from server');
          }
          
          return {
            success: validationResult?.success || false,
            error: validationResult?.success ? null : validationResult?.message,
            enhancedQuery: validationResult?.enhanced_query,
            sliContext: validationResult?.sli_context
          };

        } finally {
          clearTimeout(timeoutId);
        }

      } catch (error) {
        console.error(`❌ Query validation attempt ${attempts} failed:`, error);
        
        // Check if this is a retryable error
        const isRetryableError = 
          error?.message?.includes('fetch') ||
          error?.message?.includes('network') ||
          error?.message?.includes('timeout') ||
          error?.message?.includes('connection') ||
          error?.name === 'AbortError';

        // If not retryable or we've exhausted attempts, return the error
        if (!isRetryableError || attempts >= maxAttempts) {
          return {
            success: false,
            error: this.formatNetworkError(error, attempts),
            fallbackValidation: clientValidation
          };
        }

        // Wait before retrying with exponential backoff
        if (attempts < maxAttempts) {
          const delay = baseDelay * Math.pow(2, attempts - 1);
          console.log(`⏳ Waiting ${delay}ms before retry ${attempts + 1}`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // This should never be reached, but just in case
    return {
      success: false,
      error: 'Maximum retry attempts exceeded',
      fallbackValidation: clientValidation
    };
  },

  // NEW: Sanitize SLI data to prevent parameter injection
  sanitizeSliData(sliData) {
    if (!sliData || typeof sliData !== 'object') {
      return {};
    }

    const sanitized = {};
    
    // Only allow specific known fields and sanitize their values
    const allowedFields = ['service_name', 'sli_url', 'metric_type', 'target_value', 'warning_threshold'];
    
    for (const field of allowedFields) {
      if (sliData?.hasOwnProperty(field) && sliData?.[field] !== null && sliData?.[field] !== undefined) {
        const value = String(sliData?.[field])?.trim();
        
        // Prevent SQL injection by removing dangerous patterns
        if (!/[';"\\\x00-\x1f]/?.test(value) && value?.length > 0 && value?.length < 200) {
          sanitized[field] = value;
        }
      }
    }

    return sanitized;
  },

  // NEW: Format network errors for user-friendly display
  formatNetworkError(error, attemptCount) {
    if (error?.message?.includes('fetch') || error?.name === 'TypeError') {
      return `Network connection failed after ${attemptCount} attempts. Please check your internet connection and refresh the page.`;
    } else if (error?.message?.includes('timeout') || error?.name === 'AbortError') {
      return `Request timed out after ${attemptCount} attempts. The server may be experiencing high load. Please try again later.`;
    } else if (error?.message?.includes('No network connection')) {
      return 'You appear to be offline. Please check your internet connection and try again.';
    } else if (error?.message?.includes('Invalid parameter format')) {
      return 'Query contains invalid parameters. Please check your query syntax and parameter values.';
    }
    
    return error?.message || `Query validation failed after ${attemptCount} attempts. Please try again.`;
  },

  /**
   * Validate query syntax and safety
   * @param {string} query - SQL query to validate
   * @returns {Object} Validation result
   */
  validateQuery(query) {
    if (!query || typeof query !== 'string') {
      return {
        isValid: false,
        error: 'Query is required and must be a string'
      };
    }

    const trimmedQuery = query?.trim();
    
    if (trimmedQuery?.length === 0) {
      return {
        isValid: false,
        error: 'Query cannot be empty'
      };
    }

    // Check for dangerous operations
    const dangerousPatterns = [
      /\b(drop|delete|truncate|alter|create)\s+/i,
      /\binsert\s+into\b/i,
      /\bupdate\s+.*\s+set\b/i,
      /\bgrant\s+/i,
      /\brevoke\s+/i,
      /\b(exec|execute)\s+/i
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern?.test(trimmedQuery)) {
        return {
          isValid: false,
          error: 'Query contains potentially dangerous operations. Only SELECT queries are allowed for validation.'
        };
      }
    }

    // Validate basic SQL syntax
    if (!this.isSelectQuery(trimmedQuery) && !trimmedQuery?.toLowerCase()?.startsWith('with')) {
      return {
        isValid: false,
        error: 'Only SELECT queries and CTEs (WITH clauses) are allowed'
      };
    }

    // Check for required elements in SLO queries
    if (this.isSLOQuery(trimmedQuery)) {
      const sloValidation = this.validateSLOQuery(trimmedQuery);
      if (!sloValidation?.isValid) {
        return sloValidation;
      }
    }

    return {
      isValid: true,
      queryType: this.getQueryType(trimmedQuery)
    };
  },

  /**
   * Check if query is a SELECT statement
   * @param {string} query - SQL query
   * @returns {boolean}
   */
  isSelectQuery(query) {
    const trimmed = query?.trim()?.toLowerCase();
    return trimmed?.startsWith('select') || trimmed?.startsWith('with');
  },

  /**
   * Check if query appears to be an SLO calculation query
   * @param {string} query - SQL query
   * @returns {boolean}
   */
  isSLOQuery(query) {
    const lowerQuery = query?.toLowerCase();
    return lowerQuery?.includes('slo_percentage') || 
           lowerQuery?.includes('good_events') || 
           lowerQuery?.includes('total_events') ||
           lowerQuery?.includes('dummy_application_logs');
  },

  /**
   * Validate SLO-specific query requirements
   * @param {string} query - SQL query
   * @returns {Object} Validation result
   */
  validateSLOQuery(query) {
    const lowerQuery = query?.toLowerCase();

    // Check for required SLO calculation elements
    const requiredElements = [
      { pattern: /count\s*\(\s*\*\s*\)/i, name: 'COUNT(*)' },
      { pattern: /filter\s*\(/i, name: 'FILTER clause' }
    ];

    const missingElements = requiredElements?.filter(element => 
      !element?.pattern?.test(query)
    );

    if (missingElements?.length > 0) {
      return {
        isValid: false,
        error: `SLO query missing required elements: ${missingElements?.map(e => e?.name)?.join(', ')}`
      };
    }

    // Check for proper table reference
    if (!lowerQuery?.includes('dummy_application_logs') && !lowerQuery?.includes('application_logs')) {
      return {
        isValid: false,
        error: 'SLO queries must reference application logs table'
      };
    }

    return { isValid: true };
  },

  /**
   * Get the type of SQL query
   * @param {string} query - SQL query
   * @returns {string} Query type
   */
  getQueryType(query) {
    const trimmed = query?.trim()?.toLowerCase();
    
    if (trimmed?.startsWith('select')) return 'SELECT';
    if (trimmed?.startsWith('with')) return 'CTE';
    if (trimmed?.startsWith('insert')) return 'INSERT';
    if (trimmed?.startsWith('update')) return 'UPDATE';
    if (trimmed?.startsWith('delete')) return 'DELETE';
    
    return 'UNKNOWN';
  },

  /**
   * Extract column information from query results
   * @param {Array} data - Query result data
   * @returns {Array} Column information
   */
  extractColumnInfo(data) {
    if (!Array.isArray(data) || data?.length === 0) {
      return [];
    }

    const firstRow = data?.[0];
    return Object.keys(firstRow)?.map(key => ({
      name: key,
      type: typeof firstRow?.[key],
      sampleValue: firstRow?.[key]
    }));
  },

  /**
   * Format database errors for user display
   * @param {Object} error - Database error object
   * @returns {string} Formatted error message
   */
  formatDatabaseError(error) {
    if (typeof error === 'string') {
      return error;
    }

    if (error?.message) {
      // Handle common PostgreSQL errors
      if (error?.message?.includes('relation') && error?.message?.includes('does not exist')) {
        const tableName = error?.message?.match(/"([^"]+)"/)?.[1];
        return `Table "${tableName}" does not exist. Please check the table name and try again.`;
      }

      if (error?.message?.includes('column') && error?.message?.includes('does not exist')) {
        const columnName = error?.message?.match(/"([^"]+)"/)?.[1];
        return `Column "${columnName}" does not exist. Please check the column name and try again.`;
      }

      if (error?.message?.includes('syntax error')) {
        return 'SQL syntax error. Please check your query syntax and try again.';
      }

      if (error?.message?.includes('permission denied')) {
        return 'Permission denied. You do not have permission to access this data.';
      }

      return error?.message;
    }

    if (error?.details) {
      return error?.details;
    }

    return 'An unknown database error occurred';
  },

  /**
   * Explain query execution plan (for advanced users)
   * @param {string} query - SQL query to explain
   * @returns {Object} Query execution plan
   */
  async explainQuery(query) {
    if (!this.isSelectQuery(query)) {
      return {
        success: false,
        error: 'EXPLAIN only works with SELECT queries'
      };
    }

    const explainQuery = `EXPLAIN ANALYZE ${query}`;
    
    return await this.executeQuery(explainQuery, {
      timeout: 15000
    });
  }
};

export default queryExecutionService;