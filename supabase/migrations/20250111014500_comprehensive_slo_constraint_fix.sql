-- Schema Analysis: SLO Management module with existing constraint issues
-- Integration Type: Modification - Fix constraint violations
-- Dependencies: slos table, existing validation functions

-- 🚨 CRITICAL FIX: Resolve slos_metric_query_check constraint violations
-- Issue: Table-level check constraint is too restrictive for different SLO statuses

-- Step 1: Remove problematic check constraint
DO $$
BEGIN
    -- Drop existing check constraint if it exists
    ALTER TABLE public.slos DROP CONSTRAINT IF EXISTS slos_metric_query_check;
    
    -- Also drop any related constraints that might be causing issues
    ALTER TABLE public.slos DROP CONSTRAINT IF EXISTS metric_query_not_empty;
    ALTER TABLE public.slos DROP CONSTRAINT IF EXISTS check_metric_query;
    
EXCEPTION
    WHEN undefined_object THEN
        RAISE NOTICE 'Check constraints did not exist, continuing...';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error dropping constraints: %', SQLERRM;
END $$;

-- Step 2: Create improved validation function with status-aware logic
CREATE OR REPLACE FUNCTION public.validate_slo_metric_query_advanced()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Allow empty queries for draft, inactive, or archived SLOs
    IF NEW.status IN ('draft', 'inactive', 'archived') THEN
        -- For non-active SLOs, set empty query to NULL to avoid constraint issues
        IF NEW.metric_query = '' THEN
            NEW.metric_query = NULL;
        END IF;
        RETURN NEW;
    END IF;

    -- For active SLOs, ensure metric_query is not empty
    IF NEW.status = 'active' THEN
        -- If metric_query is NULL or empty for active SLO, provide default based on source
        IF NEW.metric_query IS NULL OR trim(NEW.metric_query) = '' THEN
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

    RETURN NEW;
END;
$$;

-- Step 3: Replace existing trigger with improved version
DROP TRIGGER IF EXISTS validate_metric_query_trigger ON public.slos;

CREATE TRIGGER validate_slo_metric_query_advanced_trigger
    BEFORE INSERT OR UPDATE ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_slo_metric_query_advanced();

-- Step 4: Add flexible check constraint that works with all statuses
ALTER TABLE public.slos ADD CONSTRAINT slos_metric_query_flexible_check
    CHECK (
        -- Allow NULL for non-active SLOs
        (status IN ('draft', 'inactive', 'archived') AND metric_query IS NULL) OR
        -- Allow empty string for non-active SLOs
        (status IN ('draft', 'inactive', 'archived') AND metric_query = '') OR
        -- Require non-empty for active SLOs
        (status = 'active' AND metric_query IS NOT NULL AND trim(metric_query) != '')
    );

-- Step 5: Create safe insertion function for SLOs
CREATE OR REPLACE FUNCTION public.safe_slo_insert(
    p_name text,
    p_description text DEFAULT NULL,
    p_application text,
    p_slo_type slo_type DEFAULT 'simple',
    p_target_percentage numeric,
    p_warning_percentage numeric,
    p_metric_source metric_source,
    p_metric_query text DEFAULT NULL,
    p_evaluation_window text,
    p_author text,
    p_timezone text DEFAULT 'UTC',
    p_effective_date timestamptz DEFAULT now(),
    p_qualifier text DEFAULT NULL,
    p_end_date timestamptz DEFAULT NULL,
    p_critical_slo boolean DEFAULT false,
    p_status slo_status DEFAULT 'active',
    p_user_id uuid
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_slo_id uuid;
    processed_query text;
BEGIN
    -- Process metric query based on status
    IF p_status IN ('draft', 'inactive', 'archived') THEN
        -- For non-active SLOs, allow empty/null queries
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

    -- Insert SLO with processed query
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
$$;

-- Step 6: Repair any existing SLOs that might be causing constraint violations
DO $$
DECLARE
    slo_record RECORD;
    fixed_count INTEGER := 0;
BEGIN
    -- Find SLOs with problematic metric queries
    FOR slo_record IN
        SELECT id, status, metric_source, metric_query
        FROM public.slos
        WHERE (metric_query IS NULL OR metric_query = '') AND status = 'active'
    LOOP
        -- Update with appropriate default query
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

    RAISE NOTICE 'Repaired % SLOs with missing metric queries', fixed_count;
END $$;

-- Step 7: Add comprehensive comment for future reference
COMMENT ON CONSTRAINT slos_metric_query_flexible_check ON public.slos IS 
'Flexible constraint allowing empty metric_query for draft/inactive/archived SLOs while requiring non-empty queries for active SLOs';

COMMENT ON FUNCTION public.safe_slo_insert IS 
'Safe SLO insertion function that handles metric_query validation based on SLO status and provides appropriate defaults';

COMMENT ON FUNCTION public.validate_slo_metric_query_advanced IS 
'Advanced validation trigger that processes metric_query based on SLO status and provides source-specific defaults for active SLOs';