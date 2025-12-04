-- Location: supabase/migrations/20251121041846_add_slo_health_status_calculation.sql
-- Schema Analysis: Extending existing slos table to add automatic health status calculation
-- Integration Type: Modificative - Adding function and trigger to existing slos table
-- Dependencies: public.slos (existing table with slo_health_status, current_percentage, error_budget columns)

-- Function to calculate SLO health status and metrics based on actual vs target percentages
-- This implements the user's exact calculation logic:
-- Rule 1: If Actual >= Target AND Actual >= Warning → Status = "Healthy"
-- Rule 2: If Actual < Target → Status = "Critical" 
-- Rule 3: If Actual >= Target AND Actual < Warning → Status = "Warning"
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
    
    -- Apply user's health status calculation logic
    -- Rule 1: If Actual >= Target AND Actual >= Warning → "Healthy"
    IF v_actual_percentage >= v_target_percentage AND v_actual_percentage >= v_warning_threshold THEN
        v_health_status := 'healthy';
    -- Rule 2: If Actual < Target → "Critical"
    ELSIF v_actual_percentage < v_target_percentage THEN
        v_health_status := 'critical';
    -- Rule 3: If Actual >= Target AND Actual < Warning → "Warning"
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

-- Drop existing trigger if it exists to avoid conflicts
DROP TRIGGER IF EXISTS update_slo_health_status_trigger ON public.slos;

-- Create trigger to automatically calculate health metrics on INSERT or UPDATE
-- Fires BEFORE the operation to update the row before it's stored
CREATE TRIGGER update_slo_health_status_trigger
    BEFORE INSERT OR UPDATE OF current_percentage, target_percentage, warning_percentage
    ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.calculate_slo_health_metrics();

-- Update existing SLO records with calculated health status and error budget
-- This ensures all existing records have proper calculated values
UPDATE public.slos
SET 
    current_percentage = COALESCE(current_percentage, 0),
    target_percentage = COALESCE(target_percentage, 95),
    warning_percentage = COALESCE(warning_percentage, 97)
WHERE id IS NOT NULL;

-- Add helpful comment for documentation
COMMENT ON FUNCTION public.calculate_slo_health_metrics() IS 
'Automatically calculates SLO health status and error budget based on actual, target, and warning percentages. 
Implements three-tier health logic: healthy (actual >= target AND actual >= warning), 
critical (actual < target), warning (actual >= target AND actual < warning).';