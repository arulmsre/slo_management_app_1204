/**
 * Prometheus Query Builder for SLO Management
 * Dynamically creates PromQL queries based on user inputs and SLO types
 */

export class PrometheusQueryBuilder {
  
  /**
   * Build a Prometheus query based on SLO type and user inputs
   * @param {Object} config - Configuration object
   * @param {string} config.sloType - Type of SLO ('Latency', 'Availability', 'Error Rate', 'Throughput')
   * @param {string} config.application - Application name
   * @param {string} config.uri - URI path
   * @param {string|number} config.qualifier - Threshold value or qualifier
   * @param {string} config.evaluationWindow - Time window (e.g., '5m', '1h')
   * @param {Object} config.options - Additional options
   * @returns {string} Generated PromQL query
   */
  static buildQuery(config) {
    const {
      sloType,
      application,
      uri,
      qualifier,
      evaluationWindow = '5m',
      options = {}
    } = config;

    if (!sloType || !application) {
      throw new Error('SLO type and application are required');
    }

    switch (sloType?.toLowerCase()) {
      case 'latency':
        return this.buildLatencyQuery(config);
      case 'availability':
        return this.buildAvailabilityQuery(config);
      case 'error rate': case'error_rate':
        return this.buildErrorRateQuery(config);
      case 'throughput':
        return this.buildThroughputQuery(config);
      case 'composite':
        return this.buildCompositeQuery(config);
      default:
        throw new Error(`Unsupported SLO type: ${sloType}`);
    }
  }

  /**
   * Build latency-based SLO query
   */
  static buildLatencyQuery({ application, uri, qualifier, evaluationWindow = '5m', options = {} }) {
    const thresholdMs = qualifier ? parseFloat(qualifier) / 1000 : 0.1; // Convert ms to seconds
    const statusFilter = options?.successStatusCodes || '200';
    const method = options?.httpMethod || 'GET';
    
    // Base labels for filtering
    const baseLabels = this.buildBaseLabels({ application, uri, method, statusFilter });
    
    // For Spring Boot Actuator metrics (common pattern)
    if (options?.metricType === 'spring_boot' || application?.includes('spring') || application?.includes('petclinic')) {
      return `(
  sum(rate(http_server_requests_seconds_bucket{
    ${baseLabels},
    le="${thresholdMs}"
  }[${evaluationWindow}])) 
  / 
  sum(rate(http_server_requests_seconds_count{
    ${baseLabels}
  }[${evaluationWindow}]))
) * 100`;
    }
    
    // Generic histogram-based latency query
    return `(
  sum(rate(http_request_duration_seconds_bucket{
    ${baseLabels},
    le="${thresholdMs}"
  }[${evaluationWindow}])) 
  / 
  sum(rate(http_request_duration_seconds_count{
    ${baseLabels}
  }[${evaluationWindow}]))
) * 100`;
  }

  /**
   * Build availability-based SLO query
   */
  static buildAvailabilityQuery({ application, uri, qualifier, evaluationWindow = '5m', options = {} }) {
    const targetPercentage = qualifier ? parseFloat(qualifier) : 99.9;
    const successStatusCodes = options?.successStatusCodes || '2..';
    const method = options?.httpMethod || 'GET';
    
    const baseLabels = this.buildBaseLabels({ application, uri, method });
    
    return `(
  sum(rate(http_requests_total{
    ${baseLabels},
    status=~"${successStatusCodes}"
  }[${evaluationWindow}])) 
  / 
  sum(rate(http_requests_total{
    ${baseLabels}
  }[${evaluationWindow}]))
) * 100`;
  }

  /**
   * Build error rate-based SLO query
   */
  static buildErrorRateQuery({ application, uri, qualifier, evaluationWindow = '5m', options = {} }) {
    const errorThreshold = qualifier ? parseFloat(qualifier) : 1.0;
    const errorStatusCodes = options?.errorStatusCodes || '5..';
    const method = options?.httpMethod || 'GET';
    
    const baseLabels = this.buildBaseLabels({ application, uri, method });
    
    return `(
  sum(rate(http_requests_total{
    ${baseLabels},
    status=~"${errorStatusCodes}"
  }[${evaluationWindow}])) 
  / 
  sum(rate(http_requests_total{
    ${baseLabels}
  }[${evaluationWindow}]))
) * 100`;
  }

  /**
   * Build throughput-based SLO query
   */
  static buildThroughputQuery({ application, uri, qualifier, evaluationWindow = '5m', options = {} }) {
    const targetRPS = qualifier ? parseFloat(qualifier) : 100;
    const method = options?.httpMethod || 'GET';
    
    const baseLabels = this.buildBaseLabels({ application, uri, method });
    
    return `sum(rate(http_requests_total{
  ${baseLabels}
}[${evaluationWindow}]))`;
  }

