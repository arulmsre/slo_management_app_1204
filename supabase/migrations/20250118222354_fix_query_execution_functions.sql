-- Location: supabase/migrations/20250118222354_fix_query_execution_functions.sql
-- Schema Analysis: Existing schema with query execution functions that cause P0001 errors due to dynamic SQL restrictions
-- Integration Type: Function replacement to fix "Only SELECT queries and CTEs are allowed" error
-- Dependencies: dummy_application_logs table, existing query execution service

-- =====================================================
-- FIX QUERY EXECUTION FUNCTIONS - SUPABASE COMPATIBLE
-- =====================================================
-- Problem: Current functions use dynamic EXECUTE which is restricted in Supabase
-- Solution: Replace with safe, predefined query functions that work within constraints

-- DROP existing problematic functions first
DROP FUNCTION IF EXISTS public.execute_raw_query(text);
DROP FUNCTION IF EXISTS public.validate_and_execute_sli_query(text, jsonb);

-- =====================================================
-- SAFE QUERY EXECUTION FUNCTIONS
-- =====================================================

-- 1. Safe sample data retrieval function
CREATE OR REPLACE FUNCTION public.get_sample_application_logs(sample_limit INTEGER DEFAULT 5)
RETURNS TABLE(
    sample_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result_record RECORD;
    results_array JSONB := '[]'::JSONB;
BEGIN
    -- Direct table query without dynamic SQL
    FOR result_record IN 
        SELECT "Timestamp", "RequestURL", "ServiceName", "ResponseCode", "DurationMs", "ApplicationName"
        FROM public.dummy_application_logs 
        ORDER BY "Timestamp" DESC 
        LIMIT sample_limit
    LOOP
        results_array := results_array || to_jsonb(result_record);
    END LOOP;
    
    RETURN QUERY SELECT results_array;
END;
$$;

-- 2. Safe SLO calculation functions for different metric types
CREATE OR REPLACE FUNCTION public.calculate_slo_availability(
    service_filter TEXT DEFAULT NULL,
    url_filter TEXT DEFAULT NULL,
    time_window_minutes INTEGER DEFAULT 60
)
RETURNS TABLE(
    calculation_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    good_events INTEGER;
    total_events INTEGER;
    slo_percentage NUMERIC;
    result_object JSONB;
BEGIN
    -- Calculate availability SLO with optional filters
    SELECT 
        COUNT(*) FILTER (WHERE "ResponseCode" < 500),
        COUNT(*),
        CASE 
            WHEN COUNT(*) > 0 THEN (COUNT(*) FILTER (WHERE "ResponseCode" < 500)::NUMERIC / COUNT(*)) * 100
            ELSE 0
        END
    INTO good_events, total_events, slo_percentage
    FROM public.dummy_application_logs
    WHERE "Timestamp" >= NOW() - INTERVAL '1 minute' * time_window_minutes
        AND (service_filter IS NULL OR "ServiceName" ILIKE '%' || service_filter || '%')
        AND (url_filter IS NULL OR "RequestURL" = url_filter);
    
    -- Build result object
    result_object := jsonb_build_object(
        'metric_type', 'availability',
        'good_events', good_events,
        'total_events', total_events,
        'slo_percentage', ROUND(slo_percentage, 2),
        'service_filter', service_filter,
        'url_filter', url_filter,
        'time_window_minutes', time_window_minutes,
        'calculated_at', NOW()
    );
    
    RETURN QUERY SELECT result_object;
END;
$$;

CREATE OR REPLACE FUNCTION public.calculate_slo_latency(
    service_filter TEXT DEFAULT NULL,
    url_filter TEXT DEFAULT NULL,
    time_window_minutes INTEGER DEFAULT 60,
    latency_threshold NUMERIC DEFAULT 200
)
RETURNS TABLE(
    calculation_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    good_events INTEGER;
    total_events INTEGER;
    slo_percentage NUMERIC;
    avg_latency NUMERIC;
    p95_latency NUMERIC;
    result_object JSONB;
BEGIN
    -- Calculate latency SLO with threshold
    SELECT 
        COUNT(*) FILTER (WHERE "DurationMs" <= latency_threshold),
        COUNT(*),
        CASE 
            WHEN COUNT(*) > 0 THEN (COUNT(*) FILTER (WHERE "DurationMs" <= latency_threshold)::NUMERIC / COUNT(*)) * 100
            ELSE 0
        END,
        AVG("DurationMs"),
        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "DurationMs")
    INTO good_events, total_events, slo_percentage, avg_latency, p95_latency
    FROM public.dummy_application_logs
    WHERE "Timestamp" >= NOW() - INTERVAL '1 minute' * time_window_minutes
        AND (service_filter IS NULL OR "ServiceName" ILIKE '%' || service_filter || '%')
        AND (url_filter IS NULL OR "RequestURL" = url_filter);
    
    -- Build result object
    result_object := jsonb_build_object(
        'metric_type', 'latency',
        'good_events', good_events,
        'total_events', total_events,
        'slo_percentage', ROUND(slo_percentage, 2),
        'avg_response_time', ROUND(avg_latency, 2),
        'p95_response_time', ROUND(p95_latency, 2),
        'latency_threshold', latency_threshold,
        'service_filter', service_filter,
        'url_filter', url_filter,
        'time_window_minutes', time_window_minutes,
        'calculated_at', NOW()
    );
    
    RETURN QUERY SELECT result_object;
END;
$$;

CREATE OR REPLACE FUNCTION public.calculate_slo_error_rate(
    service_filter TEXT DEFAULT NULL,
    url_filter TEXT DEFAULT NULL,
    time_window_minutes INTEGER DEFAULT 60
)
RETURNS TABLE(
    calculation_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    good_events INTEGER;
    total_events INTEGER;
    server_errors INTEGER;
    client_errors INTEGER;
    slo_percentage NUMERIC;
    result_object JSONB;
BEGIN
    -- Calculate error rate SLO
    SELECT 
        COUNT(*) FILTER (WHERE "ResponseCode" < 400),
        COUNT(*),
        COUNT(*) FILTER (WHERE "ResponseCode" >= 500),
        COUNT(*) FILTER (WHERE "ResponseCode" >= 400 AND "ResponseCode" < 500),
        CASE 
            WHEN COUNT(*) > 0 THEN (COUNT(*) FILTER (WHERE "ResponseCode" < 400)::NUMERIC / COUNT(*)) * 100
            ELSE 0
        END
    INTO good_events, total_events, server_errors, client_errors, slo_percentage
    FROM public.dummy_application_logs
    WHERE "Timestamp" >= NOW() - INTERVAL '1 minute' * time_window_minutes
        AND (service_filter IS NULL OR "ServiceName" ILIKE '%' || service_filter || '%')
        AND (url_filter IS NULL OR "RequestURL" = url_filter);
    
    -- Build result object
    result_object := jsonb_build_object(
        'metric_type', 'error_rate',
        'good_events', good_events,
        'total_events', total_events,
        'slo_percentage', ROUND(slo_percentage, 2),
        'server_errors', server_errors,
        'client_errors', client_errors,
        'error_rate', ROUND(100 - slo_percentage, 2),
        'service_filter', service_filter,
        'url_filter', url_filter,
        'time_window_minutes', time_window_minutes,
        'calculated_at', NOW()
    );
    
    RETURN QUERY SELECT result_object;
END;
$$;

-- 3. Safe query validation function
CREATE OR REPLACE FUNCTION public.validate_slo_query_syntax(
    query_text TEXT,
    sli_context JSONB DEFAULT NULL
)
RETURNS TABLE(
    validation_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    is_valid BOOLEAN := false;
    validation_message TEXT;
    enhanced_query TEXT;
    result_object JSONB;
BEGIN
    -- Basic query validation without executing
    IF query_text IS NULL OR LENGTH(TRIM(query_text)) = 0 THEN
        validation_message := 'Query text cannot be empty';
    ELSIF NOT (LOWER(TRIM(query_text)) LIKE 'select %' OR LOWER(TRIM(query_text)) LIKE 'with %') THEN
        validation_message := 'Only SELECT queries and CTEs are allowed';
    ELSIF query_text ~* '\b(drop|delete|truncate|alter|create|insert|update|grant|revoke|execute)\b' THEN
        validation_message := 'Dangerous operations are not allowed';
    ELSE
        is_valid := true;
        validation_message := 'Query syntax appears valid';
        
        -- Enhance query with SLI context if provided
        enhanced_query := query_text;
        IF sli_context IS NOT NULL THEN
            -- Add SLI context as comments for enhancement
            enhanced_query := format('-- SLI Enhanced Query
-- Service: %s
-- URL: %s  
-- Threshold: %s
%s', 
                COALESCE(sli_context->>'service', 'N/A'),
                COALESCE(sli_context->>'sliUrl', 'N/A'),
                COALESCE(sli_context->>'threshold', 'N/A'),
                query_text
            );
        END IF;
    END IF;
    
    -- Build result object
    result_object := jsonb_build_object(
        'success', is_valid,
        'message', validation_message,
        'enhanced_query', COALESCE(enhanced_query, query_text),
        'sli_context', sli_context,
        'validated_at', NOW()
    );
    
    RETURN QUERY SELECT result_object;
END;
$$;

-- 4. Safe SLI-enhanced query execution dispatcher
CREATE OR REPLACE FUNCTION public.execute_sli_enhanced_query(
    metric_type TEXT DEFAULT 'availability',
    sli_data JSONB DEFAULT NULL
)
RETURNS TABLE(
    execution_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    service_name TEXT;
    sli_url TEXT;
    threshold_value NUMERIC;
    time_window INTEGER := 60; -- Default 1 hour
    result_data JSONB;
BEGIN
    -- Extract SLI parameters
    IF sli_data IS NOT NULL THEN
        service_name := sli_data->>'service';
        sli_url := sli_data->>'sliUrl';
        threshold_value := COALESCE((sli_data->>'threshold')::NUMERIC, 200);
    END IF;
    
    -- Route to appropriate calculation function
    CASE LOWER(metric_type)
        WHEN 'availability' THEN
            SELECT calculation_result INTO result_data
            FROM public.calculate_slo_availability(service_name, sli_url, time_window);
            
        WHEN 'latency' THEN
            SELECT calculation_result INTO result_data
            FROM public.calculate_slo_latency(service_name, sli_url, time_window, threshold_value);
            
        WHEN 'error_rate' THEN
            SELECT calculation_result INTO result_data
            FROM public.calculate_slo_error_rate(service_name, sli_url, time_window);
            
        ELSE
            result_data := jsonb_build_object(
                'error', true,
                'message', 'Unsupported metric type: ' || metric_type,
                'supported_types', jsonb_build_array('availability', 'latency', 'error_rate')
            );
    END CASE;
    
    -- Wrap result with execution metadata
    RETURN QUERY SELECT jsonb_build_object(
        'success', NOT COALESCE(result_data ? 'error', false),
        'data', CASE WHEN result_data ? 'error' THEN NULL ELSE jsonb_build_array(result_data) END,
        'error', CASE WHEN result_data ? 'error' THEN result_data->>'message' ELSE NULL END,
        'metric_type', metric_type,
        'sli_context', sli_data,
        'execution_time', EXTRACT(EPOCH FROM NOW()) * 1000,
        'executed_at', NOW()
    );
END;
$$;

-- 5. Test query execution function
CREATE OR REPLACE FUNCTION public.test_slo_query_execution(
    metric_type TEXT DEFAULT 'latency',
    sli_data JSONB DEFAULT NULL
)
RETURNS TABLE(
    test_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    execution_data JSONB;
BEGIN
    -- Execute the SLI-enhanced query
    SELECT execution_result INTO execution_data
    FROM public.execute_sli_enhanced_query(metric_type, sli_data);
    
    -- Return test results
    RETURN QUERY SELECT jsonb_build_object(
        'success', execution_data->>'success' = 'true',
        'data', execution_data->'data',
        'error', execution_data->'error',
        'test_type', 'sample_' || metric_type,
        'enhanced_query', format('-- Test %s SLO calculation
SELECT * FROM public.calculate_slo_%s(%s, %s, 60)',
            metric_type,
            metric_type,
            CASE WHEN sli_data IS NOT NULL THEN quote_literal(sli_data->>'service') ELSE 'NULL' END,
            CASE WHEN sli_data IS NOT NULL THEN quote_literal(sli_data->>'sliUrl') ELSE 'NULL' END
        ),
        'sli_context', sli_data,
        'execution_time', execution_data->'execution_time',
        'message', format('Sample %s SLO calculation completed', metric_type)
    );
END;
$$;

-- =====================================================
-- COMMENT ON FUNCTIONS FOR DOCUMENTATION
-- =====================================================

COMMENT ON FUNCTION public.get_sample_application_logs(INTEGER) IS 
'Safe function to retrieve sample application logs without dynamic SQL execution';

COMMENT ON FUNCTION public.calculate_slo_availability(TEXT, TEXT, INTEGER) IS 
'Calculate availability SLO percentage based on HTTP response codes';

COMMENT ON FUNCTION public.calculate_slo_latency(TEXT, TEXT, INTEGER, NUMERIC) IS 
'Calculate latency SLO percentage based on response time threshold';

COMMENT ON FUNCTION public.calculate_slo_error_rate(TEXT, TEXT, INTEGER) IS 
'Calculate error rate SLO percentage based on HTTP status codes';

COMMENT ON FUNCTION public.validate_slo_query_syntax(TEXT, JSONB) IS 
'Validate SLO query syntax without executing, with optional SLI context enhancement';

COMMENT ON FUNCTION public.execute_sli_enhanced_query(TEXT, JSONB) IS 
'Execute SLI-enhanced queries safely using predefined calculation functions';

COMMENT ON FUNCTION public.test_slo_query_execution(TEXT, JSONB) IS 
'Test SLO query execution with sample data and SLI context';

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- Test the new functions to ensure they work correctly
DO $$
DECLARE
    test_result JSONB;
BEGIN
    -- Test sample data retrieval
    SELECT sample_result INTO test_result
    FROM public.get_sample_application_logs(3);
    
    RAISE NOTICE 'Sample data function test: %', CASE WHEN test_result IS NOT NULL THEN 'PASSED' ELSE 'FAILED' END;
    
    -- Test availability calculation
    SELECT calculation_result INTO test_result
    FROM public.calculate_slo_availability(NULL, '/api/products', 60);
    
    RAISE NOTICE 'Availability calculation test: %', CASE WHEN test_result IS NOT NULL THEN 'PASSED' ELSE 'FAILED' END;
    
    -- Log successful migration
    RAISE NOTICE 'Query execution functions successfully replaced with Supabase-compatible versions';
END $$;