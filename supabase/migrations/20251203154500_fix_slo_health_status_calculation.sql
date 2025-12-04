-- Fix SLO health status calculation to match user's exact 3-tier logic
-- Rule 1: Healthy → Actual >= Target AND Actual >= Warning
-- Rule 2: Critical → Actual < Target
-- Rule 3: Warning → Actual >= Target AND Actual < Warning

CREATE OR REPLACE FUNCTION public.calculate_slo_health_metrics()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_actual_percentage NUMERIC;
    v_target_percentage NUMERIC;
    v_warning_threshold NUMERIC;
    v_health_status TEXT;
    v_error_budget NUMERIC;
BEGIN
    -- Get the actual percentage values (use current_percentage or 0 as fallback)
    v_actual_percentage := COALESCE(NEW.current_percentage, 0);
    v_target_percentage := COALESCE(NEW.target_percentage, 95);
    v_warning_threshold := COALESCE(NEW.warning_percentage, 97);
    
    -- CORRECTED USER'S REQUESTED HEALTH STATUS LOGIC:
    -- Rule 1 (Healthy): Actual >= Target AND Actual >= Warning
    IF v_actual_percentage >= v_target_percentage AND v_actual_percentage >= v_warning_threshold THEN
        v_health_status := 'healthy';
    -- Rule 2 (Critical): Actual < Target
    ELSIF v_actual_percentage < v_target_percentage THEN
        v_health_status := 'critical';
    -- Rule 3 (Warning): Actual >= Target AND Actual < Warning
    ELSIF v_actual_percentage >= v_target_percentage AND v_actual_percentage < v_warning_threshold THEN
        v_health_status := 'warning';
    ELSE
        v_health_status := 'unknown';
    END IF;
    
    -- Calculate error budget based on target and actual
    -- If actual >= target: Calculate remaining budget as percentage
    -- If actual < target: Budget is breached, store negative value
    IF v_actual_percentage >= v_target_percentage THEN
        DECLARE
            v_allowed_error NUMERIC;
            v_used_error NUMERIC;
        BEGIN
            v_allowed_error := 100 - v_target_percentage;
            v_used_error := 100 - v_actual_percentage;
            
            IF v_allowed_error > 0 THEN
                v_error_budget := GREATEST(0, ((v_allowed_error - v_used_error) / v_allowed_error) * 100);
            ELSE
                v_error_budget := 100;
            END IF;
        END;
    ELSE
        -- Budget is breached - store as negative value for UI display
        v_error_budget := -(ABS(v_target_percentage - v_actual_percentage));
    END IF;
    
    -- Update the calculated fields
    NEW.slo_health_status := v_health_status;
    NEW.error_budget := ROUND(v_error_budget, 2);
    
    RETURN NEW;
END;
$$;

-- Trigger existing SLOs to recalculate their health status with corrected logic
-- This updates all SLOs so their slo_health_status reflects the correct 3-tier logic
DO $$
DECLARE
    v_slo_record RECORD;
BEGIN
    -- Loop through all active SLOs and trigger the health status recalculation
    FOR v_slo_record IN 
        SELECT id, current_percentage, target_percentage, warning_percentage
        FROM public.slos
        WHERE status = 'active'
    LOOP
        -- Trigger the update which will fire calculate_slo_health_metrics
        UPDATE public.slos
        SET updated_at = NOW()
        WHERE id = v_slo_record.id;
    END LOOP;
    
    RAISE NOTICE 'Health status recalculation completed for all active SLOs';
END;
$$;

-- Add helpful comment explaining the corrected logic
COMMENT ON FUNCTION public.calculate_slo_health_metrics() IS 
'Calculates SLO health status using 3-tier logic:
- Healthy: Actual >= Target AND Actual >= Warning
- Critical: Actual < Target  
- Warning: Actual >= Target AND Actual < Warning
This trigger automatically fires on INSERT or UPDATE of SLO records.';