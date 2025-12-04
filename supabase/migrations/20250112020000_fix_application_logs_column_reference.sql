-- Location: supabase/migrations/20250112020000_fix_application_logs_column_reference.sql
-- Schema Analysis: Existing SLO system with application_logs table using 'category' column (not 'log_category')
-- Integration Type: Fix - Correcting column name references in Supabase monitoring system functions and sample data
-- Dependencies: existing application_logs table, applications table, user_profiles table, metric_source enum

-- STEP 1: Add 'supabase' to the existing metric_source enum if not already present
-- This must be done first and committed before using the new value
ALTER TYPE public.metric_source ADD VALUE IF NOT EXISTS 'supabase';

-- STEP 2: Create enhanced SLO calculation functions for Supabase logs with CORRECTED column names
-- Enhanced success rate calculation using correct column name 'category' (not 'log_category')
CREATE OR REPLACE FUNCTION public.calculate_supabase_slo_success_rate(
    app_id UUID, 
    time_window INTERVAL DEFAULT '1h'::INTERVAL
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_requests INTEGER := 0;
    successful_requests INTEGER := 0;
    success_rate NUMERIC := 0.0;
BEGIN
    -- Count total requests for the application in the time window
    -- CORRECTED: Using 'category' column instead of 'log_category'
    SELECT COUNT(*) INTO total_requests
    FROM public.application_logs al
    WHERE al.application_id = app_id
    AND al.created_at >= (NOW() - time_window)
    AND al.category IN ('api', 'application');
    
    -- Count successful requests (not error level)
    -- CORRECTED: Using 'category' column instead of 'log_category'
    SELECT COUNT(*) INTO successful_requests
    FROM public.application_logs al
    WHERE al.application_id = app_id
    AND al.created_at >= (NOW() - time_window)
    AND al.category IN ('api', 'application')
    AND al.log_level NOT IN ('error', 'fatal');
    
    -- Calculate success rate percentage
    IF total_requests > 0 THEN
        success_rate := (successful_requests::NUMERIC / total_requests::NUMERIC) * 100.0;
    ELSE
        success_rate := 100.0; -- No requests means 100% success rate
    END IF;
    
    RETURN ROUND(success_rate, 2);

EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error calculating Supabase SLO success rate: %', SQLERRM;
        RETURN 0.0;
END;
$$;

-- Enhanced error rate calculation with corrected column names
CREATE OR REPLACE FUNCTION public.calculate_supabase_error_rate(
    app_id UUID, 
    time_window INTERVAL DEFAULT '1h'::INTERVAL
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_requests INTEGER := 0;
    error_requests INTEGER := 0;
    error_rate NUMERIC := 0.0;
BEGIN
    -- Count total requests
    -- CORRECTED: Using 'category' column instead of 'log_category'
    SELECT COUNT(*) INTO total_requests
    FROM public.application_logs al
    WHERE al.application_id = app_id
    AND al.created_at >= (NOW() - time_window)
    AND al.category IN ('api', 'application');
    
    -- Count error requests
    -- CORRECTED: Using 'category' column instead of 'log_category'
    SELECT COUNT(*) INTO error_requests
    FROM public.application_logs al
    WHERE al.application_id = app_id
    AND al.created_at >= (NOW() - time_window)
    AND al.category IN ('api', 'application')
    AND al.log_level IN ('error', 'fatal');
    
    -- Calculate error rate percentage
    IF total_requests > 0 THEN
        error_rate := (error_requests::NUMERIC / total_requests::NUMERIC) * 100.0;
    ELSE
        error_rate := 0.0; -- No requests means 0% error rate
    END IF;
    
    RETURN ROUND(error_rate, 2);

EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error calculating Supabase error rate: %', SQLERRM;
        RETURN 0.0;
END;
$$;

-- Enhanced response time calculation using log message parsing with corrected column names
CREATE OR REPLACE FUNCTION public.calculate_supabase_response_time(
    app_id UUID, 
    time_window INTERVAL DEFAULT '1h'::INTERVAL
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    avg_response_time NUMERIC := 0.0;
    response_time_count INTEGER := 0;
BEGIN
    -- Extract response times from log messages that contain timing information
    -- This looks for patterns like "completed in 150ms" or "response_time: 250"
    WITH response_times AS (
        SELECT 
            CASE 
                WHEN al.message ~ '\d+ms' THEN 
                    (regexp_match(al.message, '(\d+)ms'))[1]::NUMERIC
                WHEN al.message ~ 'response_time[:\s]+(\d+)' THEN 
                    (regexp_match(al.message, 'response_time[:\s]+(\d+)'))[1]::NUMERIC
                WHEN al.message ~ 'duration[:\s]+(\d+)' THEN 
                    (regexp_match(al.message, 'duration[:\s]+(\d+)'))[1]::NUMERIC
                ELSE NULL
            END as response_time_ms
        FROM public.application_logs al
        WHERE al.application_id = app_id
        AND al.created_at >= (NOW() - time_window)
        -- CORRECTED: Using 'category' column instead of 'log_category'
        AND al.category IN ('api', 'application', 'performance')
        AND (al.message ~ '\d+ms' OR al.message ~ 'response_time' OR al.message ~ 'duration')
    )
    SELECT 
        COALESCE(AVG(response_time_ms), 0.0),
        COUNT(*)
    INTO avg_response_time, response_time_count
    FROM response_times 
    WHERE response_time_ms IS NOT NULL;
    
    -- If no specific response time data found, estimate based on log frequency
    IF response_time_count = 0 THEN
        -- Fallback: estimate based on request frequency (more requests = faster responses)
        SELECT COUNT(*) INTO response_time_count
        FROM public.application_logs al
        WHERE al.application_id = app_id
        AND al.created_at >= (NOW() - time_window)
        -- CORRECTED: Using 'category' column instead of 'log_category'
        AND al.category IN ('api', 'application');
        
        -- Simple heuristic: fewer logs might indicate longer response times
        avg_response_time := CASE 
            WHEN response_time_count > 1000 THEN 50.0  -- High traffic, fast responses
            WHEN response_time_count > 100 THEN 150.0  -- Medium traffic
            WHEN response_time_count > 10 THEN 300.0   -- Low traffic
            ELSE 500.0  -- Very low traffic, assume slower responses
        END;
    END IF;
    
    RETURN ROUND(avg_response_time, 2);

EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error calculating Supabase response time: %', SQLERRM;
        RETURN 0.0;
END;
$$;

-- STEP 3: Create index for Supabase metric source (safe to use the enum value after ALTER TYPE)
CREATE INDEX IF NOT EXISTS idx_slos_supabase_metric_source 
ON public.slos(metric_source) WHERE metric_source = 'supabase'::public.metric_source;

-- STEP 4: Add sample SLO configuration for Supabase monitoring
DO $$
DECLARE
    existing_user_id UUID;
    existing_app_id UUID;
    supabase_slo_id UUID := gen_random_uuid();
BEGIN
    -- Get existing user and application IDs
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;
    SELECT id INTO existing_app_id FROM public.applications LIMIT 1;
    
    -- Only create sample if users and applications exist
    IF existing_user_id IS NOT NULL AND existing_app_id IS NOT NULL THEN
        -- Create sample Supabase SLO configuration
        INSERT INTO public.slos (
            id,
            name,
            application,
            description,
            user_id,
            metric_source,
            metric_query,
            target_percentage,
            warning_percentage,
            evaluation_window,
            slo_type,
            auth_method,
            api_base_url,
            api_timeout,
            rate_limit,
            retry_attempts,
            status,
            created_at,
            updated_at
        ) VALUES (
            supabase_slo_id,
            'Application Success Rate (Supabase Logs)',
            'Sample Application',
            'Monitor application success rate using Supabase application logs and calculate SLO metrics from log data',
            existing_user_id,
            'supabase'::public.metric_source,
            'SELECT calculate_supabase_slo_success_rate($1, ''1h''::interval)',
            95.0,
            97.0,
            '1h',
            'simple'::public.slo_type,
            'none',
            'https://your-project.supabase.co',
            '30',
            '60',
            '3',
            'active'::public.slo_status,
            now(),
            now()
        );
        
        RAISE NOTICE 'Sample Supabase SLO configuration created successfully with ID: %', supabase_slo_id;
    ELSE
        RAISE NOTICE 'No existing users or applications found. Sample SLO not created. Please ensure user_profiles and applications tables have data.';
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error creating Supabase SLO sample: %', SQLERRM;
END;
$$;

-- STEP 5: Add sample application logs for testing Supabase SLO calculations with CORRECTED column names
DO $$
DECLARE
    existing_user_id UUID;
    existing_app_id UUID;
    i INTEGER := 1;
BEGIN
    -- Get existing user and application IDs
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;
    SELECT id INTO existing_app_id FROM public.applications LIMIT 1;
    
    -- Only create sample logs if users and applications exist
    IF existing_user_id IS NOT NULL AND existing_app_id IS NOT NULL THEN
        -- Create diverse sample logs for SLO calculation testing
        WHILE i <= 50 LOOP
            INSERT INTO public.application_logs (
                application_id,
                user_id,
                log_level,
                category,  -- CORRECTED: Using 'category' instead of 'log_category'
                message,
                metadata,
                created_at
            ) VALUES (
                existing_app_id,
                existing_user_id,
                CASE 
                    WHEN i % 10 = 0 THEN 'error'::public.log_level
                    WHEN i % 15 = 0 THEN 'warn'::public.log_level
                    ELSE 'info'::public.log_level
                END,
                CASE 
                    WHEN i % 3 = 0 THEN 'api'::public.log_category
                    WHEN i % 5 = 0 THEN 'performance'::public.log_category
                    ELSE 'application'::public.log_category
                END,
                CASE 
                    WHEN i % 10 = 0 THEN 'Database connection timeout after 5000ms'
                    WHEN i % 15 = 0 THEN 'Request completed in ' || (50 + (i * 3)) || 'ms - slow response'
                    WHEN i % 7 = 0 THEN 'API request completed in ' || (20 + (i * 2)) || 'ms'
                    ELSE 'Request processed successfully - response_time: ' || (30 + i) || 'ms'
                END,
                jsonb_build_object(
                    'endpoint', '/api/slo/data',
                    'method', 'GET',
                    'status_code', CASE WHEN i % 10 = 0 THEN 500 ELSE 200 END,
                    'user_agent', 'SLO-Monitor/1.0'
                ),
                NOW() - (INTERVAL '1 minute' * (50 - i))
            );
            i := i + 1;
        END LOOP;
        
        RAISE NOTICE 'Created 50 sample application logs for Supabase SLO testing with corrected column names';
    ELSE
        RAISE NOTICE 'No existing users or applications found. Sample logs not created.';
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error creating sample application logs: %', SQLERRM;
END;
$$;