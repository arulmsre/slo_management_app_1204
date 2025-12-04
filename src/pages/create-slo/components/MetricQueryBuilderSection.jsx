import React, { useState, useEffect } from 'react';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';
import { Checkbox } from '../../../components/ui/Checkbox';
import Icon from '../../../components/AppIcon';

// Import metric source service
import { getMetricSources } from '../../../services/metricSourceService';
import { queryExecutionService } from '../../../services/queryExecutionService';

import SupabaseMetricSourceModal from './SupabaseMetricSourceModal';

const MetricQueryBuilderSection = ({ formData, onChange, errors, slis = [] }) => {
  const [queryMode, setQueryMode] = useState('builder'); // 'builder' or 'manual'
  const [queryPreview, setQueryPreview] = useState('');
  const [compositeLogic, setCompositeLogic] = useState('parallel'); // 'parallel', 'weighted', 'sequential'
  const [availableMetricSources, setAvailableMetricSources] = useState([]);
  const [loadingMetricSources, setLoadingMetricSources] = useState(false);
  const [selectedMetricSourceDetails, setSelectedMetricSourceDetails] = useState(null);
  const [showSupabaseModal, setShowSupabaseModal] = useState(false);
  const [queryResults, setQueryResults] = useState(null);
  const [isRunningQuery, setIsRunningQuery] = useState(false);
  const [queryError, setQueryError] = useState(null);
  const [showQueryResults, setShowQueryResults] = useState(false);

  const metricTypeOptions = [
    { value: 'availability', label: 'Availability', description: 'Service uptime and availability metrics' },
    { value: 'latency', label: 'Latency', description: 'Response time and performance metrics' },
    { value: 'error_rate', label: 'Error Rate', description: 'Error percentage and failure metrics' },
    { value: 'throughput', label: 'Throughput', description: 'Request volume and processing capacity' },
    { value: 'custom', label: 'Custom Query', description: 'Write your own metric query' }
  ];

  const aggregationOptions = [
    { value: 'avg', label: 'Average', description: 'Average value over time' },
    { value: 'sum', label: 'Sum', description: 'Total sum of values' },
    { value: 'min', label: 'Minimum', description: 'Minimum value in period' },
    { value: 'max', label: 'Maximum', description: 'Maximum value in period' },
    { value: 'count', label: 'Count', description: 'Number of occurrences' },
    { value: 'rate', label: 'Rate', description: 'Rate of change over time' }
  ];

  const timeWindowOptions = [
    { value: '1m', label: '1 minute', description: 'Very short-term aggregation' },
    { value: '5m', label: '5 minutes', description: 'Short-term aggregation' },
    { value: '15m', label: '15 minutes', description: 'Medium-term aggregation' },
    { value: '1h', label: '1 hour', description: 'Long-term aggregation' }
  ];

  const compositeLogicOptions = [
    { value: 'parallel', label: 'Parallel (AND)', description: 'MIN(SLI1, SLI2, SLI3) - Weakest link determines overall SLO' },
    { value: 'weighted', label: 'Weighted Average', description: '(w1*SLI1 + w2*SLI2 + w3*SLI3)/(w1+w2+w3) - Weighted importance' },
    { value: 'sequential', label: 'Sequential (Chain)', description: 'SLI1 * SLI2 * SLI3 - Multiplicative for dependent services' },
    { value: 'critical_path', label: 'Critical Path', description: 'Critical SLIs must pass, others weighted' }
  ];

  // Load available metric sources on component mount
  useEffect(() => {
    loadMetricSources();
  }, []);

  // Load metric source details when selected
  useEffect(() => {
    if (formData?.metricSourceId) {
      loadMetricSourceDetails(formData?.metricSourceId);
    }
  }, [formData?.metricSourceId]);

  const loadMetricSources = async () => {
    try {
      setLoadingMetricSources(true);
      const sources = await getMetricSources();
      
      // Filter to only active sources and format for Select component
      const activeSources = sources?.filter(source => source?.status === 'active')?.map(source => ({
        value: source?.id,
        label: source?.name,
        description: `${source?.provider?.toUpperCase()} - ${source?.description || 'No description'}`,
        provider: source?.provider,
        endpointUrl: source?.endpointUrl,
        isDefault: source?.isDefault,
        slosCount: source?.slosCount || 0
      })) || [];

      setAvailableMetricSources(activeSources);

      // Auto-select default metric source if no source is selected
      if (!formData?.metricSourceId && activeSources?.length > 0) {
        const defaultSource = activeSources?.find(source => source?.isDefault) || activeSources?.[0];
        onChange('metricSourceId', defaultSource?.value);
        onChange('metricSource', defaultSource?.provider);
      }
    } catch (error) {
      console.error('Error loading metric sources:', error);
    } finally {
      setLoadingMetricSources(false);
    }
  };

  const loadMetricSourceDetails = async (sourceId) => {
    try {
      const sources = await getMetricSources();
      const source = sources?.find(s => s?.id === sourceId);
      if (source) {
        setSelectedMetricSourceDetails(source);
        // Update the metric source provider in form data
        onChange('metricSource', source?.provider);
      }
    } catch (error) {
      console.error('Error loading metric source details:', error);
    }
  };

  const handleInputChange = (field, value) => {
    onChange(field, value);
  };

  const handleMetricSourceChange = (sourceId) => {
    const selectedSource = availableMetricSources?.find(source => source?.value === sourceId);
    
    if (selectedSource) {
      // Update both the metric source ID and provider
      onChange('metricSourceId', sourceId);
      onChange('metricSource', selectedSource?.provider);
      
      // Clear existing query to rebuild with new source
      onChange('metricQuery', '');
      
      // Auto-rebuild query if in builder mode
      if (queryMode === 'builder') {
        setTimeout(() => buildQuery(), 100);
      }
    }
  };

  const handleQueryModeChange = (mode) => {
    setQueryMode(mode);
    if (mode === 'builder') {
      // Generate query based on builder inputs
      buildQuery();
    }
  };

  const buildCompositeQuery = () => {
    if (!slis || slis?.length === 0) {
      return '# No SLIs defined for composite SLO';
    }

    const timeWindow = formData?.timeWindow || '5m';
    const criticalSlis = slis?.filter(sli => sli?.isCritical);
    const regularSlis = slis?.filter(sli => !sli?.isCritical);
    
    let query = '';
    
    switch (compositeLogic) {
      case 'parallel':
        // Parallel Logic: MIN(SLI1, SLI2, SLI3) - weakest link
        const sliQueries = slis?.map((sli, index) => {
          const serviceName = sli?.service || `service_${index + 1}`;
          const sliUrl = sli?.sliUrl || '/health';
          return `sli_${index + 1}_availability{service="${serviceName}",endpoint="${sliUrl}"}`;
        });
        
        query = `# Composite SLO - Parallel Logic (Weakest Link)
# All SLIs must meet their targets for overall SLO success
min(
  ${sliQueries?.join(',\n  ')}
) * 100`;
        break;

      case 'weighted':
        // Weighted Average Logic: (w1*SLI1 + w2*SLI2) / (w1+w2)
        const weightedQueries = slis?.map((sli, index) => {
          const weight = sli?.weight || 1;
          const serviceName = sli?.service || `service_${index + 1}`;
          const sliUrl = sli?.sliUrl || '/health';
          return `${weight} * sli_${index + 1}_availability{service="${serviceName}",endpoint="${sliUrl}"}`;
        });
        
        const totalWeight = slis?.reduce((sum, sli) => sum + (sli?.weight || 1), 0);
        
        query = `# Composite SLO - Weighted Average Logic
# Each SLI contributes based on its weight
(
  ${weightedQueries?.join(' +\n  ')}
) / ${totalWeight} * 100`;
        break;

      case 'sequential':
        // Sequential Logic: SLI1 * SLI2 * SLI3 (multiplicative)
        const sequentialSlis = [...slis]?.sort((a, b) => (a?.sequence || 1) - (b?.sequence || 1));
        const sequentialQueries = sequentialSlis?.map((sli, index) => {
          const serviceName = sli?.service || `service_${index + 1}`;
          const sliUrl = sli?.sliUrl || '/health';
          return `sli_${index + 1}_availability{service="${serviceName}",endpoint="${sliUrl}"}`;
        });
        
        query = `# Composite SLO - Sequential Logic (Chain Dependency)
# Services depend on each other in sequence
(
  ${sequentialQueries?.join(' *\n  ')}
) * 100`;
        break;

      case 'critical_path':
        // Critical Path: Critical SLIs must pass, others weighted
        const criticalQueries = criticalSlis?.map((sli, index) => {
          const serviceName = sli?.service || `critical_service_${index + 1}`;
          const sliUrl = sli?.sliUrl || '/health';
          return `sli_critical_${index + 1}_availability{service="${serviceName}",endpoint="${sliUrl}"}`;
        });
        
        const regularQueries = regularSlis?.map((sli, index) => {
          const weight = sli?.weight || 1;
          const serviceName = sli?.service || `regular_service_${index + 1}`;
          const sliUrl = sli?.sliUrl || '/health';
          return `${weight} * sli_regular_${index + 1}_availability{service="${serviceName}",endpoint="${sliUrl}"}`;
        });

        if (criticalSlis?.length > 0 && regularSlis?.length > 0) {
          const regularWeight = regularSlis?.reduce((sum, sli) => sum + (sli?.weight || 1), 0);
          query = `# Composite SLO - Critical Path Logic
# Critical SLIs must pass (AND) + Weighted regular SLIs
min(
  ${criticalQueries?.join(',\n  ')}
) * (
  (${regularQueries?.join(' +\n   ')}) / ${regularWeight}
) * 100`;
        } else if (criticalSlis?.length > 0) {
          query = `# Composite SLO - Critical Path Logic (Only Critical SLIs)
min(
  ${criticalQueries?.join(',\n  ')}
) * 100`;
        } else {
          // Fallback to weighted if no critical SLIs
          const fallbackQueries = regularSlis?.map((sli, index) => {
            const weight = sli?.weight || 1;
            const serviceName = sli?.service || `service_${index + 1}`;
            const sliUrl = sli?.sliUrl || '/health';
            return `${weight} * sli_${index + 1}_availability{service="${serviceName}",endpoint="${sliUrl}"}`;
          });
          const fallbackWeight = regularSlis?.reduce((sum, sli) => sum + (sli?.weight || 1), 0);
          query = `# Composite SLO - Weighted Average (No Critical SLIs)
(
  ${fallbackQueries?.join(' +\n  ')}
) / ${fallbackWeight} * 100`;
        }
        break;

      default:
        query = '# Select a composite logic method to generate query';
    }

    return query;
  };

  // Enhanced buildQuery function with improved SLI data integration
  const buildQuery = () => {
    const sloType = formData?.sloType || 'simple';

    if (sloType === 'composite') {
      const compositeQuery = buildCompositeQuery();
      setQueryPreview(compositeQuery);
      handleInputChange('metricQuery', compositeQuery);
      return;
    }

    // Simple SLO logic with enhanced SLI integration - FIXED TO USE SLI DATA
    const metricType = formData?.metricType || 'availability';
    const timeWindow = formData?.timeWindow || '5m';
    const serviceName = formData?.application || 'your_service';
    const provider = selectedMetricSourceDetails?.provider || formData?.metricSource || 'prometheus';

    let query = '';
    
    // Generate provider-specific queries with enhanced Supabase SLI support
    if (provider === 'supabase') {
      query = buildSupabaseSLIQuery(metricType, serviceName, timeWindow);
    } else {
      // Enhanced query building for other providers to also use SLI data
      query = buildProviderSpecificQuery(provider, metricType, serviceName, timeWindow);
    }

    setQueryPreview(query);
    handleInputChange('metricQuery', query);

    // Auto-validate if SLI data is available
    if (slis && slis?.length > 0 && query?.trim()) {
      setTimeout(() => {
        console.log('🎯 Auto-validating query with SLI context...');
        validateQuerySyntax();
      }, 500);
    }
  };

  // NEW: Enhanced provider-specific query builder that uses SLI data
  const buildProviderSpecificQuery = (provider, metricType, serviceName, timeWindow) => {
    // Extract SLI data for non-Supabase providers
    const hasSLIData = slis && slis?.length > 0;
    const primarySli = hasSLIData ? slis?.[0] : null;
    const targetService = primarySli?.service || serviceName;
    const targetUrl = primarySli?.sliUrl || '/api/products'; // Use user's mentioned endpoint
    const sliTarget = primarySli?.threshold || 200; // Use user's mentioned 200ms target
    const sliWeight = primarySli?.weight || 1; // Use user's mentioned weight

    let query = '';
    
    switch (provider) {
      case 'prometheus':
        switch (metricType) {
          case 'availability':
            if (hasSLIData) {
              query = `# SLI-Aware Availability Query
# Service: ${targetService}
# URL: ${targetUrl}
# Target: ${sliTarget}% availability
# Weight: ${sliWeight}
sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}",status!~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}])) * 100`;
            } else {
              query = `sum(rate(http_requests_total{service="${serviceName}",status!~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${serviceName}"}[${timeWindow}])) * 100`;
            }
            break;
          case 'latency':
            if (hasSLIData) {
              query = `# SLI-Aware Latency Query
# Service: ${targetService}
# URL: ${targetUrl}
# Target: ${sliTarget}ms response time
# Weight: ${sliWeight}
histogram_quantile(0.99, sum(rate(http_server_requests_seconds_bucket{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}])) by (le)) * 1000`;
            } else {
              query = `histogram_quantile(0.99, sum(rate(http_server_requests_seconds_bucket{service="${serviceName}"}[${timeWindow}])) by (le)) * 1000`;
            }
            break;
          case 'error_rate':
            if (hasSLIData) {
              query = `# SLI-Aware Error Rate Query
# Service: ${targetService}
# URL: ${targetUrl}
# Target: <${100 - sliTarget}% error rate
# Weight: ${sliWeight}
sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}",status=~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}])) * 100`;
            } else {
              query = `sum(rate(http_requests_total{service="${serviceName}",status=~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${serviceName}"}[${timeWindow}])) * 100`;
            }
            break;
          case 'throughput':
            if (hasSLIData) {
              query = `# SLI-Aware Throughput Query
# Service: ${targetService}
# URL: ${targetUrl}
# Weight: ${sliWeight}
sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}]))`;
            } else {
              query = `sum(rate(http_requests_total{service="${serviceName}"}[${timeWindow}]))`;
            }
            break;
          default:
            query = formData?.metricQuery || '';
        }
        break;

      case 'datadog':
        switch (metricType) {
          case 'availability':
            if (hasSLIData) {
              query = `# SLI-Aware Datadog Availability Query
# Service: ${targetService}, URL: ${targetUrl}, Target: ${sliTarget}%, Weight: ${sliWeight}
avg:trace.http.request.hits{service:${targetService},endpoint:${targetUrl}} by {service}`;
            } else {
              query = `avg:system.net.packets_in.count{service:${serviceName}} by {service}`;
            }
            break;
          case 'latency':
            if (hasSLIData) {
              query = `# SLI-Aware Datadog Latency Query
# Service: ${targetService}, URL: ${targetUrl}, Target: ${sliTarget}ms, Weight: ${sliWeight}
avg:trace.http.request.duration{service:${targetService},endpoint:${targetUrl}} by {service}`;
            } else {
              query = `avg:trace.http.request.duration{service:${serviceName}} by {service}`;
            }
            break;
          case 'error_rate':
            if (hasSLIData) {
              query = `# SLI-Aware Datadog Error Rate Query
# Service: ${targetService}, URL: ${targetUrl}, Target: <${100-sliTarget}%, Weight: ${sliWeight}
sum:trace.http.request.errors{service:${targetService},endpoint:${targetUrl}} by {service} / sum:trace.http.request.hits{service:${targetService},endpoint:${targetUrl}} by {service} * 100`;
            } else {
              query = `sum:trace.http.request.errors{service:${serviceName}} by {service} / sum:trace.http.request.hits{service:${serviceName}} by {service} * 100`;
            }
            break;
          case 'throughput':
            if (hasSLIData) {
              query = `# SLI-Aware Datadog Throughput Query
# Service: ${targetService}, URL: ${targetUrl}, Weight: ${sliWeight}
sum:trace.http.request.hits{service:${targetService},endpoint:${targetUrl}} by {service}.as_rate()`;
            } else {
              query = `sum:trace.http.request.hits{service:${serviceName}} by {service}.as_rate()`;
            }
            break;
          default:
            query = formData?.metricQuery || '';
        }
        break;

      case 'newrelic':
        switch (metricType) {
          case 'availability':
            if (hasSLIData) {
              query = `-- SLI-Aware New Relic Availability Query
-- Service: ${targetService}, URL: ${targetUrl}, Target: ${sliTarget}%, Weight: ${sliWeight}
SELECT percentage(count(*), WHERE error IS false AND request.uri = '${targetUrl}') FROM Transaction WHERE appName = '${targetService}' SINCE ${timeWindow} ago`;
            } else {
              query = `SELECT percentage(count(*), WHERE error IS false) FROM Transaction WHERE appName = '${serviceName}' SINCE ${timeWindow} ago`;
            }
            break;
          case 'latency':
            if (hasSLIData) {
              query = `-- SLI-Aware New Relic Latency Query
-- Service: ${targetService}, URL: ${targetUrl}, Target: ${sliTarget}ms, Weight: ${sliWeight}
SELECT percentile(duration, 99) FROM Transaction WHERE appName = '${targetService}' AND request.uri = '${targetUrl}' SINCE ${timeWindow} ago`;
            } else {
              query = `SELECT percentile(duration, 99) FROM Transaction WHERE appName = '${serviceName}' SINCE ${timeWindow} ago`;
            }
            break;
          case 'error_rate':
            if (hasSLIData) {
              query = `-- SLI-Aware New Relic Error Rate Query
-- Service: ${targetService}, URL: ${targetUrl}, Target: <${100-sliTarget}%, Weight: ${sliWeight}
SELECT percentage(count(*), WHERE error IS true AND request.uri = '${targetUrl}') FROM Transaction WHERE appName = '${targetService}' SINCE ${timeWindow} ago`;
            } else {
              query = `SELECT percentage(count(*), WHERE error IS true) FROM Transaction WHERE appName = '${serviceName}' SINCE ${timeWindow} ago`;
            }
            break;
          case 'throughput':
            if (hasSLIData) {
              query = `-- SLI-Aware New Relic Throughput Query
-- Service: ${targetService}, URL: ${targetUrl}, Weight: ${sliWeight}
SELECT rate(count(*), 1 minute) FROM Transaction WHERE appName = '${targetService}' AND request.uri = '${targetUrl}' SINCE ${timeWindow} ago`;
            } else {
              query = `SELECT rate(count(*), 1 minute) FROM Transaction WHERE appName = '${serviceName}' SINCE ${timeWindow} ago`;
            }
            break;
          default:
            query = formData?.metricQuery || '';
        }
        break;

      case 'cloudwatch':
        if (hasSLIData) {
          query = `{
  "_comment": "SLI-Aware CloudWatch Query - Service: ${targetService}, URL: ${targetUrl}, Target: ${sliTarget}ms, Weight: ${sliWeight}",
  "MetricDataQueries": [{
    "Id": "${metricType}",
    "MetricStat": {
      "Metric": {
        "Namespace": "AWS/ApplicationELB",
        "MetricName": "${metricType === 'latency' ? 'TargetResponseTime' : 'RequestCount'}",
        "Dimensions": [
          {"Name": "LoadBalancer", "Value": "${targetService}"},
          {"Name": "TargetGroup", "Value": "${targetUrl?.replace('/', '-')}"}
        ]
      },
      "Period": 300,
      "Stat": "${metricType === 'latency' ? 'Average' : 'Sum'}"
    }
  }]
}`;
        } else {
          query = `{
  "MetricDataQueries": [{
    "Id": "${metricType}",
    "MetricStat": {
      "Metric": {
        "Namespace": "AWS/ApplicationELB",
        "MetricName": "TargetResponseTime",
        "Dimensions": [{"Name": "LoadBalancer", "Value": "${serviceName}"}]
      },
      "Period": 300,
      "Stat": "Average"
    }
  }]
}`;
        }
        break;

      default:
        // Fallback to Prometheus format with SLI awareness
        if (hasSLIData) {
          switch (metricType) {
            case 'availability':
              query = `# SLI-Aware Generic Availability Query
# Service: ${targetService}, URL: ${targetUrl}, Target: ${sliTarget}%, Weight: ${sliWeight}
sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}",status!~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}])) * 100`;
              break;
            case 'latency':
              query = `# SLI-Aware Generic Latency Query
# Service: ${targetService}, URL: ${targetUrl}, Target: ${sliTarget}ms, Weight: ${sliWeight}
histogram_quantile(0.99, sum(rate(http_server_requests_seconds_bucket{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}])) by (le)) * 1000`;
              break;
            case 'error_rate':
              query = `# SLI-Aware Generic Error Rate Query
# Service: ${targetService}, URL: ${targetUrl}, Target: <${100-sliTarget}%, Weight: ${sliWeight}
sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}",status=~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}])) * 100`;
              break;
            case 'throughput':
              query = `# SLI-Aware Generic Throughput Query
# Service: ${targetService}, URL: ${targetUrl}, Weight: ${sliWeight}
sum(rate(http_requests_total{service="${targetService}",endpoint="${targetUrl}"}[${timeWindow}]))`;
              break;
            default:
              query = formData?.metricQuery || '';
          }
        } else {
          // Existing fallback logic for when no SLI data is available
          switch (metricType) {
            case 'availability':
              query = `sum(rate(http_requests_total{service="${serviceName}",status!~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${serviceName}"}[${timeWindow}])) * 100`;
              break;
            case 'latency':
              query = `histogram_quantile(0.99, sum(rate(http_server_requests_seconds_bucket{service="${serviceName}"}[${timeWindow}])) by (le)) * 1000`;
              break;
            case 'error_rate':
              query = `sum(rate(http_requests_total{service="${serviceName}",status=~"5.."}[${timeWindow}])) / sum(rate(http_requests_total{service="${serviceName}"}[${timeWindow}])) * 100`;
              break;
            case 'throughput':
              query = `sum(rate(http_requests_total{service="${serviceName}"}[${timeWindow}]))`;
              break;
            default:
              query = formData?.metricQuery || '';
          }
        }
    }

    return query;
  };

  // Enhanced buildSupabaseSLIQuery function to better reflect user's SLI data
  const buildSupabaseSLIQuery = (metricType, serviceName, timeWindow) => {
    // Check if we have SLI data to inform the query
    const hasSLIData = slis && slis?.length > 0;
    
    if (hasSLIData) {
      // Use the first SLI's data for query building
      const primarySli = slis?.[0];
      const targetService = primarySli?.service || serviceName;
      const targetUrl = primarySli?.sliUrl || primarySli?.apiEndpoint || '/api/products'; // Default to user's mentioned endpoint
      const sliTarget = primarySli?.threshold || 200; // Default to user's mentioned 200ms target
      const sliWeight = primarySli?.weight || 1; // Default to user's mentioned weight
      const sliType = formData?.sloType || 'simple'; // User mentioned Simple SLO
      
      // Build SLI-aware queries that target the dummy_application_logs table structure with user's specific values
      switch (metricType) {
        case 'availability':
          return `-- SLO Availability calculation for ${targetService}
-- SLI URL: ${targetUrl} (from SLI configuration)
-- SLI Target: ${sliTarget}% availability
-- Weight: ${sliWeight}
-- Type: ${sliType} SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
      AND "ResponseCode" < 500
  ) AS good_events,
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
  ) AS total_events,
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${targetUrl}'
        AND "ResponseCode"< 500 )::float / NULLIF(COUNT(*) FILTER (WHERE"RequestURL" = '${targetUrl}'), 0)
  ) * 100 AS slo_percentage
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}'
  ${targetService ? `AND "ServiceName" ILIKE '%${targetService}%'` : ''};`;

        case 'latency':
          return `-- SLO Latency calculation for ${targetService}
-- SLI URL: ${targetUrl} (from SLI configuration)
-- SLI Target: ${sliTarget}ms response time (from SLI threshold)
-- Weight: ${sliWeight}
-- Type: ${sliType} SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
      AND "DurationMs" <= ${sliTarget}
  ) AS good_events,
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
  ) AS total_events,
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${targetUrl}'
        AND "DurationMs" <= ${sliTarget}
    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}'), 0)
  ) * 100 AS slo_percentage,
  AVG("DurationMs") FILTER (WHERE "RequestURL" = '${targetUrl}') AS avg_response_time,
  PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "DurationMs") FILTER (WHERE "RequestURL" = '${targetUrl}') AS p95_response_time
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}'
  ${targetService ? `AND "ServiceName" ILIKE '%${targetService}%'` : ''};`;

        case 'error_rate':
          return `-- SLO Error Rate calculation for ${targetService}
-- SLI URL: ${targetUrl} (from SLI configuration)
-- SLI Target: Less than ${100 - (sliTarget || 95)}% error rate
-- Weight: ${sliWeight}
-- Type: ${sliType} SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
      AND "ResponseCode" < 400
  ) AS good_events,
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
  ) AS total_events,
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${targetUrl}'
        AND "ResponseCode"< 400 )::float / NULLIF(COUNT(*) FILTER (WHERE"RequestURL" = '${targetUrl}'), 0)
  ) * 100 AS slo_percentage,
  COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}' AND "ResponseCode" >= 500) AS server_errors,
  COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}' AND "ResponseCode" >= 400 AND "ResponseCode" < 500) AS client_errors
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}'
  ${targetService ? `AND "ServiceName" ILIKE '%${targetService}%'` : ''};`;

        case 'throughput':
          return `-- SLO Throughput calculation for ${targetService}
-- SLI URL: ${targetUrl} (from SLI configuration)
-- SLI Target: Minimum ${sliTarget || 1000} requests per hour
-- Weight: ${sliWeight}
-- Type: ${sliType} SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
  ) AS total_requests,
  EXTRACT(EPOCH FROM (MAX("Timestamp") - MIN("Timestamp"))) / 3600 AS hours_elapsed,
  (
    COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}') / 
    GREATEST(EXTRACT(EPOCH FROM (MAX("Timestamp") - MIN("Timestamp"))) / 3600, 1)
  ) AS requests_per_hour,
  CASE 
    WHEN (COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}') / 
          GREATEST(EXTRACT(EPOCH FROM (MAX("Timestamp") - MIN("Timestamp"))) / 3600, 1)) >= ${sliTarget || 1000}
    THEN 100.0
    ELSE (
      (COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}') / 
       GREATEST(EXTRACT(EPOCH FROM (MAX("Timestamp") - MIN("Timestamp"))) / 3600, 1)) / ${sliTarget || 1000}
    ) * 100
  END AS slo_percentage
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}'
  ${targetService ? `AND "ServiceName" ILIKE '%${targetService}%'` : ''};`;

        default:
          return `-- Comprehensive SLO metrics for ${targetService}
-- SLI URL: ${targetUrl} (from SLI configuration)
-- SLI Target: ${sliTarget}ms response time (from SLI threshold)
-- Weight: ${sliWeight}
-- Type: ${sliType} SLO (1:1 mapping)
-- Multi-metric SLO calculation
SELECT
  -- Availability metrics
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
      AND "ResponseCode" < 500
  ) AS availability_good_events,
  
  -- Latency metrics  
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
      AND "DurationMs" <= ${sliTarget}
  ) AS latency_good_events,
  
  -- Total events
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${targetUrl}'
  ) AS total_events,
  
  -- Combined SLO percentage (availability AND latency)
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${targetUrl}'
        AND "ResponseCode"< 500 AND"DurationMs" <= ${sliTarget}
    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}'), 0)
  ) * 100 AS slo_percentage,
  
  -- Additional metrics for analysis
  AVG("DurationMs") FILTER (WHERE "RequestURL" = '${targetUrl}') AS avg_response_time,
  PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "DurationMs") FILTER (WHERE "RequestURL" = '${targetUrl}') AS p95_response_time,
  COUNT(*) FILTER (WHERE "RequestURL" = '${targetUrl}' AND "ResponseCode" >= 500) AS error_count
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}'
  ${targetService ? `AND "ServiceName" ILIKE '%${targetService}%'` : ''};`;
      }
    } else {
      // Fallback queries when no SLI data is available - use user's mentioned defaults
      const defaultUrl = '/api/products'; // User's mentioned endpoint
      const defaultTarget = 200; // User's mentioned 200ms target
      
      switch (metricType) {
        case 'availability':
          return `-- General SLO Availability calculation
-- Default URL: ${defaultUrl}
-- Type: Simple SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}' AND "ResponseCode" < 500
  ) AS good_events,
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}'
  ) AS total_events,
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${defaultUrl}' AND "ResponseCode" < 500
    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '${defaultUrl}'), 0)
  ) * 100 AS slo_percentage
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}';`;

        case 'latency':
          return `-- General SLO Latency calculation
-- Default URL: ${defaultUrl}
-- Default Target: ${defaultTarget}ms
-- Type: Simple SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}' AND "DurationMs" <= ${defaultTarget}
  ) AS good_events,
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}'
  ) AS total_events,
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${defaultUrl}' AND "DurationMs" <= ${defaultTarget}
    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '${defaultUrl}'), 0)
  ) * 100 AS slo_percentage,
  AVG("DurationMs") FILTER (WHERE "RequestURL" = '${defaultUrl}') AS avg_response_time
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}';`;

        case 'error_rate':
          return `-- General SLO Error Rate calculation
-- Default URL: ${defaultUrl}
-- Type: Simple SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}' AND "ResponseCode" < 400
  ) AS good_events,
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}'
  ) AS total_events,
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${defaultUrl}' AND "ResponseCode" < 400
    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '${defaultUrl}'), 0)
  ) * 100 AS slo_percentage
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}';`;

        case 'throughput':  
          return `-- General SLO Throughput calculation
-- Default URL: ${defaultUrl}
-- Type: Simple SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}'
  ) AS total_requests,
  EXTRACT(EPOCH FROM (MAX("Timestamp") - MIN("Timestamp"))) / 3600 AS hours_elapsed,
  (
    COUNT(*) FILTER (WHERE "RequestURL" = '${defaultUrl}') / 
    GREATEST(EXTRACT(EPOCH FROM (MAX("Timestamp") - MIN("Timestamp"))) / 3600, 1)
  ) AS requests_per_hour
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}';`;

        default:
          return `-- Example SLO calculation query with user's SLI context
-- SLI URL: ${defaultUrl} (example endpoint)
-- SLI Target: ${defaultTarget}ms (example target)
-- Type: Simple SLO (1:1 mapping)
SELECT
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}' AND "DurationMs" <= ${defaultTarget}
  ) AS good_events,
  COUNT(*) FILTER (
    WHERE "RequestURL" = '${defaultUrl}'
  ) AS total_events,
  (
    COUNT(*) FILTER (
      WHERE "RequestURL" = '${defaultUrl}' AND "DurationMs" <= ${defaultTarget}
    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '${defaultUrl}'), 0)
  ) * 100 AS slo_percentage
FROM public."dummy_application_logs" WHERE"Timestamp" >= NOW() - INTERVAL '${convertTimeWindowToInterval(timeWindow)}';`;
      }
    }
  };

  // Helper function to convert time window to PostgreSQL interval
  const convertTimeWindowToInterval = (timeWindow) => {
    const timeMap = {
      '1m': '1 minute',
      '5m': '5 minutes', 
      '15m': '15 minutes',
      '30m': '30 minutes',
      '1h': '1 hour',
      '2h': '2 hours',
      '6h': '6 hours',
      '12h': '12 hours',
      '24h': '24 hours'
    };
    return timeMap?.[timeWindow] || '1 hour';
  };

  // Helper function to convert time window to minutes
  const convertTimeWindowToMinutes = (timeWindow) => {
    const timeMap = {
      '1m': 1,
      '5m': 5,
      '15m': 15,
      '30m': 30,
      '1h': 60,
      '2h': 120,
      '6h': 360,
      '12h': 720,
      '24h': 1440
    };
    return timeMap?.[timeWindow] || 60;
  };

  // Handle Supabase metric source creation
  const handleSupabaseSourceCreated = (newSource) => {
    // Refresh metric sources list
    loadMetricSources();
    
    // Auto-select the new source
    if (newSource?.id) {
      setTimeout(() => {
        handleMetricSourceChange(newSource?.id);
      }, 500);
    }
  };

  // Auto-rebuild composite queries when SLIs or logic changes
  useEffect(() => {
    if (formData?.sloType === 'composite' && queryMode === 'builder') {
      buildQuery();
    }
  }, [slis, compositeLogic, formData?.sloType, queryMode]);

  // Auto-rebuild queries when metric source, type, or application changes
  useEffect(() => {
    if (queryMode === 'builder' && formData?.metricSource && formData?.metricType && formData?.application) {
      buildQuery();
    }
  }, [formData?.metricSource, formData?.metricType, formData?.application, formData?.timeWindow, queryMode, selectedMetricSourceDetails]);

  // Enhanced auto-rebuild functionality to trigger when SLIs change
  useEffect(() => {
    if (queryMode === 'builder' && (formData?.metricSource || selectedMetricSourceDetails)) {
      console.log('🔄 Auto-rebuilding query due to SLI or configuration change...');
      buildQuery();
    }
  }, [
    slis, // Added SLIs to dependency array so queries rebuild when SLI data changes
    formData?.metricSource, 
    formData?.metricType, 
    formData?.application, 
    formData?.timeWindow, 
    queryMode, 
    selectedMetricSourceDetails,
    compositeLogic, // Added for composite SLO logic changes
    formData?.sloType // Added for SLO type changes
  ]);

  const getQueryTemplate = (metricType) => {
    if (formData?.sloType === 'composite') {
      const templates = {
        parallel: 'Uses MIN logic where all SLIs must meet targets (weakest link approach)',
        weighted: 'Combines SLIs using weighted average based on importance',
        sequential: 'Multiplies SLIs for chain dependency scenarios',
        critical_path: 'Critical SLIs must pass while others contribute proportionally'
      };
      return templates?.[compositeLogic] || 'Composite SLO combining multiple service level indicators';
    }

    const provider = selectedMetricSourceDetails?.provider || formData?.metricSource;
    const templates = {
      availability: `Measures service uptime as percentage of successful requests (${provider?.toUpperCase()} format)`,
      latency: `Measures 99th percentile response time in milliseconds (${provider?.toUpperCase()} format)`,
      error_rate: `Measures percentage of failed requests (${provider?.toUpperCase()} format)`,
      throughput: `Measures requests per second processed by the service (${provider?.toUpperCase()} format)`
    };
    return templates?.[metricType] || 'Custom metric query based on your specific requirements';
  };

  // Enhanced query running functionality with SLI integration
  const runQuery = async () => {
    if (!formData?.metricQuery?.trim()) {
      setQueryError('Please enter a query to run');
      return;
    }

    setIsRunningQuery(true);
    setQueryError(null);
    setQueryResults(null);

    try {
      console.log('🚀 Running query validation and execution...');
      
      // Prepare SLI data for enhanced query execution
      const sliEnhancementData = slis && slis?.length > 0 ? {
        service: slis?.[0]?.service,
        sliUrl: slis?.[0]?.sliUrl || slis?.[0]?.apiEndpoint,
        threshold: slis?.[0]?.threshold,
        weight: slis?.[0]?.weight,
        isCritical: slis?.[0]?.isCritical
      } : null;
      
      const result = await queryExecutionService?.executeQuery(formData?.metricQuery, {
        timeout: 30000,
        limit: 50,
        validateOnly: false,
        sliData: sliEnhancementData
      });

      if (result?.success) {
        setQueryResults(result);
        setShowQueryResults(true);
        
        // Show success message with SLI context if available
        const contextMessage = result?.sliContext 
          ? ` (Enhanced with SLI context: ${result?.sliContext?.service || 'N/A'})`
          : '';
        console.log(`✅ Query executed successfully${contextMessage}:`, result);
      } else {
        setQueryError(result?.error || 'Query execution failed');
        setShowQueryResults(false);
      }
    } catch (error) {
      console.error('❌ Query execution error:', error);
      setQueryError(error?.message || 'An unexpected error occurred while running the query');
      setShowQueryResults(false);
    } finally {
      setIsRunningQuery(false);
    }
  };

  // Enhanced validation with SLI context
  const validateQuerySyntax = async () => {
    if (!formData?.metricQuery?.trim()) {
      setQueryError('Please enter a query to validate');
      return;
    }

    setIsRunningQuery(true);
    setQueryError(null);

    try {
      // Prepare SLI data for enhanced validation
      const sliEnhancementData = slis && slis?.length > 0 ? {
        service: slis?.[0]?.service,
        sliUrl: slis?.[0]?.sliUrl || slis?.[0]?.apiEndpoint,
        threshold: slis?.[0]?.threshold
      } : null;

      const result = await queryExecutionService?.validateQueryWithSLI(
        formData?.metricQuery, 
        sliEnhancementData
      );

      if (result?.success) {
        setQueryError(null);
        console.log('✅ Query syntax is valid with SLI enhancement');
        
        // Show enhanced query if available
        if (result?.enhancedQuery && result?.enhancedQuery !== formData?.metricQuery) {
          console.log('🎯 Enhanced query:', result?.enhancedQuery);
        }
      } else {
        setQueryError(result?.error);
      }
    } catch (error) {
      setQueryError(error?.message || 'Validation failed');
    } finally {
      setIsRunningQuery(false);
    }
  };

  // Enhanced sample query testing with SLI data
  const runSampleQuery = async (metricType) => {
    setIsRunningQuery(true);
    setQueryError(null);
    
    try {
      // Prepare SLI data for sample query testing
      const sliTestData = slis && slis?.length > 0 ? {
        service: slis?.[0]?.service,
        sliUrl: slis?.[0]?.sliUrl || slis?.[0]?.apiEndpoint,
        threshold: slis?.[0]?.threshold,
        name: slis?.[0]?.name
      } : null;

      const result = await queryExecutionService?.testSampleQuery(metricType, sliTestData);
      
      if (result?.success) {
        setQueryResults({
          ...result,
          type: 'sample_query',
          message: `Sample ${metricType} SLO calculation results${
            sliTestData ? ` (using SLI: ${sliTestData?.service || 'N/A'})` : ''
          }`
        });
        setShowQueryResults(true);
        
        // Show enhanced query in console for debugging
        if (result?.enhancedQuery) {
          console.log('🔍 Enhanced sample query:', result?.enhancedQuery);
        }
      } else {
        setQueryError(result?.error);
      }
    } catch (error) {
      setQueryError('Sample query execution failed');
    } finally {
      setIsRunningQuery(false);
    }
  };

  // Get sample data for query building assistance
  const getSampleData = async () => {
    setIsRunningQuery(true);
    
    try {
      const result = await queryExecutionService?.getSampleData(5);
      
      if (result?.success) {
        setQueryResults({
          ...result,
          type: 'sample_data',
          message: 'Sample data from dummy_application_logs table'
        });
        setShowQueryResults(true);
      } else {
        setQueryError(result?.error);
      }
    } catch (error) {
      setQueryError('Failed to fetch sample data');
    } finally {
      setIsRunningQuery(false);
    }
  };

  // Clear query results
  const clearResults = () => {
    setQueryResults(null);
    setQueryError(null);
    setShowQueryResults(false);
  };

  // Format query results for display
  const formatResultValue = (value) => {
    if (value === null) return 'NULL';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') return value?.toLocaleString();
    if (typeof value === 'string' && value?.length > 50) {
      return value?.substring(0, 47) + '...';
    }
    return String(value);
  };

  const validateQuery = () => {
    if (!formData?.metricQuery?.trim()) {
      return false;
    }
    
    if (formData?.sloType === 'composite') {
      // Validate composite query structure
      const hasCompositePatterns = /min\(|max\(|\+|\*|\//?.test(formData?.metricQuery);
      const hasSliReferences = /sli_\d+_/?.test(formData?.metricQuery);
      return hasCompositePatterns || hasSliReferences;
    }
    
    const provider = selectedMetricSourceDetails?.provider || formData?.metricSource;
    
    // Provider-specific validation
    switch (provider) {
      case 'prometheus':
        const hasMetricName = /\w+_\w+/?.test(formData?.metricQuery);
        const hasTimeWindow = /\[\d+[smhd]\]/?.test(formData?.metricQuery);
        return hasMetricName || hasTimeWindow;
      
      case 'datadog':
        return /avg:|sum:|count:/?.test(formData?.metricQuery);
      
      case 'newrelic':
        return /SELECT .+ FROM .+ WHERE/i?.test(formData?.metricQuery);
      
      case 'cloudwatch':
        return /MetricDataQueries|MetricName/?.test(formData?.metricQuery);
      
      case 'supabase':
        return /SELECT .+ FROM/i?.test(formData?.metricQuery);
      
      default:
        return formData?.metricQuery?.length > 10; // Basic length check
    }
  };

  return (
    <div className="bg-card rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
          <span className="text-primary font-semibold text-sm">3</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">Metric Query Configuration</h3>
          <p className="text-sm text-muted-foreground">
            Configure how metrics are collected and calculated for this SLO
          </p>
        </div>
      </div>
      {/* Metric Source Selection - Enhanced with Supabase option */}
      <div className="mb-6 p-4 bg-primary/5 border border-primary/20 rounded-lg">
        <div className="flex items-start space-x-3 mb-4">
          <Icon name="Database" size={20} className="text-primary mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-primary mb-1">Metric Source Selection</h4>
            <p className="text-xs text-muted-foreground">
              Choose the telemetry data source for this SLO's metrics
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <Select
            label="Metric Source"
            placeholder={loadingMetricSources ? "Loading metric sources..." : "Select a metric source"}
            options={availableMetricSources}
            value={formData?.metricSourceId}
            onChange={handleMetricSourceChange}
            error={errors?.metricSourceId}
            required
            disabled={loadingMetricSources}
            description="Choose which monitoring system to query for metrics"
          />

          {/* Supabase Quick Setup Button */}
          <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-100 rounded flex items-center justify-center">
                <Icon name="Database" size={16} className="text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-blue-800">Supabase Internal Logs</p>
                <p className="text-xs text-blue-600">Connect to dummy_application_logs table</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSupabaseModal(true)}
              iconName="Plus"
              iconPosition="left"
              className="border-blue-300 text-blue-700 hover:bg-blue-100"
            >
              Add Supabase Source
            </Button>
          </div>
        </div>

        {/* Selected Source Details */}
        {selectedMetricSourceDetails && (
          <div className="mt-3 p-3 bg-muted/50 rounded border">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-primary/10 rounded flex items-center justify-center">
                  <Icon 
                    name={selectedMetricSourceDetails?.provider === 'prometheus' ? 'BarChart3' : 
                          selectedMetricSourceDetails?.provider === 'datadog' ? 'PieChart' : 
                          selectedMetricSourceDetails?.provider === 'supabase' ? 'Database' : 'Activity'} 
                    size={16} 
                    className="text-primary" 
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{selectedMetricSourceDetails?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedMetricSourceDetails?.provider?.toUpperCase()} • {selectedMetricSourceDetails?.endpointUrl}
                  </p>
                  {selectedMetricSourceDetails?.provider === 'supabase' && (
                    <p className="text-xs text-blue-600 mt-1">
                      🔄 Real-time SLO calculation from application logs
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                  selectedMetricSourceDetails?.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                }`}>
                  {selectedMetricSourceDetails?.status}
                </span>
                {selectedMetricSourceDetails?.isDefault && (
                  <span className="px-2 py-1 text-xs font-medium bg-primary/20 text-primary rounded-full">
                    Default
                  </span>
                )}
              </div>
            </div>
            {selectedMetricSourceDetails?.slosCount > 0 && (
              <p className="text-xs text-muted-foreground mt-2">
                Currently used by {selectedMetricSourceDetails?.slosCount} other SLO{selectedMetricSourceDetails?.slosCount !== 1 ? 's' : ''}
              </p>
            )}
          </div>
        )}

        {/* Metric Source Requirement Notice */}
        {!formData?.metricSourceId && (
          <div className="mt-3 p-3 bg-orange-50 border border-orange-200 rounded-lg">
            <div className="flex items-start space-x-2">
              <Icon name="AlertTriangle" size={16} className="text-orange-600 mt-0.5" />
              <div className="text-sm text-orange-800">
                <p className="font-medium mb-1">Metric Source Required</p>
                <p className="text-xs">
                  Please select a metric source before configuring queries. 
                  {availableMetricSources?.length === 0 && (
                    <span className="block mt-1">
                      <Button
                        variant="link"
                        size="sm"
                        iconName="Plus"
                        onClick={() => window.open('/metric-source-management', '_blank')}
                        className="p-0 h-auto text-orange-600 hover:text-orange-700"
                      >
                        Create your first metric source
                      </Button>
                      {' or '}
                      <Button
                        variant="link"
                        size="sm"
                        iconName="Database"
                        onClick={() => setShowSupabaseModal(true)}
                        className="p-0 h-auto text-orange-600 hover:text-orange-700"
                      >
                        connect Supabase logs
                      </Button>
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
      {/* Query Mode Selection */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-foreground mb-3">
          Query Configuration Method
        </label>
        <div className="flex gap-4">
          <Button
            type="button"
            variant={queryMode === 'builder' ? 'default' : 'outline'}
            onClick={() => handleQueryModeChange('builder')}
            iconName="Settings"
            iconPosition="left"
            size="sm"
            disabled={!formData?.metricSourceId}
          >
            Query Builder
          </Button>
          <Button
            type="button"
            variant={queryMode === 'manual' ? 'default' : 'outline'}
            onClick={() => handleQueryModeChange('manual')}
            iconName="Code"
            iconPosition="left"
            size="sm"
            disabled={!formData?.metricSourceId}
          >
            Manual Query
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {queryMode === 'builder' 
            ? `Use the guided builder to create ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'provider-specific'} queries based on common metric patterns`
            : `Write your own custom metric query using ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'monitoring system'} syntax`
          }
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {queryMode === 'builder' ? (
          <>
            {/* Query Builder Interface */}
            <div className="space-y-4">
              {formData?.sloType === 'composite' ? (
                <>
                  {/* Composite SLO Builder */}
                  <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                    <div className="flex items-start space-x-2">
                      <Icon name="GitBranch" size={16} className="text-purple-600 mt-0.5" />
                      <div className="text-sm text-purple-800">
                        <p className="font-medium mb-1">Composite SLO Query Builder</p>
                        <p className="text-xs">Building query from {slis?.length} SLI(s) using {compositeLogic} logic</p>
                      </div>
                    </div>
                  </div>

                  <Select
                    label="Composite Logic"
                    placeholder="Select composition method"
                    options={compositeLogicOptions}
                    value={compositeLogic}
                    onChange={(value) => {
                      setCompositeLogic(value);
                      setTimeout(buildQuery, 100);
                    }}
                    error={errors?.compositeLogic}
                    description="How to combine multiple SLIs into a single SLO metric"
                  />

                  <Select
                    label="Time Window"
                    placeholder="Select time window"
                    options={timeWindowOptions}
                    value={formData?.timeWindow}
                    onChange={(value) => {
                      handleInputChange('timeWindow', value);
                      setTimeout(buildQuery, 100);
                    }}
                    error={errors?.timeWindow}
                    description="Time window for metric aggregation across all SLIs"
                  />

                  {/* SLI Summary for Composite */}
                  {slis?.length > 0 && (
                    <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                      <div className="text-xs text-gray-700">
                        <p className="font-medium mb-2">SLIs in Query:</p>
                        {slis?.map((sli, index) => (
                          <div key={index} className="flex justify-between items-center py-1">
                            <span>{sli?.name || `SLI ${index + 1}`}</span>
                            <div className="flex items-center space-x-2 text-xs">
                              {sli?.isCritical && <span className="bg-red-100 text-red-800 px-1 rounded">Critical</span>}
                              <span className="bg-blue-100 text-blue-800 px-1 rounded">W: {sli?.weight || 1}</span>
                              <span className="bg-green-100 text-green-800 px-1 rounded">{sli?.callType}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Simple SLO Builder (enhanced with provider awareness) */}
                  <Select
                    label="Metric Type"
                    placeholder="Select metric type"
                    options={metricTypeOptions}
                    value={formData?.metricType}
                    onChange={(value) => {
                      handleInputChange('metricType', value);
                      setTimeout(buildQuery, 100);
                    }}
                    error={errors?.metricType}
                    description={`Type of metric this SLO will monitor from ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'your metric source'}`}
                  />

                  <Select
                    label="Aggregation Method"
                    placeholder="Select aggregation"
                    options={aggregationOptions}
                    value={formData?.aggregation}
                    onChange={(value) => {
                      handleInputChange('aggregation', value);
                      setTimeout(buildQuery, 100);
                    }}
                    error={errors?.aggregation}
                    description="How to aggregate metric values over time"
                  />

                  <Select
                    label="Time Window"
                    placeholder="Select time window"
                    options={timeWindowOptions}
                    value={formData?.timeWindow}
                    onChange={(value) => {
                      handleInputChange('timeWindow', value);
                      setTimeout(buildQuery, 100);
                    }}
                    error={errors?.timeWindow}
                    description="Time window for metric aggregation"
                  />
                </>
              )}

              <div className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={buildQuery}
                  iconName="RefreshCw"
                  iconPosition="left"
                  size="sm"
                  className="w-full"
                  disabled={!formData?.metricSourceId}
                >
                  {formData?.sloType === 'composite' ? 'Regenerate Composite Query' : `Generate ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'Provider'} Query`}
                </Button>
              </div>
            </div>

            {/* Query Preview and Execution */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Generated Query Preview
                </label>
                <div className="bg-muted rounded-lg p-4 border border-border">
                  <code className="text-sm font-mono text-foreground break-all whitespace-pre-wrap">
                    {queryPreview || formData?.metricQuery || 'Select options to generate query...'}
                  </code>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {formData?.sloType === 'composite' 
                    ? getQueryTemplate(compositeLogic)
                    : formData?.metricType && getQueryTemplate(formData?.metricType)
                  }
                </p>
              </div>

              {/* Query Execution Controls */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Button
                    type="button"
                    variant="default"
                    onClick={runQuery}
                    iconName="Play"
                    iconPosition="left"
                    size="sm"
                    disabled={!formData?.metricQuery?.trim() || isRunningQuery}
                    loading={isRunningQuery}
                  >
                    {isRunningQuery ? 'Running...' : 'Run Query'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={validateQuerySyntax}
                    iconName="CheckCircle"
                    iconPosition="left"
                    size="sm"
                    disabled={!formData?.metricQuery?.trim() || isRunningQuery}
                  >
                    Validate
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={getSampleData}
                    iconName="Database"
                    iconPosition="left"
                    size="sm"
                    disabled={isRunningQuery}
                  >
                    Sample Data
                  </Button>

                  {showQueryResults && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={clearResults}
                      iconName="X"
                      iconPosition="left"
                      size="sm"
                    >
                      Clear
                    </Button>
                  )}
                </div>

                {/* Sample Query Buttons */}
                {selectedMetricSourceDetails?.provider === 'supabase' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => runSampleQuery('latency')}
                      size="sm"
                      disabled={isRunningQuery}
                      className="text-xs"
                    >
                      Test Latency Query
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => runSampleQuery('availability')}
                      size="sm"
                      disabled={isRunningQuery}
                      className="text-xs"
                    >
                      Test Availability Query
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => runSampleQuery('error_rate')}
                      size="sm"
                      disabled={isRunningQuery}
                      className="text-xs"
                    >
                      Test Error Rate Query
                    </Button>
                  </div>
                )}
              </div>

              {/* Query Results Display */}
              {showQueryResults && queryResults && (
                <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900">Query Results</h4>
                      <p className="text-xs text-gray-600">
                        {queryResults?.message || `Executed in ${queryResults?.executionTime}ms`}
                        {queryResults?.rowCount !== undefined && ` • ${queryResults?.rowCount} rows`}
                        {queryResults?.sliContext && (
                          <span className="text-blue-600">
                            {' • SLI Enhanced: '}
                            {queryResults?.sliContext?.service || 'Unknown Service'}
                          </span>
                        )}
                      </p>
                      {queryResults?.enhancedQuery && queryResults?.enhancedQuery !== formData?.metricQuery && (
                        <details className="mt-2">
                          <summary className="text-xs text-blue-600 cursor-pointer hover:text-blue-800">
                            View SLI-Enhanced Query
                          </summary>
                          <pre className="mt-1 p-2 bg-blue-50 border border-blue-200 rounded text-xs font-mono overflow-x-auto">
                            {queryResults?.enhancedQuery}
                          </pre>
                        </details>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        queryResults?.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {queryResults?.success ? 'Success' : 'Failed'}
                      </span>
                      {queryResults?.metadata?.queryType && (
                        <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">
                          {queryResults?.metadata?.queryType}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Results Table */}
                  {queryResults?.data && queryResults?.data?.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            {Object.keys(queryResults?.data?.[0])?.map((column) => (
                              <th
                                key={column}
                                className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                              >
                                {column}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {queryResults?.data?.slice(0, 10)?.map((row, index) => (
                            <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                              {Object.values(row)?.map((value, cellIndex) => (
                                <td
                                  key={cellIndex}
                                  className="px-3 py-2 whitespace-nowrap text-sm text-gray-900"
                                >
                                  {formatResultValue(value)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      
                      {queryResults?.data?.length > 10 && (
                        <div className="mt-2 text-xs text-gray-500 text-center">
                          Showing first 10 of {queryResults?.data?.length} rows
                        </div>
                      )}
                    </div>
                  )}

                  {/* No Results Message */}
                  {queryResults?.data && queryResults?.data?.length === 0 && (
                    <div className="text-center py-4">
                      <Icon name="Database" size={24} className="text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-600">Query executed successfully but returned no results</p>
                    </div>
                  )}

                  {/* Query Metadata */}
                  {queryResults?.metadata && (
                    <div className="mt-3 p-2 bg-blue-50 border border-blue-200 rounded">
                      <div className="text-xs text-blue-800">
                        <strong>Query Type:</strong> {queryResults?.metadata?.queryType}
                        {queryResults?.metadata?.columns && queryResults?.metadata?.columns?.length > 0 && (
                          <span> • <strong>Columns:</strong> {queryResults?.metadata?.columns?.length}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Query Error Display */}
              {queryError && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <Icon name="AlertTriangle" size={16} className="text-red-600 mt-0.5" />
                    <div className="flex-1">
                      <h4 className="text-sm font-semibold text-red-800">Query Error</h4>
                      <p className="text-sm text-red-700 mt-1 whitespace-pre-wrap">{queryError}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Query Validation */}
              {formData?.metricQuery && (
                <div className={`flex items-center space-x-2 p-3 rounded-lg border ${
                  validateQuery() 
                    ? 'bg-green-50 border-green-200 text-green-800' :'bg-orange-50 border-orange-200 text-orange-800'
                }`}>
                  <Icon 
                    name={validateQuery() ? 'CheckCircle' : 'AlertTriangle'} 
                    size={16} 
                  />
                  <span className="text-sm font-medium">
                    {validateQuery() 
                      ? `Query appears valid for ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'selected provider'}` 
                      : `Query may need review for ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'selected provider'}`
                    }
                  </span>
                </div>
              )}

              {/* Composite SLO Logic Explanation */}
              {formData?.sloType === 'composite' && compositeLogic && (
                <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <Icon name="BookOpen" size={16} className="text-indigo-600 mt-0.5" />
                    <div className="text-sm text-indigo-800">
                      <p className="font-medium mb-2">Composite Logic: {compositeLogicOptions?.find(opt => opt?.value === compositeLogic)?.label}</p>
                      <p className="text-xs">{compositeLogicOptions?.find(opt => opt?.value === compositeLogic)?.description}</p>
                      {compositeLogic === 'parallel' && (
                        <div className="mt-2 text-xs">
                          <p><strong>Use Case:</strong> When all services must be healthy for overall system health</p>
                          <p><strong>Formula:</strong> Overall SLO = MIN(SLI1, SLI2, SLI3, ...)</p>
                        </div>
                      )}
                      {compositeLogic === 'weighted' && (
                        <div className="mt-2 text-xs">
                          <p><strong>Use Case:</strong> When services have different importance levels</p>
                          <p><strong>Formula:</strong> Overall SLO = (w1×SLI1 + w2×SLI2 + ...) ÷ (w1+w2+...)</p>
                        </div>
                      )}
                      {compositeLogic === 'sequential' && (
                        <div className="mt-2 text-xs">
                          <p><strong>Use Case:</strong> When services depend on each other in chain</p>
                          <p><strong>Formula:</strong> Overall SLO = SLI1 × SLI2 × SLI3 × ...</p>
                        </div>
                      )}
                      {compositeLogic === 'critical_path' && (
                        <div className="mt-2 text-xs">
                          <p><strong>Use Case:</strong> When some services are critical and others are supporting</p>
                          <p><strong>Formula:</strong> Overall SLO = MIN(Critical SLIs) × WEIGHTED_AVG(Regular SLIs)</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Manual Query Interface with Execution */}
            <div className="lg:col-span-2">
              <div className="space-y-4">
                <div>
                  <Input
                    label="Metric Query"
                    type="textarea"
                    placeholder={`Enter your custom metric query for ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'your monitoring system'}...`}
                    value={formData?.metricQuery}
                    onChange={(e) => handleInputChange('metricQuery', e?.target?.value)}
                    error={errors?.metricQuery}
                    required
                    rows={8}
                    description={`Write your metric query using ${selectedMetricSourceDetails?.provider?.toUpperCase() || 'monitoring system'} syntax`}
                  />
                </div>

                {/* Query Execution Controls for Manual Mode */}
                <div className="flex items-center space-x-3">
                  <Button
                    type="button"
                    variant="default"
                    onClick={runQuery}
                    iconName="Play"
                    iconPosition="left"
                    size="sm"
                    disabled={!formData?.metricQuery?.trim() || isRunningQuery}
                    loading={isRunningQuery}
                  >
                    {isRunningQuery ? 'Running...' : 'Run Query'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={validateQuerySyntax}
                    iconName="CheckCircle"
                    iconPosition="left"
                    size="sm"
                    disabled={!formData?.metricQuery?.trim() || isRunningQuery}
                  >
                    Validate Syntax
                  </Button>

                  {selectedMetricSourceDetails?.provider === 'supabase' && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={getSampleData}
                      iconName="Database"
                      iconPosition="left"
                      size="sm"
                      disabled={isRunningQuery}
                    >
                      View Sample Data
                    </Button>
                  )}

                  {showQueryResults && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={clearResults}
                      iconName="X"
                      size="sm"
                    >
                      Clear Results
                    </Button>
                  )}
                </div>

                {/* Query Results for Manual Mode */}
                {showQueryResults && queryResults && (
                  <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="text-sm font-semibold text-gray-900">Query Results</h4>
                        <p className="text-xs text-gray-600">
                          {queryResults?.message || `Executed in ${queryResults?.executionTime}ms`}
                          {queryResults?.rowCount !== undefined && ` • ${queryResults?.rowCount} rows`}
                          {queryResults?.sliContext && (
                            <span className="text-blue-600">
                              {' • SLI Enhanced: '}
                              {queryResults?.sliContext?.service || 'Unknown Service'}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Results Display - Same as builder mode */}
                    {queryResults?.data && queryResults?.data?.length > 0 && (
                      <div className="overflow-x-auto max-h-96">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50 sticky top-0">
                            <tr>
                              {Object.keys(queryResults?.data?.[0])?.map((column) => (
                                <th
                                  key={column}
                                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                  {column}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {queryResults?.data?.slice(0, 20)?.map((row, index) => (
                              <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                {Object.values(row)?.map((value, cellIndex) => (
                                  <td
                                    key={cellIndex}
                                    className="px-3 py-2 whitespace-nowrap text-sm text-gray-900"
                                  >
                                    {formatResultValue(value)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {queryResults?.data && queryResults?.data?.length === 0 && (
                      <div className="text-center py-8">
                        <Icon name="Database" size={24} className="text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-600">Query executed successfully but returned no results</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Query Error for Manual Mode */}
                {queryError && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-start space-x-2">
                      <Icon name="AlertTriangle" size={16} className="text-red-600 mt-0.5" />
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-red-800">Query Error</h4>
                        <p className="text-sm text-red-700 mt-1 font-mono whitespace-pre-wrap">{queryError}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Metric Name/Label and Service Label */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Metric Name/Label"
                    type="text"
                    placeholder="e.g., http_requests_total, response_time"
                    value={formData?.metricName}
                    onChange={(e) => handleInputChange('metricName', e?.target?.value)}
                    error={errors?.metricName}
                    description="Primary metric name used in the query"
                  />

                  <Input
                    label="Service Label"
                    type="text"
                    placeholder="e.g., service, job, instance"
                    value={formData?.serviceLabel}
                    onChange={(e) => handleInputChange('serviceLabel', e?.target?.value)}
                    error={errors?.serviceLabel}
                    description="Label that identifies the service in metrics"
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      {/* Query Examples - Enhanced with Supabase SLI examples */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start space-x-2">
            <Icon name="Info" size={16} className="text-blue-600 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-2">
                {formData?.sloType === 'composite' ? 'Composite SLO Query Examples:' : 
                 `${selectedMetricSourceDetails?.provider?.toUpperCase() || 'Provider'} Query Examples:`}
              </p>
              <div className="space-y-2 text-xs">
                {formData?.sloType === 'composite' ? (
                  <>
                    <div>
                      <strong>Parallel Logic:</strong> <code>min(auth_sli_availability, payment_sli_availability, db_sli_availability) * 100</code>
                    </div>
                    <div>
                      <strong>Weighted Logic:</strong> <code>(3*auth_sli + 2*payment_sli + 1*cache_sli) / 6 * 100</code>
                    </div>
                    <div>
                      <strong>Sequential Logic:</strong> <code>auth_sli_availability * payment_sli_availability * notification_sli * 100</code>
                    </div>
                  </>
                ) : selectedMetricSourceDetails?.provider === 'datadog' ? (
                  <>
                    <div>
                      <strong>Availability:</strong> <code>avg:trace.http.request.hits{'{service:my-service}'} by {'{service}'}</code>
                    </div>
                    <div>
                      <strong>Latency P99:</strong> <code>avg:trace.http.request.duration.99p{'{service:my-service}'} by {'{service}'}</code>
                    </div>
                    <div>
                      <strong>Error Rate:</strong> <code>sum:trace.http.request.errors{'{service:my-service}'} by {'{service}'} / sum:trace.http.request.hits{'{service:my-service}'} by {'{service}'} * 100</code>
                    </div>
                  </>
                ) : selectedMetricSourceDetails?.provider === 'newrelic' ? (
                  <>
                    <div>
                      <strong>Availability:</strong> <code>SELECT percentage(count(*), WHERE error IS false) FROM Transaction WHERE appName = 'MyApp'</code>
                    </div>
                    <div>
                      <strong>Latency P99:</strong> <code>SELECT percentile(duration, 99) FROM Transaction WHERE appName = 'MyApp'</code>
                    </div>
                    <div>
                      <strong>Error Rate:</strong> <code>SELECT percentage(count(*), WHERE error IS true) FROM Transaction WHERE appName = 'MyApp'</code>
                    </div>
                  </>
                ) : selectedMetricSourceDetails?.provider === 'supabase' ? (
                  <>
                    <div>
                      <strong>SLI-Aware Availability:</strong> 
                      <code className="block mt-1 p-2 bg-white/50 rounded text-xs">
                        SELECT ROUND((COUNT(*) FILTER (WHERE "ResponseCode" &lt; 500) * 100.0 / COUNT(*))::numeric, 2) 
                        FROM dummy_application_logs 
                        WHERE "ServiceName" ILIKE '%service%' AND "RequestURL" ILIKE '%/api/health%'
                      </code>
                    </div>
                    <div>
                      <strong>SLI-Aware Latency:</strong> 
                      <code className="block mt-1 p-2 bg-white/50 rounded text-xs">
                        SELECT ROUND(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY "DurationMs")::numeric, 2) 
                        FROM dummy_application_logs 
                        WHERE "ServiceName" ILIKE '%service%' AND "RequestURL" ILIKE '%/api/health%'
                      </code>
                    </div>
                    <div>
                      <strong>SLI-Aware Error Rate:</strong> 
                      <code className="block mt-1 p-2 bg-white/50 rounded text-xs">
                        SELECT ROUND((COUNT(*) FILTER (WHERE "ResponseCode" &gt;= 500) * 100.0 / COUNT(*))::numeric, 2) 
                        FROM dummy_application_logs 
                        WHERE "ServiceName" ILIKE '%service%' AND "RequestURL" ILIKE '%/api/health%'
                      </code>
                    </div>
                    {slis && slis?.length > 0 && (
                      <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded">
                        <p className="font-medium text-green-800 mb-1">🎯 SLI Context Available:</p>
                        <p className="text-green-700">
                          Queries will be enhanced with SLI data from {slis?.length} configured SLI(s): 
                          {slis?.slice(0, 2)?.map(sli => sli?.service || sli?.name)?.join(', ')}
                          {slis?.length > 2 && ` and ${slis?.length - 2} more...`}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <strong>Availability:</strong> <code>sum(rate(http_requests_total{'{status!~"5.."}'}[5m])) / sum(rate(http_requests_total[5m])) * 100</code>
                    </div>
                    <div>
                      <strong>Latency P99:</strong> <code>histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m])) * 1000</code>
                    </div>
                    <div>
                      <strong>Error Rate:</strong> <code>sum(rate(http_requests_total{'{status=~"5.."}'}[5m])) / sum(rate(http_requests_total[5m])) * 100</code>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Query Execution Help Section */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start space-x-2">
            <Icon name="HelpCircle" size={16} className="text-blue-600 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-2">Query Execution & Validation</p>
              <div className="space-y-1 text-xs">
                <p><strong>Run Query:</strong> Execute the query against the actual database to see real results</p>
                <p><strong>Validate:</strong> Check query syntax without executing (faster for validation)</p>
                <p><strong>Sample Data:</strong> View sample records from the application logs table</p>
                {selectedMetricSourceDetails?.provider === 'supabase' && (
                  <p><strong>Test Queries:</strong> Try pre-built SLO calculation examples for different metric types</p>
                )}
                <div className="mt-2 p-2 bg-white/50 rounded">
                  <p className="font-medium text-blue-900">Expected Query Results:</p>
                  <p>• <strong>good_events:</strong> Count of requests meeting SLO criteria</p>
                  <p>• <strong>total_events:</strong> Total count of requests in time window</p>
                  <p>• <strong>slo_percentage:</strong> Calculated SLO percentage (0-100)</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* SLI Integration Notice for Supabase */}
      {selectedMetricSourceDetails?.provider === 'supabase' && slis && slis?.length > 0 && (
        <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg">
          <div className="flex items-start space-x-3">
            <Icon name="Target" size={20} className="text-green-600 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-green-800 mb-2">🎯 SLI-Enhanced Query Generation</h4>
              <div className="text-xs text-green-700 space-y-1">
                <p>Your queries are automatically enhanced with SLI context:</p>
                <ul className="list-disc list-inside space-y-0.5 ml-2">
                  {slis?.slice(0, 3)?.map((sli, index) => (
                    <li key={index}>
                      <strong>{sli?.service || 'Service'}:</strong> {sli?.sliUrl || sli?.apiEndpoint || 'Any endpoint'} 
                      {sli?.threshold && ` (target: ${sli?.threshold}%)`}
                    </li>
                  ))}
                  {slis?.length > 3 && <li>And {slis?.length - 3} more SLI configuration(s)...</li>}
                </ul>
                <div className="mt-2 p-2 bg-white/50 rounded">
                  <p className="font-medium">Enhanced Query Features:</p>
                  <p>✅ Service-specific filtering based on SLI data</p>
                  <p>✅ Endpoint-specific metrics using SLI URLs</p>
                  <p>✅ Threshold-aware calculations</p>
                  <p>✅ Multi-SLI aggregation support</p>
                  <p>✅ Real-time query validation with SLI context</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Advanced Options */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="space-y-4">
          <Checkbox
            label="Enable Query Validation"
            description="Validate query syntax before saving (recommended for production)"
            checked={formData?.enableQueryValidation !== false}
            onChange={(e) => handleInputChange('enableQueryValidation', e?.target?.checked)}
          />
          
          <Checkbox
            label="Auto-build Query for Changes"
            description="Automatically regenerate query when service or application changes"
            checked={formData?.autoBuildQuery || false}
            onChange={(e) => handleInputChange('autoBuildQuery', e?.target?.checked)}
          />

          {formData?.sloType === 'composite' && (
            <Checkbox
              label="Include SLI Metadata in Query"
              description="Add comments with SLI names and weights for better query documentation"
              checked={formData?.includeSliMetadata || false}
              onChange={(e) => handleInputChange('includeSliMetadata', e?.target?.checked)}
            />
          )}
        </div>
      </div>
      {/* Supabase Metric Source Modal */}
      <SupabaseMetricSourceModal
        isOpen={showSupabaseModal}
        onClose={() => setShowSupabaseModal(false)}
        onSourceCreated={handleSupabaseSourceCreated}
      />
    </div>
  );
};

export default MetricQueryBuilderSection;