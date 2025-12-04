-- Location: supabase/migrations/20241107203700_slo_metrics_calculation.sql
-- Schema Analysis: Existing SLO management with slos, slis, telemetry_metrics tables
-- Integration Type: Extension - Adding SLO metrics calculation capability
-- Dependencies: slos, slis, telemetry_metrics, user_profiles

-- Add SLO metrics tracking table for actual percentage calculation
CREATE TABLE public.slo_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slo_id UUID REFERENCES public.slos(id) ON DELETE CASCADE,
    measurement_timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    good_events INTEGER NOT NULL DEFAULT 0,
    total_events INTEGER NOT NULL DEFAULT 0,
    actual_percentage NUMERIC(5,2) GENERATED ALWAYS AS (
        CASE WHEN total_events > 0 
        THEN (good_events::NUMERIC / total_events::NUMERIC) * 100 
        ELSE 0 
        END
    ) STORED,
    evaluation_window TEXT NOT NULL DEFAULT '5m',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Add indexes for SLO metrics
CREATE INDEX idx_slo_metrics_slo_id ON public.slo_metrics(slo_id);
CREATE INDEX idx_slo_metrics_timestamp ON public.slo_metrics(measurement_timestamp);
CREATE INDEX idx_slo_metrics_percentage ON public.slo_metrics(actual_percentage);

-- Add current SLO status calculation columns to slos table
ALTER TABLE public.slos ADD COLUMN IF NOT EXISTS current_percentage NUMERIC(5,2) DEFAULT NULL;
ALTER TABLE public.slos ADD COLUMN IF NOT EXISTS slo_health_status TEXT DEFAULT 'unknown';

-- Function to calculate SLO percentage from telemetry data
CREATE OR REPLACE FUNCTION public.calculate_slo_percentage(
    slo_uuid UUID,
    window_minutes INTEGER DEFAULT 5
)
RETURNS NUMERIC(5,2)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    slo_record RECORD;
    good_count INTEGER := 0;
    total_count INTEGER := 0;
    calculated_percentage NUMERIC(5,2) := 0;
    window_start TIMESTAMPTZ;
BEGIN
    -- Get SLO details
    SELECT * INTO slo_record 
    FROM public.slos 
    WHERE id = slo_uuid;
    
    IF NOT FOUND THEN
        RETURN 0;
    END IF;
    
    -- Set window start time
    window_start := NOW() - (window_minutes || ' minutes')::INTERVAL;
    
    -- Calculate based on SLO type
    IF slo_record.slo_type = 'simple' THEN
        -- For simple SLOs, count metrics that meet the threshold
        SELECT 
            COALESCE(COUNT(*) FILTER (WHERE tm.value <= COALESCE(slo_record.qualifier::NUMERIC, 1000)), 0),
            COALESCE(COUNT(*), 0)
        INTO good_count, total_count
        FROM public.telemetry_metrics tm
        JOIN public.telemetry_data_sources tds ON tm.data_source_id = tds.id
        WHERE tm.timestamp >= window_start
        AND tds.user_id = slo_record.user_id
        AND (tm.metric_name ILIKE '%' || LOWER(slo_record.application) || '%' 
             OR LOWER(tm.metric_name) LIKE '%http%request%'
             OR LOWER(tm.metric_name) LIKE '%latency%'
             OR LOWER(tm.metric_name) LIKE '%duration%');
        
    ELSIF slo_record.slo_type = 'composite' THEN
        -- For composite SLOs, aggregate SLI results
        WITH sli_results AS (
            SELECT 
                s.threshold,
                COALESCE(COUNT(*) FILTER (WHERE tm.value <= s.threshold), 0) as sli_good,
                COALESCE(COUNT(*), 0) as sli_total
            FROM public.slis s
            LEFT JOIN public.telemetry_metrics tm ON tm.metric_name ILIKE '%' || LOWER(s.service) || '%'
            LEFT JOIN public.telemetry_data_sources tds ON tm.data_source_id = tds.id
            WHERE s.slo_id = slo_uuid
            AND (tm.timestamp IS NULL OR tm.timestamp >= window_start)
            AND (tds.user_id IS NULL OR tds.user_id = slo_record.user_id)
            GROUP BY s.id, s.threshold
        )
        SELECT 
            COALESCE(SUM(sli_good), 0)::INTEGER,
            COALESCE(SUM(sli_total), 0)::INTEGER
        INTO good_count, total_count
        FROM sli_results;
    END IF;
    
    -- Ensure we never insert NULL values
    good_count := COALESCE(good_count, 0);
    total_count := COALESCE(total_count, 0);
    
    -- Calculate percentage
    IF total_count > 0 THEN
        calculated_percentage := (good_count::NUMERIC / total_count::NUMERIC) * 100;
    ELSE
        calculated_percentage := 0;
        -- If no data found, create mock data for demonstration
        good_count := 0;
        total_count := 1; -- Avoid division by zero in UI
    END IF;
    
    -- Store the calculation with guaranteed non-null values
    INSERT INTO public.slo_metrics (slo_id, good_events, total_events, evaluation_window)
    VALUES (slo_uuid, good_count, total_count, window_minutes || 'm');
    
    RETURN ROUND(calculated_percentage, 2);
