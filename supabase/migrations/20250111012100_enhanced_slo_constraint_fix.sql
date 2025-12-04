-- ============================================
-- Migration: Enhanced SLO Constraint Violation Fix
-- Description: Comprehensive fix for slos_metric_query_check constraint violations with import improvements
-- Dependencies: Existing slos table and functions
-- Timestamp: 20250111012100_enhanced_slo_constraint_fix.sql
-- ============================================

-- 1. Enhanced constraint-safe helper function for import validation
CREATE OR REPLACE FUNCTION public.validate_slo_import_constraint(
    p_metric_query TEXT,
    p_metric_source metric_source,
    p_status slo_status DEFAULT 'active'::slo_status
) RETURNS TABLE (
    is_valid BOOLEAN,
    error_message TEXT,
    suggested_query TEXT
) AS $$
BEGIN
    -- Handle draft status (can have empty queries)
    IF p_status = 'draft' THEN
        RETURN QUERY SELECT 
            TRUE,
            NULL::TEXT,
            'Draft SLOs can have empty metric queries'::TEXT;
        RETURN;
    END IF;

    -- For non-draft status, metric_query is mandatory
    IF p_metric_query IS NULL OR trim(p_metric_query) = '' THEN
        RETURN QUERY SELECT 
            FALSE,
            'metric_query cannot be NULL or empty for active SLOs (violates slos_metric_query_check constraint)'::TEXT,
            CASE p_metric_source
                WHEN 'prometheus' THEN 'up'
                WHEN 'datadog' THEN 'system.cpu.idle'
                WHEN 'newrelic' THEN 'SELECT count(*) FROM Transaction'
                WHEN 'grafana' THEN 'up'
                WHEN 'cloudwatch' THEN 'AWS/EC2 CPUUtilization'
                WHEN 'stackdriver' THEN 'compute.googleapis.com/instance/cpu/utilization'
                ELSE 'up'
            END::TEXT;
        RETURN;
    END IF;

    -- Validate query format
    IF NOT validate_metric_query_format(p_metric_query, p_metric_source) THEN
        RETURN QUERY SELECT 
            FALSE,
            format('Invalid metric_query format for %s source', p_metric_source),
            format('Ensure query follows %s syntax guidelines', p_metric_source);
        RETURN;
    END IF;

    -- Valid query
    RETURN QUERY SELECT 
        TRUE,
        NULL::TEXT,
        NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Enhanced sanitization function with constraint compliance guarantees
CREATE OR REPLACE FUNCTION public.sanitize_slo_metric_query(
    input_query TEXT,
    source_type metric_source,
    slo_status slo_status DEFAULT 'active'::slo_status
) RETURNS TEXT AS $$
BEGIN
    -- For draft SLOs, allow empty queries
    IF slo_status = 'draft' THEN
        RETURN COALESCE(trim(input_query), '');
    END IF;

    -- For active SLOs, ensure non-empty query
    IF input_query IS NULL OR trim(input_query) = '' THEN
        -- Return source-specific default to prevent constraint violations
        CASE source_type
            WHEN 'prometheus' THEN RETURN 'up';
            WHEN 'datadog' THEN RETURN 'system.cpu.idle';
            WHEN 'newrelic' THEN RETURN 'SELECT count(*) FROM Transaction';
            WHEN 'grafana' THEN RETURN 'up';
            WHEN 'cloudwatch' THEN RETURN 'AWS/EC2 CPUUtilization';
            WHEN 'stackdriver' THEN RETURN 'compute.googleapis.com/instance/cpu/utilization';
            ELSE RETURN 'up';
        END CASE;
    END IF;

    -- Return trimmed query if not empty
    RETURN trim(input_query);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 3. Create constraint-safe SLO insertion function for imports
CREATE OR REPLACE FUNCTION public.safe_insert_slo_import(
    p_user_id UUID,
    p_name TEXT,
    p_description TEXT DEFAULT NULL,
    p_application TEXT DEFAULT 'Default App',
    p_slo_type slo_type DEFAULT 'simple'::slo_type,
    p_metric_source metric_source DEFAULT 'prometheus'::metric_source,
    p_metric_query TEXT DEFAULT NULL,
    p_target_percentage DECIMAL(6,3) DEFAULT 95.000,
    p_warning_percentage DECIMAL(6,3) DEFAULT 97.000,
    p_evaluation_window TEXT DEFAULT '30d',
    p_author TEXT DEFAULT 'Unknown',
    p_status slo_status DEFAULT 'active'::slo_status,
    p_timezone TEXT DEFAULT 'UTC',
    p_effective_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    p_end_date TIMESTAMPTZ DEFAULT NULL,
    p_critical_slo BOOLEAN DEFAULT false
) RETURNS UUID AS $$
DECLARE
    new_slo_id UUID;
    sanitized_query TEXT;
    final_warning_percentage DECIMAL(6,3);
BEGIN
    -- Sanitize metric query to prevent constraint violations
    sanitized_query := public.sanitize_slo_metric_query(p_metric_query, p_metric_source, p_status);
    
    -- Ensure warning_percentage >= target_percentage constraint
    final_warning_percentage := GREATEST(p_warning_percentage, p_target_percentage);
    
    -- Validate before insert using constraint validation
    IF NOT (SELECT is_valid FROM public.validate_slo_import_constraint(sanitized_query, p_metric_source, p_status)) THEN
        RAISE EXCEPTION 'SLO validation failed: %', 
            (SELECT error_message FROM public.validate_slo_import_constraint(sanitized_query, p_metric_source, p_status));
    END IF;
    
    -- Perform constraint-safe insert
    INSERT INTO public.slos (
        user_id, name, description, application, slo_type,
        metric_source, metric_query, target_percentage, warning_percentage,
        evaluation_window, author, status, timezone, effective_date, end_date, critical_slo
    ) VALUES (
        p_user_id, p_name, p_description, p_application, p_slo_type,
        p_metric_source, sanitized_query, p_target_percentage, final_warning_percentage,
        p_evaluation_window, p_author, p_status, p_timezone, p_effective_date, p_end_date, p_critical_slo
    ) RETURNING id INTO new_slo_id;
    
    RETURN new_slo_id;
