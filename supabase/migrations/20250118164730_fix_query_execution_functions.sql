-- Fix query execution functions to resolve ambiguous column reference errors
-- and improve SLI-based query generation

-- Fix the execute_raw_query function to avoid ambiguous column references
CREATE OR REPLACE FUNCTION public.execute_raw_query(query_text text)
RETURNS TABLE(query_result jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    sanitized_query TEXT;
    dynamic_result RECORD;
    results_array JSONB := '[]'::JSONB;
    single_result JSONB;
BEGIN
    -- Validate input
    IF query_text IS NULL OR LENGTH(TRIM(query_text)) = 0 THEN
        RAISE EXCEPTION 'Query text cannot be empty';
    END IF;

    -- Sanitize the query using existing function
    sanitized_query := public.sanitize_metric_query(query_text);
    
    -- Security check: Only allow SELECT statements and CTEs
    IF NOT (LOWER(TRIM(sanitized_query)) LIKE 'select %' OR LOWER(TRIM(sanitized_query)) LIKE 'with %') THEN
        RAISE EXCEPTION 'Only SELECT queries and CTEs are allowed';
    END IF;

    -- Check for dangerous operations
    IF sanitized_query ~* '\b(drop|delete|truncate|alter|create|insert|update|grant|revoke)\b' THEN
        RAISE EXCEPTION 'Dangerous operations are not allowed';
    END IF;

    -- Execute the query and return results as JSONB
    BEGIN
        -- Use dynamic SQL to execute the sanitized query
        FOR dynamic_result IN EXECUTE sanitized_query LOOP
            single_result := to_jsonb(dynamic_result);
            results_array := results_array || single_result;
        END LOOP;
        
        -- Return the results array as a single JSONB
        RETURN QUERY SELECT results_array;
        
    EXCEPTION
        WHEN OTHERS THEN
            -- Return error information as JSONB
            RETURN QUERY SELECT jsonb_build_object(
                'error', true,
                'message', SQLERRM,
                'code', SQLSTATE,
                'query', sanitized_query
            );
    END;
END;
$$;

-- Fix the get_sample_application_logs function with proper aliasing
CREATE OR REPLACE FUNCTION public.get_sample_application_logs(row_limit integer DEFAULT 5)
RETURNS TABLE(sample_result jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    sample_query TEXT;
BEGIN
    -- Validate limit
    IF row_limit <= 0 OR row_limit > 100 THEN
        row_limit := 5;
    END IF;

    sample_query := FORMAT($query$
        SELECT 
            "Timestamp",
            "RequestURL", 
            "ServiceName",
            "ResponseCode",
            "DurationMs",
            "ApplicationName"
        FROM public."dummy_application_logs"
        ORDER BY "Timestamp" DESC 
        LIMIT %s
    $query$, row_limit);

    -- Execute and return sample data with proper aliasing
    RETURN QUERY 
    SELECT eq.query_result as sample_result
    FROM public.execute_raw_query(sample_query) eq;
END;
$$;

-- Add a new function for SLI-enhanced query validation
CREATE OR REPLACE FUNCTION public.validate_and_execute_sli_query(
    query_text text,
    sli_data jsonb DEFAULT NULL
)
RETURNS TABLE(validation_result jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    sanitized_query TEXT;
    sli_service TEXT;
    sli_endpoint TEXT;
    sli_threshold NUMERIC;
    enhanced_query TEXT;
    query_result JSONB;
BEGIN
    -- Validate input
    IF query_text IS NULL OR LENGTH(TRIM(query_text)) = 0 THEN
        RAISE EXCEPTION 'Query text cannot be empty';
    END IF;

    -- Extract SLI information if provided
    IF sli_data IS NOT NULL THEN
        sli_service := sli_data->>'service';
        sli_endpoint := sli_data->>'sliUrl';
        sli_threshold := (sli_data->>'threshold')::NUMERIC;
        
        -- Enhance query with SLI context
        enhanced_query := REPLACE(query_text, '${SERVICE_FILTER}', 
            CASE WHEN sli_service IS NOT NULL 
                 THEN FORMAT(' AND "ServiceName" ILIKE ''%%%s%%''', sli_service)
                 ELSE ''
            END
        );
        
        enhanced_query := REPLACE(enhanced_query, '${ENDPOINT_FILTER}', 
            CASE WHEN sli_endpoint IS NOT NULL 
                 THEN FORMAT(' AND "RequestURL" = ''%s''', sli_endpoint)
                 ELSE ''
            END
        );
        
        enhanced_query := REPLACE(enhanced_query, '${THRESHOLD}', 
            COALESCE(sli_threshold::TEXT, '100')
        );
    ELSE
        enhanced_query := query_text;
    END IF;

    -- Execute the enhanced query
    SELECT eq.query_result INTO query_result
    FROM public.execute_raw_query(enhanced_query) eq
    LIMIT 1;

    -- Return validation result with metadata
    RETURN QUERY SELECT jsonb_build_object(
        'success', NOT (query_result ? 'error'),
        'data', CASE WHEN query_result ? 'error' THEN NULL ELSE query_result END,
        'error', CASE WHEN query_result ? 'error' THEN query_result->'message' ELSE NULL END,
        'enhanced_query', enhanced_query,
        'sli_context', sli_data,
        'execution_time', EXTRACT(EPOCH FROM NOW()) * 1000
    );
END;
$$;

-- Add a function for testing SLO queries with sample data
CREATE OR REPLACE FUNCTION public.test_slo_query_execution(
    metric_type text DEFAULT 'latency',
    sli_data jsonb DEFAULT NULL
)
RETURNS TABLE(test_result jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    test_query TEXT;
    sli_service TEXT := COALESCE(sli_data->>'service', 'order-service');
    sli_endpoint TEXT := COALESCE(sli_data->>'sliUrl', '/api/order');
    sli_threshold NUMERIC := COALESCE((sli_data->>'threshold')::NUMERIC, 100);
BEGIN
    -- Generate test query based on metric type and SLI data
    CASE metric_type
        WHEN 'availability' THEN
            test_query := FORMAT($query$
                SELECT
                  COUNT(*) FILTER (
                    WHERE "RequestURL" = '%s'
                      AND "ResponseCode" < 500
                  ) AS good_events,
                  COUNT(*) FILTER (
                    WHERE "RequestURL" = '%s'
                  ) AS total_events,
                  (
                    COUNT(*) FILTER (
                      WHERE "RequestURL" = '%s'
                        AND "ResponseCode" < 500
                    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '%s'), 0)
                  ) * 100 AS slo_percentage
                FROM public."dummy_application_logs"
                WHERE "Timestamp" >= NOW() - INTERVAL '5 minutes'
                  AND "ServiceName" ILIKE '%%%s%%'
            $query$, sli_endpoint, sli_endpoint, sli_endpoint, sli_endpoint, sli_service);
            
        WHEN 'latency' THEN
            test_query := FORMAT($query$
                SELECT
                  COUNT(*) FILTER (
                    WHERE "RequestURL" = '%s'
                      AND "DurationMs" <= %s
                  ) AS good_events,
                  COUNT(*) FILTER (
                    WHERE "RequestURL" = '%s'
                  ) AS total_events,
                  (
                    COUNT(*) FILTER (
                      WHERE "RequestURL" = '%s'
                        AND "DurationMs" <= %s
                    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '%s'), 0)
                  ) * 100 AS slo_percentage
                FROM public."dummy_application_logs"
                WHERE "Timestamp" >= NOW() - INTERVAL '5 minutes'
                  AND "ServiceName" ILIKE '%%%s%%'
            $query$, sli_endpoint, sli_threshold, sli_endpoint, sli_endpoint, sli_threshold, sli_endpoint, sli_service);
            
        WHEN 'error_rate' THEN
            test_query := FORMAT($query$
                SELECT
                  COUNT(*) FILTER (
                    WHERE "RequestURL" = '%s'
                      AND "ResponseCode" < 400
                  ) AS good_events,
                  COUNT(*) FILTER (
                    WHERE "RequestURL" = '%s'
                  ) AS total_events,
                  (
                    COUNT(*) FILTER (
                      WHERE "RequestURL" = '%s'
                        AND "ResponseCode" < 400
                    )::float / NULLIF(COUNT(*) FILTER (WHERE "RequestURL" = '%s'), 0)
                  ) * 100 AS slo_percentage
                FROM public."dummy_application_logs"
                WHERE "Timestamp" >= NOW() - INTERVAL '5 minutes'
                  AND "ServiceName" ILIKE '%%%s%%'
            $query$, sli_endpoint, sli_endpoint, sli_endpoint, sli_endpoint, sli_service);
            
        ELSE
            RAISE EXCEPTION 'Unknown metric type: %', metric_type;
    END CASE;

    -- Execute the test query and return results
    RETURN QUERY 
    SELECT vr.validation_result as test_result
    FROM public.validate_and_execute_sli_query(test_query, sli_data) vr;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.execute_raw_query(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_sample_application_logs(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_and_execute_sli_query(text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.test_slo_query_execution(text, jsonb) TO authenticated;

-- Add helpful comments
COMMENT ON FUNCTION public.execute_raw_query(text) IS 'Safely execute raw SQL queries with validation and security checks';
COMMENT ON FUNCTION public.get_sample_application_logs(integer) IS 'Get sample application log data for query building assistance';
COMMENT ON FUNCTION public.validate_and_execute_sli_query(text, jsonb) IS 'Execute queries with SLI context enhancement and validation';
COMMENT ON FUNCTION public.test_slo_query_execution(text, jsonb) IS 'Test SLO calculation queries with sample data and SLI context';