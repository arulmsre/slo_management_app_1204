-- Location: supabase/migrations/20250107225000_fix_warning_target_constraint.sql
-- Schema Analysis: Existing SLO management schema with warning_percentage and target_percentage columns
-- Integration Type: Modification - Fixing constraint violation and business rule enforcement
-- Dependencies: slos table (already exists)

-- Step 1: First, let's identify and drop any existing problematic constraints
DO $$
BEGIN
    -- Drop the existing constraint that's causing issues
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'slos_check' 
        AND table_name = 'slos'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.slos DROP CONSTRAINT slos_check;
        RAISE NOTICE 'Dropped existing constraint: slos_check';
    END IF;
    
    -- Also check for any other related constraints
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'check_target_greater_than_warning' 
        AND table_name = 'slos'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.slos DROP CONSTRAINT check_target_greater_than_warning;
        RAISE NOTICE 'Dropped incorrect constraint: check_target_greater_than_warning';
    END IF;
    
    -- Check for any warning greater than target constraints
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'chk_warning_greater_than_target' 
        AND table_name = 'slos'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.slos DROP CONSTRAINT chk_warning_greater_than_target;
        RAISE NOTICE 'Dropped existing constraint to recreate: chk_warning_greater_than_target';
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping constraints: %', SQLERRM;
END $$;

-- Step 2: Fix existing data that violates the business rule (warning > target for SLO availability)
-- The sample data shows target=99.9 and warning=94.9, which is backwards for SLO monitoring
DO $$
DECLARE
    updated_count INTEGER := 0;
    violation_count INTEGER := 0;
BEGIN
    -- Count violations first
    SELECT COUNT(*) INTO violation_count
    FROM public.slos 
    WHERE warning_percentage <= target_percentage;
    
    IF violation_count > 0 THEN
        RAISE NOTICE 'Found % SLO records that violate warning > target business rule', violation_count;
        
        -- For SLO availability calculations, warning should be greater than target
        -- This allows early alerting before SLA violations occur
        UPDATE public.slos 
        SET warning_percentage = CASE
            -- For very high targets (>99.5%), add small increment to stay within bounds
            WHEN target_percentage >= 99.5 THEN LEAST(target_percentage + 0.05, 99.999)
            -- For high targets (>99%), add moderate increment  
            WHEN target_percentage >= 99.0 THEN LEAST(target_percentage + 0.1, 99.999)
            -- For standard targets (>95%), add reasonable buffer
            WHEN target_percentage >= 95.0 THEN LEAST(target_percentage + 0.5, 99.999)
            -- For lower targets, add larger buffer
            WHEN target_percentage >= 90.0 THEN LEAST(target_percentage + 1.0, 99.999)
            ELSE LEAST(target_percentage + 2.0, 99.999)
        END,
        updated_at = CURRENT_TIMESTAMP
        WHERE warning_percentage <= target_percentage;
        
        GET DIAGNOSTICS updated_count = ROW_COUNT;
        RAISE NOTICE 'Updated % SLO records to comply with warning > target business rule', updated_count;
    ELSE
        RAISE NOTICE 'No SLO records need updating - all already comply with warning > target rule';
    END IF;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error updating existing records: %', SQLERRM;
        RAISE;
END $$;

-- Step 3: Add the correct constraint with proper naming and business logic
ALTER TABLE public.slos 
ADD CONSTRAINT chk_slo_warning_greater_than_target 
CHECK (warning_percentage > target_percentage);

-- Step 4: Add performance index for the constraint validation queries
CREATE INDEX IF NOT EXISTS idx_slos_warning_target_validation 
ON public.slos(warning_percentage, target_percentage)
WHERE warning_percentage IS NOT NULL AND target_percentage IS NOT NULL;

-- Step 5: Add comprehensive comments explaining the business rule
COMMENT ON CONSTRAINT chk_slo_warning_greater_than_target ON public.slos IS 
'Business Rule: Warning percentage must be greater than target percentage. For SLO availability monitoring, warning alerts should trigger before target violation occurs. This ensures early intervention and prevents SLA breaches.';

-- Step 6: Create helper functions for SLO validation and management
CREATE OR REPLACE FUNCTION public.validate_slo_thresholds(
    target_pct NUMERIC,
    warning_pct NUMERIC
)
RETURNS TABLE(
    is_valid BOOLEAN,
    message TEXT,
    suggested_warning NUMERIC
)
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    -- Validate inputs
    IF target_pct IS NULL OR warning_pct IS NULL THEN
        RETURN QUERY SELECT 
            false,
            'Both target and warning percentages are required',
            NULL::NUMERIC;
        RETURN;
    END IF;
    
    -- Check bounds
    IF target_pct < 0 OR target_pct > 99.999 OR warning_pct < 0 OR warning_pct > 99.999 THEN
        RETURN QUERY SELECT 
            false,
            'Percentages must be between 0 and 99.999',
            NULL::NUMERIC;
        RETURN;
    END IF;
    
    -- Validate the business rule: warning > target
    IF warning_pct <= target_pct THEN
        RETURN QUERY SELECT 
            false,
            'Warning percentage must be greater than target percentage for proper SLO monitoring',
            CASE 
                WHEN target_pct >= 99.5 THEN LEAST(target_pct + 0.05, 99.999)
                WHEN target_pct >= 99.0 THEN LEAST(target_pct + 0.1, 99.999)
                WHEN target_pct >= 95.0 THEN LEAST(target_pct + 0.5, 99.999)
                WHEN target_pct >= 90.0 THEN LEAST(target_pct + 1.0, 99.999)
                ELSE LEAST(target_pct + 2.0, 99.999)
            END;
    ELSE
        RETURN QUERY SELECT 
            true,
            'SLO thresholds are valid',
            warning_pct;
    END IF;
