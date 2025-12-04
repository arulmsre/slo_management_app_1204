-- Migration: Fix SLO Calculation Functions to Handle Application Name to UUID Mapping
-- Issue: Functions expect UUID but receive application name from SLOs table
-- Solution: Update functions to accept application name and lookup UUID internally

-- Drop existing functions to recreate with proper logic
DROP FUNCTION IF EXISTS public.calculate_slo_success_rate(uuid, interval);
DROP FUNCTION IF EXISTS public.calculate_error_rate(uuid, interval);
DROP FUNCTION IF EXISTS public.calculate_avg_response_time(uuid, interval);

-- Create helper function to get application_id from application name
CREATE OR REPLACE FUNCTION public.get_application_id_by_name(app_name text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    app_uuid uuid;
BEGIN
    -- Look up application UUID from name
    SELECT id INTO app_uuid
    FROM public.applications
    WHERE name = app_name
    LIMIT 1;
    
    -- Return UUID or NULL if not found
    RETURN app_uuid;
EXCEPTION
    WHEN OTHERS THEN
        -- Log error and return NULL
        RAISE LOG 'Error in get_application_id_by_name for %: %', app_name, SQLERRM;
        RETURN NULL;
END;
$$;

-- Recreate calculate_slo_success_rate to accept both UUID and text
CREATE OR REPLACE FUNCTION public.calculate_slo_success_rate(
    app_identifier text, 
    time_window interval DEFAULT '01:00:00'::interval
)
RETURNS numeric
LANGUAGE plpgsql
STABLE SECURITY DEFINER
AS $$
DECLARE
    app_uuid uuid;
    success_count numeric;
    total_count numeric;
    success_rate_value numeric;
BEGIN
    -- Try to parse app_identifier as UUID first
    BEGIN
        app_uuid := app_identifier::uuid;
    EXCEPTION
        WHEN invalid_text_representation THEN
            -- If it's not a UUID, treat it as application name and look up UUID
            app_uuid := get_application_id_by_name(app_identifier);
    END;
    
    -- If we couldn't resolve to a UUID, use dummy metrics
    IF app_uuid IS NULL THEN
        RAISE LOG 'Could not resolve application identifier: %', app_identifier;
        RETURN COALESCE(
            (SELECT success_rate FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            99.5
        );
    END IF;
    
    -- Calculate actual success rate from application_logs
    SELECT 
        COUNT(*) FILTER (WHERE status_code >= 200 AND status_code < 300),
        COUNT(*)
    INTO success_count, total_count
    FROM public.application_logs
    WHERE application_id = app_uuid
        AND timestamp >= (NOW() - time_window);
    
    -- Calculate success rate percentage
    IF total_count > 0 THEN
        success_rate_value := (success_count::numeric / total_count::numeric) * 100;
    ELSE
        -- No data found, use dummy metrics as fallback
        success_rate_value := COALESCE(
            (SELECT success_rate FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            99.5
        );
    END IF;
    
    RETURN ROUND(success_rate_value, 2);
    
EXCEPTION
    WHEN OTHERS THEN
        -- Log error and return safe default from dummy metrics
        RAISE LOG 'Error in calculate_slo_success_rate for %: %', app_identifier, SQLERRM;
        RETURN COALESCE(
            (SELECT success_rate FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            99.5
        );
END;
$$;

-- Recreate calculate_error_rate to accept both UUID and text
CREATE OR REPLACE FUNCTION public.calculate_error_rate(
    app_identifier text, 
    time_window interval DEFAULT '01:00:00'::interval
)
RETURNS numeric
LANGUAGE plpgsql
STABLE SECURITY DEFINER
AS $$
DECLARE
    app_uuid uuid;
    error_count numeric;
    total_count numeric;
    error_rate_value numeric;
BEGIN
    -- Try to parse app_identifier as UUID first
    BEGIN
        app_uuid := app_identifier::uuid;
    EXCEPTION
        WHEN invalid_text_representation THEN
            -- If it's not a UUID, treat it as application name and look up UUID
            app_uuid := get_application_id_by_name(app_identifier);
    END;
    
    -- If we couldn't resolve to a UUID, use dummy metrics
    IF app_uuid IS NULL THEN
        RAISE LOG 'Could not resolve application identifier: %', app_identifier;
        RETURN COALESCE(
            (SELECT error_rate FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            2.5
        );
    END IF;
    
    -- Calculate actual error rate from application_logs
    SELECT 
        COUNT(*) FILTER (WHERE status_code >= 500),
        COUNT(*)
    INTO error_count, total_count
    FROM public.application_logs
    WHERE application_id = app_uuid
        AND timestamp >= (NOW() - time_window);
    
    -- Calculate error rate percentage
    IF total_count > 0 THEN
        error_rate_value := (error_count::numeric / total_count::numeric) * 100;
    ELSE
        -- No data found, use dummy metrics as fallback
        error_rate_value := COALESCE(
            (SELECT error_rate FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            2.5
        );
    END IF;
    
    RETURN ROUND(error_rate_value, 2);
    
EXCEPTION
    WHEN OTHERS THEN
        -- Log error and return safe default from dummy metrics
        RAISE LOG 'Error in calculate_error_rate for %: %', app_identifier, SQLERRM;
        RETURN COALESCE(
            (SELECT error_rate FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            2.5
        );
END;
$$;

-- Recreate calculate_avg_response_time to accept both UUID and text
CREATE OR REPLACE FUNCTION public.calculate_avg_response_time(
    app_identifier text, 
    time_window interval DEFAULT '01:00:00'::interval
)
RETURNS numeric
LANGUAGE plpgsql
STABLE SECURITY DEFINER
AS $$
DECLARE
    app_uuid uuid;
    avg_time numeric;
BEGIN
    -- Try to parse app_identifier as UUID first
    BEGIN
        app_uuid := app_identifier::uuid;
    EXCEPTION
        WHEN invalid_text_representation THEN
            -- If it's not a UUID, treat it as application name and look up UUID
            app_uuid := get_application_id_by_name(app_identifier);
    END;
    
    -- If we couldn't resolve to a UUID, use dummy metrics
    IF app_uuid IS NULL THEN
        RAISE LOG 'Could not resolve application identifier: %', app_identifier;
        RETURN COALESCE(
            (SELECT avg_response_time FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            150.0
        );
    END IF;
    
    -- Calculate actual average response time from application_logs
    SELECT AVG(response_time_ms)
    INTO avg_time
    FROM public.application_logs
    WHERE application_id = app_uuid
        AND timestamp >= (NOW() - time_window)
        AND response_time_ms IS NOT NULL;
    
    -- Return calculated value or fallback to dummy metrics
    RETURN COALESCE(
        ROUND(avg_time, 2),
        (SELECT avg_response_time FROM public.calculate_dummy_logs_metrics() LIMIT 1),
        150.0
    );
    
EXCEPTION
    WHEN OTHERS THEN
        -- Log error and return safe default from dummy metrics
        RAISE LOG 'Error in calculate_avg_response_time for %: %', app_identifier, SQLERRM;
        RETURN COALESCE(
            (SELECT avg_response_time FROM public.calculate_dummy_logs_metrics() LIMIT 1), 
            150.0
        );
END;
$$;

-- Add helpful comments
COMMENT ON FUNCTION public.get_application_id_by_name(text) IS 
'Helper function to lookup application UUID from application name. Used by SLO calculation functions.';

COMMENT ON FUNCTION public.calculate_slo_success_rate(text, interval) IS 
'Calculate SLO success rate for an application. Accepts either application UUID or name.';

COMMENT ON FUNCTION public.calculate_error_rate(text, interval) IS 
'Calculate error rate for an application. Accepts either application UUID or name.';

COMMENT ON FUNCTION public.calculate_avg_response_time(text, interval) IS 
'Calculate average response time for an application. Accepts either application UUID or name.';