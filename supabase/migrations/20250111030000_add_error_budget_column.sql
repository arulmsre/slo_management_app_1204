-- Location: supabase/migrations/20250111030000_add_error_budget_column.sql
-- Schema Analysis: Existing SLO management system with slos table
-- Integration Type: Adding missing error_budget column to existing slos table
-- Dependencies: public.slos table (exists)

-- Add error_budget column to existing slos table
-- This column stores the calculated error budget (100 - target_percentage)
ALTER TABLE public.slos 
ADD COLUMN error_budget NUMERIC(6,3) DEFAULT 0.000;

-- Add index for error_budget column for query performance
CREATE INDEX idx_slos_error_budget ON public.slos(error_budget);

-- Create a function to calculate and update error_budget automatically
CREATE OR REPLACE FUNCTION public.calculate_error_budget()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
BEGIN
    -- Calculate error budget as (100 - target_percentage)
    -- Ensure it's within valid range (0-100) and rounded to 3 decimal places
    NEW.error_budget := ROUND(
        GREATEST(0, LEAST(100, 100 - COALESCE(NEW.target_percentage, 95))), 
        3
    );
    RETURN NEW;
END;
$func$;

-- Create trigger to automatically calculate error_budget on INSERT and UPDATE
CREATE TRIGGER calculate_error_budget_trigger
    BEFORE INSERT OR UPDATE OF target_percentage ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.calculate_error_budget();

-- Update existing records to populate error_budget column
UPDATE public.slos 
SET error_budget = ROUND(
    GREATEST(0, LEAST(100, 100 - COALESCE(target_percentage, 95))), 
    3
)
WHERE error_budget IS NULL OR error_budget = 0;

-- Add comment to document the column purpose
COMMENT ON COLUMN public.slos.error_budget IS 'Calculated error budget (100 - target_percentage), automatically maintained by trigger';