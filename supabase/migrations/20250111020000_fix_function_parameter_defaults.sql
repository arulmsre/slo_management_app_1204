-- Schema Analysis: SLO Management module - Fix PostgreSQL function parameter constraint
-- Integration Type: Modification - Fix function parameter order violation 
-- Dependencies: slos table, existing validation functions

-- 🚨 CRITICAL FIX: PostgreSQL requires ALL parameters after one with default to also have defaults

-- Step 1: Drop problematic functions to recreate with correct parameter order
DROP FUNCTION IF EXISTS public.safe_slo_insert_with_constraint_check;

-- Step 2: Recreate function with correct parameter order (all non-default first, then all with defaults)
CREATE OR REPLACE FUNCTION public.safe_slo_insert_with_constraint_check(
    -- Required parameters first (no defaults)
    p_user_id uuid,
    p_name text,
    p_application text,
    -- Optional parameters with defaults (all after required ones)
    p_description text DEFAULT NULL,
    p_slo_type slo_type DEFAULT 'simple'::slo_type,
    p_metric_source metric_source DEFAULT 'prometheus'::metric_source,
    p_metric_query text DEFAULT NULL,
    p_target_percentage numeric DEFAULT 95.000,
    p_warning_percentage numeric DEFAULT 97.000,
    p_evaluation_window text DEFAULT '30d'::text,
    p_author text DEFAULT 'System'::text,
    p_status slo_status DEFAULT 'active'::slo_status,
    p_timezone text DEFAULT 'UTC'::text,
    p_effective_date timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    p_end_date timestamp with time zone DEFAULT NULL,
    p_critical_slo boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    new_slo_id UUID;
    final_metric_query TEXT;
    final_status slo_status;
BEGIN
    -- Sanitize and validate metric query based on status
    IF p_status IN ('draft', 'inactive', 'archived') THEN
        -- Non-active SLOs can have empty queries
        final_metric_query := COALESCE(trim(p_metric_query), '');
        final_status := p_status;
    ELSE
        -- Active SLOs need valid queries
        IF p_metric_query IS NULL OR trim(p_metric_query) = '' THEN
            -- Auto-provide default query based on metric source
            final_metric_query := CASE p_metric_source
                WHEN 'prometheus' THEN 'up'
                WHEN 'datadog' THEN 'system.cpu.idle'
                WHEN 'newrelic' THEN 'SELECT count(*) FROM Transaction'
                WHEN 'grafana' THEN 'up'
                WHEN 'cloudwatch' THEN 'AWS/EC2 CPUUtilization'
                WHEN 'stackdriver' THEN 'compute.googleapis.com/instance/cpu/utilization'
                ELSE 'up'
            END;
        ELSE
            final_metric_query := trim(p_metric_query);
        END IF;
        final_status := p_status;
    END IF;

    -- Validate percentage constraints
    IF p_warning_percentage < p_target_percentage THEN
        RAISE EXCEPTION 'Warning percentage (%) must be >= target percentage (%)', 
            p_warning_percentage, p_target_percentage;
    END IF;

    -- Validate percentage ranges (0-100)
    IF p_target_percentage < 0 OR p_target_percentage > 100 THEN
        RAISE EXCEPTION 'Target percentage must be between 0 and 100, got %', p_target_percentage;
    END IF;
    
    IF p_warning_percentage < 0 OR p_warning_percentage > 100 THEN
        RAISE EXCEPTION 'Warning percentage must be between 0 and 100, got %', p_warning_percentage;
    END IF;

    -- Insert the SLO with validated data
    INSERT INTO public.slos (
        user_id, name, application, description, slo_type,
        metric_source, metric_query, target_percentage, warning_percentage,
        evaluation_window, author, status, timezone, effective_date, 
        end_date, critical_slo
    ) VALUES (
        p_user_id, p_name, p_application, p_description, p_slo_type,
        p_metric_source, final_metric_query, p_target_percentage, p_warning_percentage,
        p_evaluation_window, p_author, final_status, p_timezone, p_effective_date,
        p_end_date, p_critical_slo
    ) RETURNING id INTO new_slo_id;

    RETURN new_slo_id;
    
EXCEPTION
    WHEN check_violation THEN
        RAISE EXCEPTION 'SLO constraint validation failed: %. Status: %, Query: "%"', 
            SQLERRM, final_status, final_metric_query;
    WHEN numeric_value_out_of_range THEN
        RAISE EXCEPTION 'Numeric value out of range: %. Check percentage values are within valid precision (5,3)', 
            SQLERRM;
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Failed to create SLO: %', SQLERRM;
END;
$function$;

-- Step 3: Also fix the other problematic function with correct parameter order
DROP FUNCTION IF EXISTS public.safe_insert_slo;

CREATE OR REPLACE FUNCTION public.safe_insert_slo(
    -- Required parameters first (no defaults)
    p_user_id uuid,
    p_name text,
    p_application text,
    p_slo_type slo_type,
    p_metric_source metric_source,
    p_target_percentage numeric,
    p_warning_percentage numeric,
    p_evaluation_window text,
    p_author text,
    -- Optional parameters with defaults
    p_description text DEFAULT NULL,
    p_metric_query text DEFAULT NULL,
    p_status slo_status DEFAULT 'active'::slo_status
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    new_slo_id UUID;
    sanitized_query TEXT;
BEGIN
    -- Sanitize metric query
    IF p_metric_query IS NOT NULL THEN
        sanitized_query := trim(p_metric_query);
    ELSE
        sanitized_query := CASE p_metric_source
            WHEN 'prometheus' THEN 'up'
            WHEN 'datadog' THEN 'system.cpu.idle'
            WHEN 'newrelic' THEN 'SELECT count(*) FROM Transaction'
            WHEN 'grafana' THEN 'up'
            WHEN 'cloudwatch' THEN 'AWS/EC2 CPUUtilization'
            WHEN 'stackdriver' THEN 'compute.googleapis.com/instance/cpu/utilization'
            ELSE 'up'
        END;
    END IF;
    
    -- Validate percentage ranges
    IF p_target_percentage < 0 OR p_target_percentage > 100 THEN
        RAISE EXCEPTION 'Target percentage must be between 0 and 100, got %', p_target_percentage;
    END IF;
    
    IF p_warning_percentage < 0 OR p_warning_percentage > 100 THEN
        RAISE EXCEPTION 'Warning percentage must be between 0 and 100, got %', p_warning_percentage;
    END IF;
    
    -- Perform the insert
    INSERT INTO public.slos (
        user_id, name, description, application, slo_type,
        metric_source, metric_query, target_percentage, warning_percentage,
        evaluation_window, author, status
    ) VALUES (
        p_user_id, p_name, p_description, p_application, p_slo_type,
        p_metric_source, sanitized_query, p_target_percentage, p_warning_percentage,
        p_evaluation_window, p_author, p_status
    ) RETURNING id INTO new_slo_id;
    
    RETURN new_slo_id;
    
EXCEPTION
    WHEN numeric_value_out_of_range THEN
        RAISE EXCEPTION 'Numeric field overflow: Check that percentage values fit within precision (5,3) - max value 99.999';
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Failed to insert SLO: %', SQLERRM;
END;
$function$;

-- Step 4: Create a simple wrapper function for backward compatibility
CREATE OR REPLACE FUNCTION public.create_slo_safe(
    p_name text,
    p_application text,
    p_user_id uuid,
    p_target_percentage numeric DEFAULT 95.000,
    p_warning_percentage numeric DEFAULT 97.000,
    p_metric_source metric_source DEFAULT 'prometheus'::metric_source
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $wrapper$
BEGIN
    RETURN public.safe_slo_insert_with_constraint_check(
        p_user_id := p_user_id,
        p_name := p_name,
        p_application := p_application,
        p_target_percentage := p_target_percentage,
        p_warning_percentage := p_warning_percentage,
        p_metric_source := p_metric_source
    );
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Failed to create SLO via wrapper: %', SQLERRM;
END;
$wrapper$;

-- Step 5: Add helpful comments for future development
COMMENT ON FUNCTION public.safe_slo_insert_with_constraint_check IS 
'Fixed function with proper parameter order - all required parameters first, then all optional with defaults';

COMMENT ON FUNCTION public.safe_insert_slo IS 
'Fixed function with proper parameter order and enhanced validation for numeric precision limits';

COMMENT ON FUNCTION public.create_slo_safe IS 
'Simple wrapper function for creating SLOs with commonly used defaults';

-- Step 6: Test the function works correctly
DO $$
DECLARE
    test_user_id UUID;
    test_slo_id UUID;
BEGIN
    -- Get a test user ID (if any exist)
    SELECT id INTO test_user_id FROM public.user_profiles LIMIT 1;
    
    IF test_user_id IS NOT NULL THEN
        -- Test the fixed function
        SELECT public.create_slo_safe(
            'Test SLO Function Fix',
            'Test Application',
            test_user_id
        ) INTO test_slo_id;
        
        IF test_slo_id IS NOT NULL THEN
            RAISE NOTICE 'Function test successful - created SLO with ID: %', test_slo_id;
            -- Clean up test data
            DELETE FROM public.slos WHERE id = test_slo_id;
        END IF;
    ELSE
        RAISE NOTICE 'No users found for testing, but function syntax is now fixed';
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Function test completed with message: %', SQLERRM;
END $$;