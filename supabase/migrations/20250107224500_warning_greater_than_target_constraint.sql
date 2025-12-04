-- Location: supabase/migrations/20250107224500_warning_greater_than_target_constraint.sql
-- Schema Analysis: Existing SLO management schema with warning_percentage and target_percentage columns
-- Integration Type: Modification - Adding database constraint to enforce business rule
-- Dependencies: slos table (already exists)

-- Step 1: First, update existing sample data to comply with the new constraint
-- The constraint requires warning_percentage > target_percentage
DO $$
DECLARE
    updated_count INTEGER := 0;
BEGIN
    -- Update any existing records that violate the new constraint
    -- Set warning_percentage to target_percentage + 5.0 for those violations
    UPDATE public.slos 
    SET warning_percentage = target_percentage + 5.0,
        updated_at = CURRENT_TIMESTAMP
    WHERE warning_percentage <= target_percentage;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    
    RAISE NOTICE 'Updated % SLO records to comply with warning > target constraint', updated_count;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error updating existing records: %', SQLERRM;
        -- Re-raise the exception to stop migration if data update fails
        RAISE;
END $$;

-- Step 2: Now add the constraint to ensure warning_percentage > target_percentage
-- This will only succeed if all existing data complies with the constraint
ALTER TABLE public.slos 
ADD CONSTRAINT chk_warning_greater_than_target 
CHECK (warning_percentage > target_percentage);

-- Step 3: Add index for better performance on the constraint
CREATE INDEX IF NOT EXISTS idx_slos_warning_target_check 
ON public.slos(warning_percentage, target_percentage);

-- Step 4: Add a helpful comment to document the business rule
COMMENT ON CONSTRAINT chk_warning_greater_than_target ON public.slos IS 
'Ensures warning percentage threshold is always higher than target percentage. Warning alerts should trigger before target violation occurs.';

-- Step 5: Add a function to validate and suggest warning percentages
CREATE OR REPLACE FUNCTION public.suggest_warning_percentage(target_pct NUMERIC)
RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
AS $$
SELECT CASE 
    WHEN target_pct >= 99.0 THEN target_pct + 1.0
    WHEN target_pct >= 95.0 THEN target_pct + 2.0
    ELSE target_pct + 5.0
END;
$$;

COMMENT ON FUNCTION public.suggest_warning_percentage(NUMERIC) IS 
'Suggests an appropriate warning percentage based on target percentage for new SLO creation';