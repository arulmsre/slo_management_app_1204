-- Location: supabase/migrations/20250118160730_add_query_execution_functions.sql
-- Schema Analysis: Existing SLO management system with monitoring functions
-- Integration Type: Extension - Adding query execution capabilities
-- Dependencies: Existing dummy_application_logs table, sanitize_metric_query function

-- Create the missing execute_raw_query function for SLO query validation
CREATE OR REPLACE FUNCTION public.execute_raw_query(query_text TEXT)
RETURNS TABLE(result JSONB)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    sanitized_query TEXT;
    query_result RECORD;
    results_json JSONB := '[]'::JSONB;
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
        FOR query_result IN EXECUTE sanitized_query LOOP
            results_json := results_json || to_jsonb(query_result);
        END LOOP;
        
        RETURN QUERY SELECT results_json;
        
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
$func$;

-- Create validate_and_execute_query function for additional validation
CREATE OR REPLACE FUNCTION public.validate_and_execute_query(query_text TEXT)
RETURNS TABLE(result JSONB)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    validation_result BOOLEAN;
    sanitized_query TEXT;
BEGIN
    -- Validate input
    IF query_text IS NULL OR LENGTH(TRIM(query_text)) = 0 THEN
        RETURN QUERY SELECT jsonb_build_object(
            'error', true,
            'message', 'Query text cannot be empty',
            'code', 'INVALID_INPUT'
        );
        RETURN;
    END IF;

    -- First sanitize the query
    sanitized_query := public.sanitize_metric_query(query_text);
    
    -- Validate query format
    validation_result := public.validate_metric_query_format(sanitized_query);
    
    IF NOT validation_result THEN
        RETURN QUERY SELECT jsonb_build_object(
            'error', true,
            'message', 'Invalid query format. Only SELECT statements with proper SLO structure are allowed.',
            'code', 'INVALID_FORMAT'
        );
        RETURN;
    END IF;

    -- If validation passes, execute the query
    RETURN QUERY SELECT result FROM public.execute_raw_query(sanitized_query);
END;
$func$;

-- Create a helper function to test SLO queries specifically
CREATE OR REPLACE FUNCTION public.test_slo_query_execution(
    metric_type TEXT DEFAULT 'latency',
    endpoint_filter TEXT DEFAULT '/api/order',
    threshold_value INTEGER DEFAULT 100
)
RETURNS TABLE(result JSONB)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    sample_query TEXT;
BEGIN
    -- Build sample query based on metric type
    CASE metric_type
        WHEN 'latency' THEN
            sample_query := FORMAT($query$
                SELECT
                    COUNT(*) FILTER (
                        WHERE "RequestURL" = %L AND "DurationMs" <= %s
                    ) AS good_events,
                    COUNT(*) AS total_events,
                    (
                        COUNT(*) FILTER (
                            WHERE "RequestURL" = %L AND "DurationMs" <= %s
                        )::float / NULLIF(COUNT(*), 0)
                    ) * 100 AS slo_percentage
                FROM public."dummy_application_logs"
                WHERE "Timestamp" >= NOW() - INTERVAL '5 minutes'
                LIMIT 10
            $query$, endpoint_filter, threshold_value, endpoint_filter, threshold_value);
            
        WHEN 'availability' THEN
            sample_query := FORMAT($query$
                SELECT
                    COUNT(*) FILTER (
                        WHERE "RequestURL" = %L AND "ResponseCode" < 500
                    ) AS good_events,
                    COUNT(*) AS total_events,
                    (
                        COUNT(*) FILTER (
                            WHERE "RequestURL" = %L AND "ResponseCode" < 500
                        )::float / NULLIF(COUNT(*), 0)
                    ) * 100 AS slo_percentage
                FROM public."dummy_application_logs"
                WHERE "Timestamp" >= NOW() - INTERVAL '5 minutes'
                LIMIT 10
            $query$, endpoint_filter, endpoint_filter);
            
        WHEN 'error_rate' THEN
            sample_query := FORMAT($query$
                SELECT
                    COUNT(*) FILTER (
                        WHERE "RequestURL" = %L AND "ResponseCode" < 400
                    ) AS good_events,
                    COUNT(*) AS total_events,
                    (
                        COUNT(*) FILTER (
                            WHERE "RequestURL" = %L AND "ResponseCode" < 400
                        )::float / NULLIF(COUNT(*), 0)
                    ) * 100 AS slo_percentage
                FROM public."dummy_application_logs"
                WHERE "Timestamp" >= NOW() - INTERVAL '5 minutes'
                LIMIT 10
            $query$, endpoint_filter, endpoint_filter);
            
        ELSE
            RETURN QUERY SELECT jsonb_build_object(
                'error', true,
                'message', 'Invalid metric type. Use: latency, availability, or error_rate',
                'code', 'INVALID_METRIC_TYPE'
            );
            RETURN;
    END CASE;

    -- Execute the sample query
    RETURN QUERY SELECT result FROM public.execute_raw_query(sample_query);
END;
$func$;

-- Create a function to get sample data for query building
CREATE OR REPLACE FUNCTION public.get_sample_application_logs(row_limit INTEGER DEFAULT 5)
RETURNS TABLE(result JSONB)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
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

    -- Execute and return sample data
    RETURN QUERY SELECT result FROM public.execute_raw_query(sample_query);
END;
$func$;

-- Create function to get unique values from specific columns for query assistance
CREATE OR REPLACE FUNCTION public.get_unique_column_values(
    column_name TEXT,
    value_limit INTEGER DEFAULT 20
)
RETURNS TABLE(result JSONB)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    unique_query TEXT;
    allowed_columns TEXT[] := ARRAY['RequestURL', 'ServiceName', 'ApplicationName'];
BEGIN
    -- Validate column name
    IF NOT (column_name = ANY(allowed_columns)) THEN
        RETURN QUERY SELECT jsonb_build_object(
            'error', true,
            'message', FORMAT('Column "%s" is not allowed. Allowed columns: %s', 
                            column_name, array_to_string(allowed_columns, ', ')),
            'code', 'INVALID_COLUMN'
        );
        RETURN;
    END IF;

    -- Validate limit
    IF value_limit <= 0 OR value_limit > 50 THEN
        value_limit := 20;
    END IF;

    unique_query := FORMAT($query$
        SELECT DISTINCT "%s" as value, COUNT(*) as count
        FROM public."dummy_application_logs"
        WHERE "%s" IS NOT NULL
        GROUP BY "%s"
        ORDER BY count DESC
        LIMIT %s
    $query$, column_name, column_name, column_name, value_limit);

    -- Execute and return unique values
    RETURN QUERY SELECT result FROM public.execute_raw_query(unique_query);
END;
$func$;

-- Add comment explaining the functions
COMMENT ON FUNCTION public.execute_raw_query(TEXT) IS 
'Executes sanitized SELECT queries safely for SLO metric validation. Returns results as JSONB.';

COMMENT ON FUNCTION public.validate_and_execute_query(TEXT) IS 
'Validates query format before execution. Uses existing validation functions for safety.';

COMMENT ON FUNCTION public.test_slo_query_execution(TEXT, TEXT, INTEGER) IS 
'Tests SLO calculation queries with sample parameters for latency, availability, and error_rate metrics.';

COMMENT ON FUNCTION public.get_sample_application_logs(INTEGER) IS 
'Returns sample rows from dummy_application_logs for query building assistance.';

COMMENT ON FUNCTION public.get_unique_column_values(TEXT, INTEGER) IS 
'Returns unique values and counts from specified columns for query building filters.';