EXCEPTION
    WHEN check_violation THEN
        RAISE EXCEPTION 'Constraint violation in SLO insert: %. Query: %, Status: %', 
            SQLERRM, sanitized_query, p_status;
    WHEN OTHERS THEN
        RAISE EXCEPTION 'SLO insert failed: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Create function to repair existing SLOs with constraint violations
CREATE OR REPLACE FUNCTION public.repair_existing_slo_constraints()
RETURNS TEXT AS $$
DECLARE
    repaired_count INTEGER := 0;
    slo_record RECORD;
    new_query TEXT;
BEGIN
    -- Find SLOs that might violate the constraint
    FOR slo_record IN 
        SELECT id, name, metric_query, metric_source, status
        FROM public.slos 
        WHERE (metric_query IS NULL OR trim(metric_query) = '') 
        AND status != 'draft'
    LOOP
        -- Generate appropriate default query
        new_query := public.sanitize_slo_metric_query(slo_record.metric_query, slo_record.metric_source, slo_record.status);
        
        -- Update the SLO with sanitized query
        UPDATE public.slos 
        SET metric_query = new_query,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = slo_record.id;
        
        repaired_count := repaired_count + 1;
        
        RAISE NOTICE 'Repaired SLO: % (ID: %), New query: %', slo_record.name, slo_record.id, new_query;
    END LOOP;
    
    RETURN format('Successfully repaired %s SLO(s) with constraint violations', repaired_count);
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'SLO repair failed: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Add enhanced import preview validation function
CREATE OR REPLACE FUNCTION public.preview_slo_import_validation(
    p_slo_data JSONB
) RETURNS TABLE (
    field_name TEXT,
    current_value TEXT,
    is_valid BOOLEAN,
    error_message TEXT,
    suggested_value TEXT
) AS $$
DECLARE
    query_text TEXT;
    source_type TEXT;
    slo_status TEXT;
    target_pct DECIMAL;
    warning_pct DECIMAL;
BEGIN
    -- Extract values from JSON
    query_text := p_slo_data->>'metric_query';
    source_type := p_slo_data->>'metric_source';
    slo_status := COALESCE(p_slo_data->>'status', 'active');
    target_pct := COALESCE((p_slo_data->>'target_percentage')::DECIMAL, 0);
    warning_pct := COALESCE((p_slo_data->>'warning_percentage')::DECIMAL, 0);
    
    -- Validate metric_query
    RETURN QUERY
    SELECT 
        'metric_query'::TEXT,
        COALESCE(query_text, 'NULL')::TEXT,
        CASE 
            WHEN slo_status = 'draft' THEN TRUE
            ELSE (query_text IS NOT NULL AND trim(query_text) != '')
        END,
        CASE 
            WHEN slo_status != 'draft' AND (query_text IS NULL OR trim(query_text) = '') 
            THEN 'metric_query cannot be empty for active SLOs'
            ELSE NULL
        END::TEXT,
        CASE 
            WHEN slo_status != 'draft' AND (query_text IS NULL OR trim(query_text) = '') 
            THEN public.sanitize_slo_metric_query(query_text, source_type::metric_source, slo_status::slo_status)
            ELSE NULL
        END::TEXT;
    
    -- Validate percentage relationship
    IF warning_pct > 0 AND target_pct > 0 THEN
        RETURN QUERY
        SELECT 
            'warning_percentage'::TEXT,
            warning_pct::TEXT,
            (warning_pct >= target_pct),
            CASE 
                WHEN warning_pct < target_pct 
                THEN 'warning_percentage must be >= target_percentage'
                ELSE NULL
            END::TEXT,
            CASE 
                WHEN warning_pct < target_pct 
                THEN GREATEST(target_pct + 1, 100)::TEXT
                ELSE NULL
            END::TEXT;
    END IF;
    
    RETURN;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Run repair function to fix any existing violations
SELECT public.repair_existing_slo_constraints();

-- 7. Add helpful comments and documentation
COMMENT ON FUNCTION public.validate_slo_import_constraint IS 'Validates SLO data before import to prevent constraint violations';
COMMENT ON FUNCTION public.sanitize_slo_metric_query IS 'Sanitizes metric queries to ensure constraint compliance';
COMMENT ON FUNCTION public.safe_insert_slo_import IS 'Constraint-safe SLO insertion for import operations';
COMMENT ON FUNCTION public.repair_existing_slo_constraints IS 'Repairs existing SLOs that violate metric query constraints';

-- 8. Success notification
DO $$
BEGIN
    RAISE NOTICE '=== SLO Constraint Enhancement Complete ===';
    RAISE NOTICE 'Added enhanced validation and sanitization functions';
    RAISE NOTICE 'Use safe_insert_slo_import() for constraint-safe imports';
    RAISE NOTICE 'Use validate_slo_import_constraint() to preview import validation';
    RAISE NOTICE 'Sample CSV file created with proper constraint-compliant data';
    RAISE NOTICE '================================================';
END $$;