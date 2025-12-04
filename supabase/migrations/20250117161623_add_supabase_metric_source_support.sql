-- Location: supabase/migrations/20250117161623_add_supabase_metric_source_support.sql
-- Schema Analysis: Existing telemetry_data_sources table and dummy_application_logs table
-- Integration Type: Extension - Adding 'supabase' to metric_source enum
-- Dependencies: telemetry_data_sources, dummy_application_logs tables

-- STEP 1: Add 'supabase' to the metric_source enum if not already present
-- This must be done in a separate transaction block
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum 
        WHERE enumlabel = 'supabase' 
        AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'metric_source')
    ) THEN
        ALTER TYPE public.metric_source ADD VALUE 'supabase';
    END IF;
END $$;

-- STEP 2: Commit the enum change before using it
-- This ensures the new enum value is available for use

-- Create a function to get dummy_application_logs metrics for SLO calculation
CREATE OR REPLACE FUNCTION public.calculate_supabase_slo_metrics(
    service_name_filter TEXT DEFAULT NULL,
    time_window_minutes INTEGER DEFAULT 60,
    metric_type TEXT DEFAULT 'availability'
)
RETURNS TABLE (
    metric_name TEXT,
    metric_value NUMERIC,
    total_requests BIGINT,
    successful_requests BIGINT,
    error_requests BIGINT,
    avg_response_time NUMERIC,
    p95_response_time NUMERIC,
    p99_response_time NUMERIC,
    time_period_start TIMESTAMPTZ,
    time_period_end TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    start_time TIMESTAMPTZ;
    end_time TIMESTAMPTZ;
BEGIN
    -- Calculate time window
    end_time := NOW();
    start_time := end_time - (time_window_minutes || ' minutes')::INTERVAL;
    
    RETURN QUERY
    SELECT 
        'availability'::TEXT as metric_name,
        CASE 
            WHEN COUNT(*) = 0 THEN 0::NUMERIC
            ELSE ROUND(
                (COUNT(*) FILTER (WHERE dal."ResponseCode" < 500) * 100.0 / COUNT(*))::NUMERIC, 
                2
            )
        END as metric_value,
        COUNT(*)::BIGINT as total_requests,
        COUNT(*) FILTER (WHERE dal."ResponseCode" < 500)::BIGINT as successful_requests,
        COUNT(*) FILTER (WHERE dal."ResponseCode" >= 500)::BIGINT as error_requests,
        ROUND(AVG(dal."DurationMs")::NUMERIC, 2) as avg_response_time,
        ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY dal."DurationMs")::NUMERIC, 2) as p95_response_time,
        ROUND(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY dal."DurationMs")::NUMERIC, 2) as p99_response_time,
        start_time as time_period_start,
        end_time as time_period_end
    FROM public.dummy_application_logs dal
    WHERE 
        -- Parse timestamp string and filter by time window
        CASE 
            WHEN dal."Timestamp" ~ '^\d{1,2}/\d{1,2}/\d{4} \d{1,2}:\d{2}$' THEN
                TO_TIMESTAMP(dal."Timestamp", 'MM/DD/YYYY HH24:MI') >= start_time
            ELSE
                TRUE -- Include all records if timestamp parsing fails
        END
        AND (service_name_filter IS NULL OR dal."ServiceName" ILIKE '%' || service_name_filter || '%')
        AND (service_name_filter IS NULL OR dal."ApplicationName" ILIKE '%' || service_name_filter || '%');
END;
$$;

-- Create a function to test Supabase dummy_application_logs connection
CREATE OR REPLACE FUNCTION public.test_supabase_dummy_logs_connection()
RETURNS JSON
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    total_logs BIGINT;
    recent_logs BIGINT;
    services TEXT[];
    applications TEXT[];
    response_data JSON;