END;
$$;

COMMENT ON FUNCTION public.validate_slo_thresholds(NUMERIC, NUMERIC) IS 
'Validates SLO threshold business rules and suggests corrections if needed. Returns validation status, message, and suggested warning percentage that respects NUMERIC constraints.';

-- Step 7: Create a function to suggest optimal warning thresholds
CREATE OR REPLACE FUNCTION public.suggest_warning_percentage(target_pct NUMERIC)
RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
AS $$
SELECT CASE 
    WHEN target_pct IS NULL THEN NULL
    WHEN target_pct < 0 OR target_pct > 99.999 THEN NULL
    WHEN target_pct >= 99.5 THEN LEAST(target_pct + 0.05, 99.999)
    WHEN target_pct >= 99.0 THEN LEAST(target_pct + 0.1, 99.999)
    WHEN target_pct >= 95.0 THEN LEAST(target_pct + 0.5, 99.999)
    WHEN target_pct >= 90.0 THEN LEAST(target_pct + 1.0, 99.999)
    ELSE LEAST(target_pct + 2.0, 99.999)
END;
$$;

COMMENT ON FUNCTION public.suggest_warning_percentage(NUMERIC) IS 
'Suggests an appropriate warning percentage based on target percentage for new SLO creation. Uses industry best practices for different availability tiers while respecting NUMERIC(5,3) column constraints.';

-- Step 8: Create a trigger to automatically validate and fix percentages on insert/update
CREATE OR REPLACE FUNCTION public.validate_slo_percentages()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Ensure percentages stay within valid bounds for NUMERIC constraints
    IF NEW.target_percentage > 99.999 THEN
        NEW.target_percentage := 99.999;
        RAISE NOTICE 'Target percentage capped at 99.999 to respect column constraints';
    END IF;
    
    IF NEW.warning_percentage > 99.999 THEN
        NEW.warning_percentage := 99.999;
        RAISE NOTICE 'Warning percentage capped at 99.999 to respect column constraints';
    END IF;
    
    -- Auto-fix warning percentage if it violates business rule
    IF NEW.warning_percentage IS NOT NULL AND NEW.target_percentage IS NOT NULL THEN
        IF NEW.warning_percentage <= NEW.target_percentage THEN
            NEW.warning_percentage := public.suggest_warning_percentage(NEW.target_percentage);
            RAISE NOTICE 'Warning percentage automatically adjusted to % to comply with business rule', NEW.warning_percentage;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Apply the validation trigger
DROP TRIGGER IF EXISTS validate_slo_percentages_trigger ON public.slos;
CREATE TRIGGER validate_slo_percentages_trigger 
    BEFORE INSERT OR UPDATE ON public.slos
    FOR EACH ROW 
    EXECUTE FUNCTION public.validate_slo_percentages();

COMMENT ON FUNCTION public.validate_slo_percentages() IS 
'Trigger function to automatically enforce percentage bounds and business rules, preventing constraint violations and numeric overflow errors.';

-- Step 9: Create a function to audit and report SLO threshold health
CREATE OR REPLACE FUNCTION public.audit_slo_thresholds()
RETURNS TABLE(
    slo_id UUID,
    slo_name TEXT,
    target_percentage NUMERIC,
    warning_percentage NUMERIC,
    threshold_gap NUMERIC,
    recommendation TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        s.id,
        s.name,
        s.target_percentage,
        s.warning_percentage,
        (s.warning_percentage - s.target_percentage) as threshold_gap,
        CASE 
            WHEN s.warning_percentage <= s.target_percentage THEN 'CRITICAL: Warning must be greater than target'
            WHEN (s.warning_percentage - s.target_percentage) < 0.1 AND s.target_percentage >= 99.0 THEN 'WARNING: Gap too small for high-availability SLO'
            WHEN (s.warning_percentage - s.target_percentage) < 1.0 AND s.target_percentage < 95.0 THEN 'INFO: Consider larger gap for better alerting'
            ELSE 'OK: Thresholds properly configured'
        END as recommendation
    FROM public.slos s
    WHERE s.target_percentage IS NOT NULL AND s.warning_percentage IS NOT NULL
    ORDER BY 
        CASE 
            WHEN s.warning_percentage <= s.target_percentage THEN 1
            WHEN (s.warning_percentage - s.target_percentage) < 0.1 THEN 2
            ELSE 3
        END,
        s.name;
END;
$$;

COMMENT ON FUNCTION public.audit_slo_thresholds() IS 
'Audits all SLO thresholds and provides recommendations for improving alerting effectiveness. Returns prioritized list with most critical issues first.';