-- Location: supabase/migrations/20250107230000_fix_slo_percentage_constraints.sql
-- Schema Analysis: Existing SLOs table has target_percentage and warning_percentage as numeric(5,3)
-- Integration Type: Modification - Fix numeric constraints for percentage fields
-- Dependencies: public.slos table (existing)

-- Problem: numeric(5,3) only allows values up to 99.999, but SLO percentages need to support 100.0%
-- Solution: Change to numeric(6,3) to allow values up to 999.999, which covers 0-100% range safely

-- Fix target_percentage column constraint
ALTER TABLE public.slos 
ALTER COLUMN target_percentage TYPE numeric(6,3);

-- Fix warning_percentage column constraint  
ALTER TABLE public.slos 
ALTER COLUMN warning_percentage TYPE numeric(6,3);

-- Fix current_percentage column constraint (if it exists with same issue)
ALTER TABLE public.slos 
ALTER COLUMN current_percentage TYPE numeric(6,3);

-- Fix fast_burn_threshold and slow_burn_threshold constraints
ALTER TABLE public.slos 
ALTER COLUMN fast_burn_threshold TYPE numeric(6,3);

ALTER TABLE public.slos 
ALTER COLUMN slow_burn_threshold TYPE numeric(6,3);

-- Add validation constraint to ensure percentages are within valid range (0-100%)
ALTER TABLE public.slos 
ADD CONSTRAINT check_target_percentage_range 
CHECK (target_percentage >= 0 AND target_percentage <= 100);

ALTER TABLE public.slos 
ADD CONSTRAINT check_warning_percentage_range 
CHECK (warning_percentage >= 0 AND warning_percentage <= 100);

ALTER TABLE public.slos 
ADD CONSTRAINT check_current_percentage_range 
CHECK (current_percentage IS NULL OR (current_percentage >= 0 AND current_percentage <= 100));

-- Ensure warning_percentage is always greater than or equal to target_percentage
ALTER TABLE public.slos 
ADD CONSTRAINT check_warning_greater_than_target 
CHECK (warning_percentage >= target_percentage);

-- Update any existing records that might have invalid data (should be rare)
UPDATE public.slos 
SET target_percentage = LEAST(target_percentage, 100.0)
WHERE target_percentage > 100.0;

UPDATE public.slos 
SET warning_percentage = LEAST(warning_percentage, 100.0)
WHERE warning_percentage > 100.0;

UPDATE public.slos 
SET current_percentage = LEAST(current_percentage, 100.0)
WHERE current_percentage > 100.0;

-- Ensure warning_percentage is at least equal to target_percentage after updates
UPDATE public.slos 
SET warning_percentage = target_percentage + 2.0
WHERE warning_percentage < target_percentage;

-- Create enhanced validation function for SLO percentage constraints
CREATE OR REPLACE FUNCTION public.validate_slo_percentage_constraints()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Ensure target_percentage is within valid range
    IF NEW.target_percentage IS NOT NULL THEN
        NEW.target_percentage := GREATEST(0, LEAST(NEW.target_percentage, 100));
    END IF;

    -- Ensure warning_percentage is within valid range
    IF NEW.warning_percentage IS NOT NULL THEN
        NEW.warning_percentage := GREATEST(0, LEAST(NEW.warning_percentage, 100));
    END IF;

    -- Ensure current_percentage is within valid range
    IF NEW.current_percentage IS NOT NULL THEN
        NEW.current_percentage := GREATEST(0, LEAST(NEW.current_percentage, 100));
    END IF;

    -- Auto-adjust warning_percentage if it's less than target_percentage
    IF NEW.target_percentage IS NOT NULL AND NEW.warning_percentage IS NOT NULL THEN
        IF NEW.warning_percentage < NEW.target_percentage THEN
            NEW.warning_percentage := LEAST(NEW.target_percentage + 2.0, 100.0);
        END IF;
    END IF;

    -- Set default warning_percentage if not provided but target_percentage exists
    IF NEW.warning_percentage IS NULL AND NEW.target_percentage IS NOT NULL THEN
        NEW.warning_percentage := LEAST(NEW.target_percentage + 2.0, 100.0);
    END IF;

    RETURN NEW;
END;
$$;

-- Replace existing percentage validation trigger with enhanced version
DROP TRIGGER IF EXISTS validate_slo_percentages_trigger ON public.slos;

CREATE TRIGGER validate_slo_percentage_constraints_trigger
    BEFORE INSERT OR UPDATE ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_slo_percentage_constraints();

-- Add helpful comment
COMMENT ON FUNCTION public.validate_slo_percentage_constraints() IS 
'Enhanced validation function for SLO percentage fields to prevent numeric overflow and ensure logical constraints';