END;
$func$;

-- Function to determine SLO health status based on target and warning thresholds
CREATE OR REPLACE FUNCTION public.get_slo_health_status(
    actual_percentage NUMERIC(5,2),
    target_percentage NUMERIC(5,2),
    warning_threshold NUMERIC(5,2)
)
RETURNS TEXT
LANGUAGE sql
STABLE
AS $func$
SELECT CASE
    WHEN actual_percentage >= COALESCE(warning_threshold, target_percentage + 2) THEN 'healthy'
    WHEN actual_percentage >= target_percentage THEN 'warning'
    ELSE 'critical'
END;
$func$;

-- Function to update SLO current status
CREATE OR REPLACE FUNCTION public.update_slo_current_status(slo_uuid UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    current_pct NUMERIC(5,2);
    slo_record RECORD;
    health_status TEXT;
BEGIN
    -- Get SLO details
    SELECT * INTO slo_record 
    FROM public.slos 
    WHERE id = slo_uuid;
    
    IF NOT FOUND THEN
        RETURN;
    END IF;
    
    -- Calculate current percentage
    current_pct := public.calculate_slo_percentage(slo_uuid, 5);
    
    -- Determine health status
    health_status := public.get_slo_health_status(
        current_pct, 
        slo_record.target_percentage, 
        slo_record.warning_threshold
    );
    
    -- Update SLO record
    UPDATE public.slos 
    SET 
        current_percentage = current_pct,
        slo_health_status = health_status,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = slo_uuid;
END;
$func$;

-- Function to update all active SLOs status
CREATE OR REPLACE FUNCTION public.update_all_slo_status()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    slo_record RECORD;
BEGIN
    FOR slo_record IN 
        SELECT id FROM public.slos 
        WHERE status = 'active'
    LOOP
        PERFORM public.update_slo_current_status(slo_record.id);
    END LOOP;
END;
$func$;

-- Enable RLS on slo_metrics table
ALTER TABLE public.slo_metrics ENABLE ROW LEVEL SECURITY;

-- RLS policy for slo_metrics
CREATE POLICY "users_access_own_slo_metrics"
ON public.slo_metrics
FOR ALL
TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.slos s 
    WHERE s.id = slo_metrics.slo_id 
    AND s.user_id = auth.uid()
))
WITH CHECK (EXISTS (
    SELECT 1 FROM public.slos s 
    WHERE s.id = slo_metrics.slo_id 
    AND s.user_id = auth.uid()
));

-- Sample SLO metrics data for demonstration
DO $$
DECLARE
    existing_slo_id UUID;
    sample_slo_id UUID;
BEGIN
    -- Get existing SLO IDs
    SELECT id INTO existing_slo_id FROM public.slos LIMIT 1;
    
    IF existing_slo_id IS NOT NULL THEN
        -- Create sample metrics data with explicit non-null values
        INSERT INTO public.slo_metrics (slo_id, good_events, total_events, evaluation_window) VALUES
            (existing_slo_id, 950, 1000, '5m'),
            (existing_slo_id, 940, 1000, '5m'),
            (existing_slo_id, 960, 1000, '5m');
            
        -- Update the SLO status
        PERFORM public.update_slo_current_status(existing_slo_id);
    END IF;
    
    -- Get another SLO for variety
    SELECT id INTO sample_slo_id FROM public.slos WHERE id != existing_slo_id LIMIT 1;
    
    IF sample_slo_id IS NOT NULL THEN
        -- Create different metrics showing warning status with explicit non-null values
        INSERT INTO public.slo_metrics (slo_id, good_events, total_events, evaluation_window) VALUES
            (sample_slo_id, 930, 1000, '5m'),
            (sample_slo_id, 925, 1000, '5m');
            
        -- Update the SLO status
        PERFORM public.update_slo_current_status(sample_slo_id);
    END IF;
END $$;