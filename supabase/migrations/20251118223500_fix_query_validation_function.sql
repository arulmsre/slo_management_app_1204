-- Migration to fix missing validate_slo_query_syntax function and related query validation issues
-- Schema Analysis: Adding missing function to existing SLO monitoring system
-- Integration Type: Enhancement to existing query execution functionality
-- Dependencies: Existing tables (slos, slis, dummy_application_logs)

-- Create the missing validate_slo_query_syntax function
CREATE OR REPLACE FUNCTION public.validate_slo_query_syntax(
    query_text TEXT,
    sli_context JSONB DEFAULT NULL
)
RETURNS TABLE(
    success BOOLEAN,
    message TEXT,
    enhanced_query TEXT,
    sli_context JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    validation_result BOOLEAN := false;
    error_message TEXT := '';
    enhanced_sql TEXT := '';
    processed_context JSONB := '{}';
BEGIN
    -- Initialize return values
    success := false;
    message := 'Query validation failed';
    enhanced_query := query_text;
    sli_context := COALESCE(sli_context, '{}');

    -- Basic null and empty validation
    IF query_text IS NULL OR trim(query_text) = '' THEN
        message := 'Query text cannot be null or empty';
        RETURN NEXT;
        RETURN;
    END IF;

    -- Validate query is a SELECT statement
    IF NOT (lower(trim(query_text)) LIKE 'select%' OR lower(trim(query_text)) LIKE 'with%') THEN
        message := 'Only SELECT queries and CTEs (WITH clauses) are allowed';
        RETURN NEXT;
        RETURN;
    END IF;

    -- Check for dangerous operations
    IF query_text ~* '\b(drop|delete|truncate|alter|create|insert|update|grant|revoke|exec|execute)\s+' THEN
        message := 'Query contains potentially dangerous operations. Only SELECT queries are allowed.';
        RETURN NEXT;
        RETURN;
    END IF;

    -- Validate SLO-specific requirements
    IF query_text ~* '\b(slo_percentage|good_events|total_events|dummy_application_logs)\b' THEN
        -- Check for required SLO calculation elements
        IF NOT (query_text ~* '\bcount\s*\(\s*\*\s*\)' AND query_text ~* '\bfilter\s*\(') THEN
            message := 'SLO query missing required elements: COUNT(*) and FILTER clause';
            RETURN NEXT;
            RETURN;
        END IF;

        -- Check for proper table reference
        IF NOT (query_text ~* '\bdummy_application_logs\b' OR query_text ~* '\bapplication_logs\b') THEN
            message := 'SLO queries must reference application logs table';
            RETURN NEXT;
            RETURN;
        END IF;
    END IF;

    -- Enhance query with SLI context if provided
    IF sli_context IS NOT NULL AND jsonb_typeof(sli_context) = 'object' THEN
        processed_context := sli_context;
        
        -- Extract SLI parameters for query enhancement
        IF sli_context ? 'service_name' OR sli_context ? 'sli_url' THEN
            enhanced_sql := query_text;
            
            -- Add service filter if provided
            IF sli_context ? 'service_name' AND sli_context->>'service_name' != '' THEN
                IF query_text ~* '\bwhere\b' THEN
                    enhanced_sql := regexp_replace(enhanced_sql, '\bwhere\b', 
                        format('WHERE service_name = %L AND', sli_context->>'service_name'), 'i');
                ELSE
                    enhanced_sql := enhanced_sql || format(' WHERE service_name = %L', sli_context->>'service_name');
                END IF;
            END IF;

            -- Add URL filter if provided
            IF sli_context ? 'sli_url' AND sli_context->>'sli_url' != '' THEN
                IF enhanced_sql ~* '\bwhere\b' THEN
                    enhanced_sql := regexp_replace(enhanced_sql, '\bwhere\b', 
                        format('WHERE endpoint = %L AND', sli_context->>'sli_url'), 'i');
                ELSE
                    enhanced_sql := enhanced_sql || format(' WHERE endpoint = %L', sli_context->>'sli_url');
                END IF;
            END IF;
        END IF;
    END IF;

    -- If we reach here, validation passed
    success := true;
    message := 'Query validation successful';
    enhanced_query := COALESCE(enhanced_sql, query_text);

    RETURN NEXT;
    RETURN;

EXCEPTION
    WHEN OTHERS THEN
        success := false;
        message := format('Query validation error: %s', SQLERRM);
        enhanced_query := query_text;
        sli_context := COALESCE(sli_context, '{}');
        RETURN NEXT;
        RETURN;
END;
$func$;

-- Create enhanced SLI-aware query execution function
CREATE OR REPLACE FUNCTION public.execute_sli_enhanced_query(
    metric_type TEXT DEFAULT 'availability',
    sli_data JSONB DEFAULT NULL
)
RETURNS TABLE(
    success BOOLEAN,
    data JSONB,
    error TEXT,
    execution_time BIGINT,
    enhanced_query TEXT,
    sli_context JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    start_time BIGINT;
    end_time BIGINT;
    query_sql TEXT;
    result_data JSONB;
    service_filter TEXT;
    url_filter TEXT;
    target_value NUMERIC;
BEGIN
    start_time := extract(epoch from now()) * 1000;
    
    -- Initialize return values
    success := false;
    data := '[]';
    error := NULL;
    execution_time := 0;
    enhanced_query := '';
    sli_context := COALESCE(sli_data, '{}');

    -- Extract SLI parameters
    service_filter := CASE WHEN sli_data ? 'service_name' THEN sli_data->>'service_name' ELSE NULL END;
    url_filter := CASE WHEN sli_data ? 'sli_url' THEN sli_data->>'sli_url' ELSE NULL END;
    target_value := CASE WHEN sli_data ? 'target' THEN (sli_data->>'target')::NUMERIC ELSE 200 END;

    -- Generate metric-specific query
    CASE lower(metric_type)
        WHEN 'availability' THEN
            query_sql := format(
                'SELECT 
                    ROUND(
                        (COUNT(*) FILTER (WHERE status_code < 400) * 100.0 / NULLIF(COUNT(*), 0))::NUMERIC, 2
                    ) as availability_percentage,
                    COUNT(*) as total_requests,
                    COUNT(*) FILTER (WHERE status_code < 400) as successful_requests,
                    COUNT(*) FILTER (WHERE status_code >= 400) as failed_requests
                FROM dummy_application_logs 
                WHERE timestamp >= NOW() - INTERVAL ''1 hour''
                %s %s',
                CASE WHEN service_filter IS NOT NULL THEN format(' AND service_name = %L', service_filter) ELSE '' END,
                CASE WHEN url_filter IS NOT NULL THEN format(' AND endpoint = %L', url_filter) ELSE '' END
            );

        WHEN 'latency' THEN
            query_sql := format(
                'SELECT 
                    ROUND(
                        (COUNT(*) FILTER (WHERE response_time_ms <= %s) * 100.0 / NULLIF(COUNT(*), 0))::NUMERIC, 2
                    ) as latency_percentage,
                    ROUND(AVG(response_time_ms)::NUMERIC, 2) as avg_response_time,
                    COUNT(*) as total_requests,
                    COUNT(*) FILTER (WHERE response_time_ms <= %s) as fast_requests
                FROM dummy_application_logs 
                WHERE timestamp >= NOW() - INTERVAL ''1 hour''
                %s %s',
                target_value, target_value,
                CASE WHEN service_filter IS NOT NULL THEN format(' AND service_name = %L', service_filter) ELSE '' END,
                CASE WHEN url_filter IS NOT NULL THEN format(' AND endpoint = %L', url_filter) ELSE '' END
            );

        WHEN 'error_rate' THEN
            query_sql := format(
                'SELECT 
                    ROUND(
                        (COUNT(*) FILTER (WHERE status_code >= 400) * 100.0 / NULLIF(COUNT(*), 0))::NUMERIC, 2
                    ) as error_rate_percentage,
                    COUNT(*) as total_requests,
                    COUNT(*) FILTER (WHERE status_code >= 400) as error_requests,
                    COUNT(*) FILTER (WHERE status_code < 400) as success_requests
                FROM dummy_application_logs 
                WHERE timestamp >= NOW() - INTERVAL ''1 hour''
                %s %s',
                CASE WHEN service_filter IS NOT NULL THEN format(' AND service_name = %L', service_filter) ELSE '' END,
                CASE WHEN url_filter IS NOT NULL THEN format(' AND endpoint = %L', url_filter) ELSE '' END
            );

        ELSE
            error := format('Unsupported metric type: %s', metric_type);
            execution_time := extract(epoch from now()) * 1000 - start_time;
            RETURN NEXT;
            RETURN;
    END CASE;

    enhanced_query := query_sql;

    -- Execute the query
    BEGIN
        EXECUTE format('SELECT to_jsonb(array_agg(row_to_json(t))) FROM (%s) t', query_sql) INTO result_data;
        
        success := true;
        data := COALESCE(result_data, '[]');
        
    EXCEPTION
        WHEN OTHERS THEN
            success := false;
            error := format('Query execution failed: %s', SQLERRM);
            data := '[]';
    END;

    end_time := extract(epoch from now()) * 1000;
    execution_time := end_time - start_time;

    RETURN NEXT;
    RETURN;
END;
$func$;

-- Create safe SLO calculation functions to replace problematic direct queries
CREATE OR REPLACE FUNCTION public.calculate_slo_availability(
    service_filter TEXT DEFAULT NULL,
    url_filter TEXT DEFAULT NULL,
    time_window_minutes INTEGER DEFAULT 60
)
RETURNS TABLE(
    availability_percentage NUMERIC,
    total_requests BIGINT,
    successful_requests BIGINT,
    failed_requests BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
BEGIN
    RETURN QUERY
    SELECT 
        ROUND(
            (COUNT(*) FILTER (WHERE dal.status_code < 400) * 100.0 / NULLIF(COUNT(*), 0))::NUMERIC, 2
        ) as availability_percentage,
        COUNT(*) as total_requests,
        COUNT(*) FILTER (WHERE dal.status_code < 400) as successful_requests,
        COUNT(*) FILTER (WHERE dal.status_code >= 400) as failed_requests
    FROM dummy_application_logs dal
    WHERE dal.timestamp >= NOW() - (time_window_minutes || ' minutes')::INTERVAL
        AND (service_filter IS NULL OR dal.service_name = service_filter)
        AND (url_filter IS NULL OR dal.endpoint = url_filter);
END;
$func$;

CREATE OR REPLACE FUNCTION public.calculate_slo_latency(
    service_filter TEXT DEFAULT NULL,
    url_filter TEXT DEFAULT NULL,
    time_window_minutes INTEGER DEFAULT 60,
    latency_threshold NUMERIC DEFAULT 200
)
RETURNS TABLE(
    latency_percentage NUMERIC,
    avg_response_time NUMERIC,
    total_requests BIGINT,
    fast_requests BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
BEGIN
    RETURN QUERY
    SELECT 
        ROUND(
            (COUNT(*) FILTER (WHERE dal.response_time_ms <= latency_threshold) * 100.0 / NULLIF(COUNT(*), 0))::NUMERIC, 2
        ) as latency_percentage,
        ROUND(AVG(dal.response_time_ms)::NUMERIC, 2) as avg_response_time,
        COUNT(*) as total_requests,
        COUNT(*) FILTER (WHERE dal.response_time_ms <= latency_threshold) as fast_requests
    FROM dummy_application_logs dal
    WHERE dal.timestamp >= NOW() - (time_window_minutes || ' minutes')::INTERVAL
        AND (service_filter IS NULL OR dal.service_name = service_filter)
        AND (url_filter IS NULL OR dal.endpoint = url_filter);
END;
$func$;

CREATE OR REPLACE FUNCTION public.calculate_slo_error_rate(
    service_filter TEXT DEFAULT NULL,
    url_filter TEXT DEFAULT NULL,
    time_window_minutes INTEGER DEFAULT 60
)
RETURNS TABLE(
    error_rate_percentage NUMERIC,
    total_requests BIGINT,
    error_requests BIGINT,
    success_requests BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
BEGIN
    RETURN QUERY
    SELECT 
        ROUND(
            (COUNT(*) FILTER (WHERE dal.status_code >= 400) * 100.0 / NULLIF(COUNT(*), 0))::NUMERIC, 2
        ) as error_rate_percentage,
        COUNT(*) as total_requests,
        COUNT(*) FILTER (WHERE dal.status_code >= 400) as error_requests,
        COUNT(*) FILTER (WHERE dal.status_code < 400) as success_requests
    FROM dummy_application_logs dal
    WHERE dal.timestamp >= NOW() - (time_window_minutes || ' minutes')::INTERVAL
        AND (service_filter IS NULL OR dal.service_name = service_filter)
        AND (url_filter IS NULL OR dal.endpoint = url_filter);
END;
$func$;

-- Add proper comments for documentation
COMMENT ON FUNCTION public.validate_slo_query_syntax(TEXT, JSONB) IS 
'Validates SLO query syntax and enhances queries with SLI context. Returns validation result with enhanced query.';

COMMENT ON FUNCTION public.execute_sli_enhanced_query(TEXT, JSONB) IS 
'Executes SLI-enhanced queries with proper metric type routing and SLI context integration.';

COMMENT ON FUNCTION public.calculate_slo_availability(TEXT, TEXT, INTEGER) IS 
'Calculates SLO availability percentage with optional service and URL filtering.';

COMMENT ON FUNCTION public.calculate_slo_latency(TEXT, TEXT, INTEGER, NUMERIC) IS 
'Calculates SLO latency percentage with configurable threshold and filtering options.';

COMMENT ON FUNCTION public.calculate_slo_error_rate(TEXT, TEXT, INTEGER) IS 
'Calculates SLO error rate percentage with optional service and URL filtering.';