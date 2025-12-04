-- Location: supabase/migrations/20251119203944_add_average_actual_percentage_function.sql
-- Schema Analysis: Existing schema has slos and slo_metrics tables
-- Integration Type: Enhancement - Add function to calculate average actual percentage
-- Dependencies: public.slos, public.slo_metrics

-- Function to calculate average actual percentage for a given evaluation window
-- This function retrieves all metrics within the evaluation window and calculates their average
CREATE OR REPLACE FUNCTION public.calculate_average_actual_percentage(
    slo_uuid UUID,
    window_period TEXT DEFAULT '30d'
)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    avg_percentage NUMERIC;
    window_interval INTERVAL;
BEGIN
    -- Convert evaluation window text to PostgreSQL interval
    -- Support formats like: 5m, 1h, 24h, 7d, 30d
    CASE
        WHEN window_period ~ '^\d+m$' THEN
            window_interval := (REGEXP_REPLACE(window_period, '[^0-9]', '', 'g')::INTEGER || ' minutes')::INTERVAL;
        WHEN window_period ~ '^\d+h$' THEN
            window_interval := (REGEXP_REPLACE(window_period, '[^0-9]', '', 'g')::INTEGER || ' hours')::INTERVAL;
        WHEN window_period ~ '^\d+d$' THEN
            window_interval := (REGEXP_REPLACE(window_period, '[^0-9]', '', 'g')::INTEGER || ' days')::INTERVAL;
        ELSE
            -- Default to 30 days if format is unrecognized
            window_interval := '30 days'::INTERVAL;
    END CASE;

    -- Calculate average of actual_percentage from slo_metrics
    -- Filter by slo_id and measurement_timestamp within the evaluation window
    SELECT 
        COALESCE(ROUND(AVG(sm.actual_percentage)::NUMERIC, 2), 0.00)
    INTO avg_percentage
    FROM public.slo_metrics sm
    WHERE sm.slo_id = slo_uuid
    AND sm.measurement_timestamp >= (NOW() - window_interval)
    AND sm.actual_percentage IS NOT NULL;

    -- Return the calculated average, or 0 if no metrics found
    RETURN COALESCE(avg_percentage, 0.00);
    
EXCEPTION
    WHEN OTHERS THEN
        -- Log error and return 0 on any failure
        RAISE NOTICE 'Error calculating average actual percentage for SLO %: %', slo_uuid, SQLERRM;
        RETURN 0.00;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.calculate_average_actual_percentage(UUID, TEXT) TO authenticated;

-- Add helpful comment
COMMENT ON FUNCTION public.calculate_average_actual_percentage(UUID, TEXT) IS 
'Calculates the average of actual_percentage values from slo_metrics table for a given SLO within the specified evaluation window period. Returns 0.00 if no metrics are found or an error occurs.';