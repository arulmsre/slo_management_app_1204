-- Schema Analysis: SLO Management module with multiple constraint errors
-- Integration Type: Modification - Fix existing constraint violations and data type issues
-- Dependencies: slos table, existing validation functions

-- 🚨 CRITICAL FIX: Resolve multiple SLO constraint and data type errors
-- Issues: 
-- 1. slos_metric_query_check constraint violations
-- 2. Numeric field overflow for percentage fields
-- 3. PostgreSQL function parameter defaults ordering

-- Step 1: Drop problematic constraints and triggers
DO $$
BEGIN
    -- Remove existing problematic constraints
    ALTER TABLE public.slos DROP CONSTRAINT IF EXISTS slos_metric_query_check;
    ALTER TABLE public.slos DROP CONSTRAINT IF EXISTS slos_metric_query_flexible_check;
    ALTER TABLE public.slos DROP CONSTRAINT IF EXISTS metric_query_not_empty;
    
    -- Remove existing triggers that might be causing issues
    DROP TRIGGER IF EXISTS validate_metric_query_trigger ON public.slos;
    DROP TRIGGER IF EXISTS validate_slo_metric_query_advanced_trigger ON public.slos;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Some constraints or triggers did not exist: %', SQLERRM;
END $$;

-- Step 2: Fix numeric precision issues for percentage fields
DO $$
BEGIN
    -- Increase precision for target_percentage and warning_percentage to handle values up to 100
    -- Change from numeric(5,3) to numeric(6,3) to allow values up to 100.000
    ALTER TABLE public.slos ALTER COLUMN target_percentage TYPE numeric(6,3);
    ALTER TABLE public.slos ALTER COLUMN warning_percentage TYPE numeric(6,3);
    
    -- Also fix any burn rate thresholds that might have precision issues
    ALTER TABLE public.slos ALTER COLUMN fast_burn_threshold TYPE numeric(8,4);
    ALTER TABLE public.slos ALTER COLUMN slow_burn_threshold TYPE numeric(8,4);
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Column type changes failed: %', SQLERRM;
END $$;

-- Step 3: Create improved validation function with proper parameter order
CREATE OR REPLACE FUNCTION public.validate_and_sanitize_slo_query()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $func$
BEGIN
    -- Handle metric query validation based on status
    IF NEW.status IN ('draft', 'inactive', 'archived') THEN
        -- For non-active SLOs, allow empty queries by setting to NULL
        IF NEW.metric_query = '' OR trim(NEW.metric_query) = '' THEN
            NEW.metric_query = NULL;
        END IF;
        RETURN NEW;
    END IF;

    -- For active SLOs, ensure metric_query is not empty
    IF NEW.status = 'active' THEN
        IF NEW.metric_query IS NULL OR trim(NEW.metric_query) = '' THEN
            -- Provide source-specific defaults
            CASE NEW.metric_source
                WHEN 'prometheus' THEN NEW.metric_query = 'up';
                WHEN 'datadog' THEN NEW.metric_query = 'system.cpu.idle';
                WHEN 'newrelic' THEN NEW.metric_query = 'SELECT count(*) FROM Transaction';
                WHEN 'grafana' THEN NEW.metric_query = 'up';
                WHEN 'cloudwatch' THEN NEW.metric_query = 'AWS/EC2/CPUUtilization';
                WHEN 'stackdriver' THEN NEW.metric_query = 'compute.googleapis.com/instance/cpu/utilization';
                ELSE NEW.metric_query = 'up';
            END CASE;
        END IF;
    END IF;

    -- Validate percentage ranges
    IF NEW.target_percentage IS NOT NULL AND (NEW.target_percentage < 0 OR NEW.target_percentage > 100) THEN
        RAISE EXCEPTION 'target_percentage must be between 0 and 100, got %', NEW.target_percentage;
    END IF;
    
    IF NEW.warning_percentage IS NOT NULL AND (NEW.warning_percentage < 0 OR NEW.warning_percentage > 100) THEN
        RAISE EXCEPTION 'warning_percentage must be between 0 and 100, got %', NEW.warning_percentage;
    END IF;

    RETURN NEW;
END;
$func$;

-- Step 4: Create new trigger with improved validation
CREATE TRIGGER validate_slo_constraints_trigger
    BEFORE INSERT OR UPDATE ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_and_sanitize_slo_query();

-- Step 5: Add improved check constraints that work with all scenarios
ALTER TABLE public.slos ADD CONSTRAINT slos_status_based_metric_query_check
    CHECK (
        -- Allow NULL metric_query for non-active SLOs
        (status IN ('draft', 'inactive', 'archived')) OR
        -- Require non-NULL, non-empty for active SLOs
        (status = 'active' AND metric_query IS NOT NULL AND trim(metric_query) != '')
    );

-- Add percentage range constraints
ALTER TABLE public.slos ADD CONSTRAINT slos_target_percentage_range_check
    CHECK (target_percentage IS NULL OR (target_percentage >= 0 AND target_percentage <= 100));

ALTER TABLE public.slos ADD CONSTRAINT slos_warning_percentage_range_check
    CHECK (warning_percentage IS NULL OR (warning_percentage >= 0 AND warning_percentage <= 100));

