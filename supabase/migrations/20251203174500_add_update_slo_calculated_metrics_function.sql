-- Migration: Add function to manually update slo_calculated_metrics table
-- This function calculates and updates Actual and Status values for each SLO

CREATE OR REPLACE FUNCTION public.update_slo_calculated_metrics_manual(p_slo_id UUID DEFAULT NULL)
RETURNS TABLE (
    slo_id UUID,
    slo_name TEXT,
    actual_percentage NUMERIC,
    slo_health_status TEXT,
    updated_count INTEGER
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_slo_record RECORD;
    v_actual_percentage NUMERIC;
    v_avg_percentage NUMERIC;
    v_health_status TEXT;
    v_error_budget_allowed NUMERIC;
    v_error_budget_utilized NUMERIC;
    v_error_budget_remaining NUMERIC;
    v_updated_count INTEGER := 0;
BEGIN
    -- If specific SLO ID provided, process only that SLO
    -- Otherwise, process all active SLOs
    FOR v_slo_record IN 
        SELECT 
            s.id,
            s.name,
            s.application,
            s.slo_category,
            s.target_percentage,
            s.warning_percentage,
            s.evaluation_window,
            s.current_percentage
        FROM public.slos s
        WHERE (p_slo_id IS NULL OR s.id = p_slo_id)
        AND s.status = 'active'
    LOOP
        -- Calculate average actual percentage from slo_metrics
        v_avg_percentage := public.calculate_average_actual_percentage(
            v_slo_record.id, 
            COALESCE(v_slo_record.evaluation_window, '30d')
        );
        
        -- Use the averaged value or fall back to current_percentage
        v_actual_percentage := COALESCE(v_avg_percentage, v_slo_record.current_percentage, 0);
        
        -- Calculate health status using three-tier logic
        -- Rule 1 (Healthy): Actual >= Target AND Actual >= Warning
        IF v_actual_percentage >= v_slo_record.target_percentage 
           AND v_actual_percentage >= v_slo_record.warning_percentage THEN
            v_health_status := 'healthy';
        -- Rule 2 (Critical): Actual < Target
        ELSIF v_actual_percentage < v_slo_record.target_percentage THEN
            v_health_status := 'critical';
        -- Rule 3 (Warning): Actual >= Target AND Actual < Warning
        ELSIF v_actual_percentage >= v_slo_record.target_percentage 
              AND v_actual_percentage < v_slo_record.warning_percentage THEN
            v_health_status := 'warning';
        ELSE
            v_health_status := 'unknown';
        END IF;
        
        -- Calculate error budget components
        v_error_budget_allowed := 100 - v_slo_record.target_percentage;
        v_error_budget_utilized := GREATEST(0, v_slo_record.target_percentage - v_actual_percentage);
        v_error_budget_remaining := v_error_budget_allowed - v_error_budget_utilized;
        
        -- Insert or update slo_calculated_metrics
        INSERT INTO public.slo_calculated_metrics (
            slo_id,
            application_name,
            slo_name,
            category,
            target_percentage,
            warning_percentage,
            actual_percentage,
            slo_health_status,
            error_budget_allowed,
            error_budget_utilized,
            error_budget_remaining,
            calculated_at,
            calculated_date,
            updated_at
        ) VALUES (
            v_slo_record.id,
            v_slo_record.application,
            v_slo_record.name,
            v_slo_record.slo_category::TEXT,
            v_slo_record.target_percentage,
            v_slo_record.warning_percentage,
            v_actual_percentage,
            v_health_status,
            v_error_budget_allowed,
            v_error_budget_utilized,
            v_error_budget_remaining,
            CURRENT_TIMESTAMP,
            CURRENT_DATE,
            CURRENT_TIMESTAMP
        )
        ON CONFLICT (slo_id, calculated_date)
        DO UPDATE SET
            application_name = EXCLUDED.application_name,
            slo_name = EXCLUDED.slo_name,
            category = EXCLUDED.category,
            target_percentage = EXCLUDED.target_percentage,
            warning_percentage = EXCLUDED.warning_percentage,
            actual_percentage = EXCLUDED.actual_percentage,
            slo_health_status = EXCLUDED.slo_health_status,
            error_budget_allowed = EXCLUDED.error_budget_allowed,
            error_budget_utilized = EXCLUDED.error_budget_utilized,
            error_budget_remaining = EXCLUDED.error_budget_remaining,
            calculated_at = EXCLUDED.calculated_at,
            updated_at = CURRENT_TIMESTAMP;
        
        v_updated_count := v_updated_count + 1;
        
        -- Return row for this SLO
        RETURN QUERY SELECT 
            v_slo_record.id,
            v_slo_record.name,
            v_actual_percentage,
            v_health_status,
            v_updated_count;
    END LOOP;
    
    -- If no records were processed, return a message
    IF v_updated_count = 0 THEN
        RAISE NOTICE 'No active SLOs found to update';
    END IF;
    
    RETURN;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error updating slo_calculated_metrics: %', SQLERRM;
        RETURN;
END;
$$;

-- Add helpful comment
COMMENT ON FUNCTION public.update_slo_calculated_metrics_manual IS 
'Manually updates actual_percentage and slo_health_status in slo_calculated_metrics table.
Parameters:
  - p_slo_id (UUID, optional): Specific SLO ID to update. If NULL, updates all active SLOs.
  
Usage Examples:
  -- Update all active SLOs
  SELECT * FROM update_slo_calculated_metrics_manual();
  
  -- Update specific SLO
  SELECT * FROM update_slo_calculated_metrics_manual(''9a353bb0-bcc9-4c06-99b5-568bfabaf795'');
  
Returns: Table with slo_id, slo_name, actual_percentage, slo_health_status, and updated_count';

-- Grant execution permissions to authenticated users
GRANT EXECUTE ON FUNCTION public.update_slo_calculated_metrics_manual(UUID) TO authenticated;

-- Create a convenience function to update all SLOs at once
CREATE OR REPLACE FUNCTION public.refresh_all_slo_calculated_metrics()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_total_updated INTEGER := 0;
BEGIN
    -- Call the main update function for all SLOs
    SELECT COUNT(*) INTO v_total_updated
    FROM public.update_slo_calculated_metrics_manual();
    
    RAISE NOTICE 'Updated % SLO calculated metrics', v_total_updated;
    
    RETURN v_total_updated;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error refreshing all SLO calculated metrics: %', SQLERRM;
        RETURN 0;
END;
$$;

COMMENT ON FUNCTION public.refresh_all_slo_calculated_metrics IS 
'Convenience function to refresh all active SLO calculated metrics at once.
Returns: Total count of updated SLOs.

Usage:
  SELECT refresh_all_slo_calculated_metrics();';

GRANT EXECUTE ON FUNCTION public.refresh_all_slo_calculated_metrics() TO authenticated;