BEGIN
    -- Get total logs count
    SELECT COUNT(*) INTO total_logs FROM public.dummy_application_logs;
    
    -- Get recent logs (last 24 hours based on available data)
    SELECT COUNT(*) INTO recent_logs 
    FROM public.dummy_application_logs 
    WHERE CASE 
        WHEN "Timestamp" ~ '^\d{1,2}/\d{1,2}/\d{4} \d{1,2}:\d{2}$' THEN
            TO_TIMESTAMP("Timestamp", 'MM/DD/YYYY HH24:MI') >= NOW() - INTERVAL '24 hours'
        ELSE
            TRUE
    END;
    
    -- Get unique services
    SELECT ARRAY_AGG(DISTINCT "ServiceName") INTO services 
    FROM public.dummy_application_logs 
    WHERE "ServiceName" IS NOT NULL;
    
    -- Get unique applications
    SELECT ARRAY_AGG(DISTINCT "ApplicationName") INTO applications 
    FROM public.dummy_application_logs 
    WHERE "ApplicationName" IS NOT NULL;
    
    -- Build response
    response_data := json_build_object(
        'success', TRUE,
        'message', 'Successfully connected to Supabase dummy_application_logs',
        'data', json_build_object(
            'total_logs', total_logs,
            'recent_logs', recent_logs,
            'available_services', services,
            'available_applications', applications,
            'table_name', 'dummy_application_logs',
            'columns', json_build_array(
                'ApplicationName', 'DurationMs', 'RequestURL', 
                'ResponseCode', 'ServiceName', 'Timestamp'
            )
        ),
        'timestamp', NOW(),
        'source_name', 'Supabase Internal - dummy_application_logs',
        'provider', 'supabase',
        'endpoint', 'supabase://dummy_application_logs'
    );
    
    RETURN response_data;
    
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object(
        'success', FALSE,
        'message', 'Failed to connect to dummy_application_logs: ' || SQLERRM,
        'error', SQLERRM,
        'timestamp', NOW(),
        'source_name', 'Supabase Internal - dummy_application_logs',
        'provider', 'supabase',
        'endpoint', 'supabase://dummy_application_logs'
    );
END;
$$;

-- Create function to get available Supabase log sources
CREATE OR REPLACE FUNCTION public.get_supabase_log_sources()
RETURNS TABLE (
    table_name TEXT,
    description TEXT,
    row_count BIGINT,
    columns_info JSON,
    sample_data JSON
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        'dummy_application_logs'::TEXT as table_name,
        'Application logs with request/response metrics for SLO monitoring'::TEXT as description,
        (SELECT COUNT(*) FROM public.dummy_application_logs)::BIGINT as row_count,
        json_build_object(
            'ApplicationName', 'text - Name of the application',
            'DurationMs', 'numeric - Request duration in milliseconds',
            'RequestURL', 'text - API endpoint path',
            'ResponseCode', 'integer - HTTP response status code',
            'ServiceName', 'text - Name of the service',
            'Timestamp', 'text - Request timestamp'
        ) as columns_info,
        (
            SELECT json_agg(
                json_build_object(
                    'ApplicationName', dal."ApplicationName",
                    'DurationMs', dal."DurationMs",
                    'RequestURL', dal."RequestURL",
                    'ResponseCode', dal."ResponseCode",
                    'ServiceName', dal."ServiceName",
                    'Timestamp', dal."Timestamp"
                )
            )
            FROM (
                SELECT * FROM public.dummy_application_logs 
                LIMIT 3
            ) dal
        ) as sample_data;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.calculate_supabase_slo_metrics TO authenticated;
GRANT EXECUTE ON FUNCTION public.test_supabase_dummy_logs_connection TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_supabase_log_sources TO authenticated;

COMMENT ON FUNCTION public.calculate_supabase_slo_metrics IS 'Calculate SLO metrics from dummy_application_logs table for availability, latency, and error rate monitoring';
COMMENT ON FUNCTION public.test_supabase_dummy_logs_connection IS 'Test connection to Supabase dummy_application_logs and return status information';
COMMENT ON FUNCTION public.get_supabase_log_sources IS 'Get available Supabase log sources for metric collection';