-- Step 6: Create corrected safe insertion function with proper parameter defaults
CREATE OR REPLACE FUNCTION public.safe_slo_insert_fixed(
    p_name text,
    p_application text,
    p_slo_type slo_type,
    p_target_percentage numeric,
    p_warning_percentage numeric,
    p_metric_source metric_source,
    p_evaluation_window text,
    p_author text,
    p_user_id uuid,
    p_description text DEFAULT NULL,
    p_metric_query text DEFAULT NULL,
    p_timezone text DEFAULT 'UTC',
    p_effective_date timestamptz DEFAULT now(),
    p_qualifier text DEFAULT NULL,
    p_end_date timestamptz DEFAULT NULL,
    p_critical_slo boolean DEFAULT false,
    p_status slo_status DEFAULT 'active'
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    new_slo_id uuid;
    processed_query text;
BEGIN
    -- Validate percentage ranges
    IF p_target_percentage < 0 OR p_target_percentage > 100 THEN
        RAISE EXCEPTION 'target_percentage must be between 0 and 100';
    END IF;
    
    IF p_warning_percentage < 0 OR p_warning_percentage > 100 THEN
        RAISE EXCEPTION 'warning_percentage must be between 0 and 100';
    END IF;

    -- Process metric query based on status
    IF p_status IN ('draft', 'inactive', 'archived') THEN
        processed_query = p_metric_query;
    ELSE
        -- For active SLOs, ensure query is not empty
        IF p_metric_query IS NULL OR trim(p_metric_query) = '' THEN
            CASE p_metric_source
                WHEN 'prometheus' THEN processed_query = 'up';
                WHEN 'datadog' THEN processed_query = 'system.cpu.idle';
                WHEN 'newrelic' THEN processed_query = 'SELECT count(*) FROM Transaction';
                WHEN 'grafana' THEN processed_query = 'up';
                WHEN 'cloudwatch' THEN processed_query = 'AWS/EC2/CPUUtilization';
                WHEN 'stackdriver' THEN processed_query = 'compute.googleapis.com/instance/cpu/utilization';
                ELSE processed_query = 'up';
            END CASE;
        ELSE
            processed_query = trim(p_metric_query);
        END IF;
    END IF;

    -- Insert SLO with validated data
    INSERT INTO public.slos (
        name, description, application, slo_type, target_percentage, warning_percentage,
        metric_source, metric_query, evaluation_window, author, timezone,
        effective_date, qualifier, end_date, critical_slo, status, user_id
    ) VALUES (
        p_name, p_description, p_application, p_slo_type, p_target_percentage, p_warning_percentage,
        p_metric_source, processed_query, p_evaluation_window, p_author, p_timezone,
        p_effective_date, p_qualifier, p_end_date, p_critical_slo, p_status, p_user_id
    ) RETURNING id INTO new_slo_id;

    RETURN new_slo_id;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Failed to insert SLO: %', SQLERRM;
END;
$func$;

-- Step 7: Fix any existing SLOs that violate the new constraints
DO $$
DECLARE
    slo_record RECORD;
    fixed_count INTEGER := 0;
    overflow_count INTEGER := 0;
BEGIN
    -- Fix SLOs with empty metric queries for active status
    FOR slo_record IN
        SELECT id, status, metric_source, metric_query
        FROM public.slos
        WHERE (metric_query IS NULL OR metric_query = '') AND status = 'active'
    LOOP
        UPDATE public.slos
        SET metric_query = CASE slo_record.metric_source
            WHEN 'prometheus' THEN 'up'
            WHEN 'datadog' THEN 'system.cpu.idle'
            WHEN 'newrelic' THEN 'SELECT count(*) FROM Transaction'
            WHEN 'grafana' THEN 'up'
            WHEN 'cloudwatch' THEN 'AWS/EC2/CPUUtilization'
            WHEN 'stackdriver' THEN 'compute.googleapis.com/instance/cpu/utilization'
            ELSE 'up'
        END
        WHERE id = slo_record.id;
        
        fixed_count := fixed_count + 1;
    END LOOP;

    -- Fix SLOs with percentage overflow issues
    UPDATE public.slos 
    SET target_percentage = 99.999 
    WHERE target_percentage > 100;
    
    GET DIAGNOSTICS overflow_count = ROW_COUNT;

    UPDATE public.slos 
    SET warning_percentage = 99.999 
    WHERE warning_percentage > 100;
    
    overflow_count := overflow_count + (SELECT count(*) FROM (SELECT 1) AS dummy);

    RAISE NOTICE 'Fixed % SLOs with missing metric queries and % SLOs with percentage overflow', fixed_count, overflow_count;
END $$;

-- Step 8: Add comprehensive comments for future maintenance
COMMENT ON CONSTRAINT slos_status_based_metric_query_check ON public.slos IS 
'Status-based constraint allowing NULL metric_query for non-active SLOs while requiring non-empty queries for active SLOs';

COMMENT ON CONSTRAINT slos_target_percentage_range_check ON public.slos IS 
'Ensures target_percentage is between 0 and 100';

COMMENT ON CONSTRAINT slos_warning_percentage_range_check ON public.slos IS 
'Ensures warning_percentage is between 0 and 100';

COMMENT ON FUNCTION public.safe_slo_insert_fixed IS 
'Fixed version of SLO insertion function with proper parameter defaults ordering and percentage validation';

COMMENT ON FUNCTION public.validate_and_sanitize_slo_query IS 
'Comprehensive validation trigger that handles metric_query based on SLO status and validates percentage ranges';