  /**
   * Build composite SLO query (combination of multiple metrics)
   */
  static buildCompositeQuery({ application, uri, qualifier, evaluationWindow = '5m', options = {} }) {
    const components = options?.components || ['latency', 'availability'];
    const queries = [];
    
    components?.forEach(component => {
      try {
        const query = this.buildQuery({
          sloType: component,
          application,
          uri,
          qualifier,
          evaluationWindow,
          options
        });
        queries?.push(`(${query})`);
      } catch (error) {
        console.warn(`Failed to build ${component} query:`, error?.message);
      }
    });
    
    if (queries?.length === 0) {
      throw new Error('No valid queries could be built for composite SLO');
    }
    
    // Return minimum of all component queries (strictest requirement)
    return queries?.length === 1 ? queries?.[0] : `min(${queries?.join(', ')})`;
  }

  /**
   * Build base labels for Prometheus queries
   */
  static buildBaseLabels({ application, uri, method, statusFilter }) {
    const labels = [];
    
    if (application) {
      labels?.push(`application="${application}"`);
    }
    
    if (uri) {
      // Handle parameterized URIs
      const cleanUri = uri?.includes('{') ? uri : uri;
      labels?.push(`uri="${cleanUri}"`);
    }
    
    if (method) {
      labels?.push(`method="${method?.toUpperCase()}"`);
    }
    
    if (statusFilter && !statusFilter?.includes('..')) {
      labels?.push(`status="${statusFilter}"`);
    }
    
    return labels?.join(', ');
  }

  /**
   * Validate query configuration
   */
  static validateConfig(config) {
    const { sloType, application } = config;
    
    if (!sloType) {
      return { valid: false, error: 'SLO type is required' };
    }
    
    if (!application) {
      return { valid: false, error: 'Application name is required' };
    }
    
    const supportedTypes = ['latency', 'availability', 'error rate', 'error_rate', 'throughput', 'composite'];
    if (!supportedTypes?.includes(sloType?.toLowerCase())) {
      return { valid: false, error: `Unsupported SLO type: ${sloType}` };
    }
    
    return { valid: true };
  }

  /**
   * Get query templates for different SLO types
   */
  static getQueryTemplates() {
    return {
      latency: {
        name: 'Latency SLO',
        description: 'Percentage of requests below latency threshold',
        requiredFields: ['application', 'qualifier'],
        optionalFields: ['uri', 'method', 'evaluationWindow'],
        example: 'Requests under 100ms: 95% target'
      },
      availability: {
        name: 'Availability SLO',
        description: 'Percentage of successful requests',
        requiredFields: ['application'],
        optionalFields: ['uri', 'method', 'successStatusCodes'],
        example: 'Successful requests: 99.9% target'
      },
      'error_rate': {
        name: 'Error Rate SLO',
        description: 'Percentage of requests with errors',
        requiredFields: ['application'],
        optionalFields: ['uri', 'method', 'errorStatusCodes'],
        example: 'Error rate below: 1% target'
      },
      throughput: {
        name: 'Throughput SLO',
        description: 'Requests per second rate',
        requiredFields: ['application', 'qualifier'],
        optionalFields: ['uri', 'method'],
        example: 'Minimum RPS: 100 requests/second'
      },
      composite: {
        name: 'Composite SLO',
        description: 'Combination of multiple SLO metrics',
        requiredFields: ['application'],
        optionalFields: ['uri', 'components'],
        example: 'Combined latency + availability SLO'
      }
    };
  }

  /**
   * Generate query explanation for UI display
   */
  static explainQuery(config) {
    const { sloType, application, uri, qualifier } = config;
    
    switch (sloType?.toLowerCase()) {
      case 'latency':
        return `This query measures the percentage of ${application}${uri ? ` ${uri}` : ''} requests that complete within ${qualifier}ms. A higher percentage indicates better performance.`;
      
      case 'availability':
        return `This query calculates the percentage of successful requests for ${application}${uri ? ` ${uri}` : ''}. It measures the ratio of 2xx status codes to total requests.`;
      
      case 'error rate': case'error_rate':
        return `This query measures the percentage of failed requests for ${application}${uri ? ` ${uri}` : ''}. It calculates the ratio of 5xx status codes to total requests.`;
      
      case 'throughput':
        return `This query measures the request rate (requests per second) for ${application}${uri ? ` ${uri}` : ''}. It shows the volume of traffic being handled.`;
      
      case 'composite':
        return `This composite query combines multiple SLO metrics for ${application}${uri ? ` ${uri}` : ''} to provide an overall service reliability score.`;
      
      default:
        return `Custom SLO query for ${application}${uri ? ` ${uri}` : ''}.`;
    }
  }
}

export default PrometheusQueryBuilder;