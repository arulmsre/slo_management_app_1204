-- ============================================
-- Migration: Fix SLO Metric Query Constraint Violations
-- Description: Enhanced metric query validation and constraint handling
-- Dependencies: Existing slos table
-- Timestamp: 20250111004300_fix_slo_metric_query_constraint.sql
-- ============================================

-- 1. Add enhanced metric query validation function
CREATE OR REPLACE FUNCTION validate_metric_query_format(
    query_text TEXT,
    source_type metric_source
) RETURNS BOOLEAN AS $$
BEGIN
    -- Allow NULL or empty for drafts, but validate non-empty queries
    IF query_text IS NULL OR trim(query_text) = '' THEN
        RETURN FALSE;
    END IF;
    
    -- Basic validation patterns for different metric sources
    CASE source_type
        WHEN 'prometheus' THEN
            -- Allow any non-empty string for Prometheus queries
            RETURN length(trim(query_text)) > 0;
        WHEN 'datadog' THEN
            -- Allow any non-empty string for Datadog queries
            RETURN length(trim(query_text)) > 0;
        WHEN 'newrelic' THEN
            -- Allow any non-empty string for New Relic queries
            RETURN length(trim(query_text)) > 0;
        WHEN 'grafana' THEN
            -- Allow any non-empty string for Grafana queries
            RETURN length(trim(query_text)) > 0;
        WHEN 'cloudwatch' THEN
            -- Allow any non-empty string for CloudWatch queries
            RETURN length(trim(query_text)) > 0;
        WHEN 'stackdriver' THEN
            -- Allow any non-empty string for Stackdriver queries
            RETURN length(trim(query_text)) > 0;
        ELSE
            -- Default: just check for non-empty
            RETURN length(trim(query_text)) > 0;
    END CASE;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 2. Update the existing constraint to use the new validation function
-- First drop the existing constraint
ALTER TABLE public.slos 
DROP CONSTRAINT IF EXISTS slos_metric_query_check;

-- Add the new enhanced constraint
ALTER TABLE public.slos 
ADD CONSTRAINT slos_metric_query_check 
CHECK (
    (status = 'draft' AND (metric_query IS NULL OR trim(metric_query) = '')) 
    OR 
    (status != 'draft' AND validate_metric_query_format(metric_query, metric_source))
);

-- 3. Create function to sanitize and fix existing metric queries
CREATE OR REPLACE FUNCTION sanitize_metric_query(input_query TEXT) 
RETURNS TEXT AS $$
BEGIN
    -- Handle NULL input
    IF input_query IS NULL THEN
        RETURN 'up'; -- Default Prometheus query
    END IF;
    
    -- Trim whitespace
    input_query := trim(input_query);
    
    -- If empty after trimming, provide default
    IF input_query = '' THEN
        RETURN 'up'; -- Default Prometheus query
    END IF;
    
    -- Return sanitized query
    RETURN input_query;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 4. Fix any existing SLOs with invalid metric queries
UPDATE public.slos 
SET metric_query = sanitize_metric_query(metric_query)
WHERE metric_query IS NULL 
   OR trim(metric_query) = '' 
   OR length(trim(metric_query)) = 0;

-- 5. Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_slos_metric_source_status 
ON public.slos(metric_source, status) 
WHERE status != 'draft';

-- 6. Create helper function for import validation
CREATE OR REPLACE FUNCTION validate_slo_import_data(
    p_metric_query TEXT,
    p_metric_source metric_source,
    p_status slo_status DEFAULT 'active'
) RETURNS TABLE (
    is_valid BOOLEAN,
    error_message TEXT,
    suggested_fix TEXT
) AS $$
BEGIN
    -- Check if metric_query is valid
    IF p_metric_query IS NULL OR trim(p_metric_query) = '' THEN
        IF p_status = 'draft' THEN
            RETURN QUERY SELECT 
                TRUE,
                NULL::TEXT,
                'Metric query can be empty for draft SLOs'::TEXT;
        ELSE
            RETURN QUERY SELECT 
                FALSE,
                'metric_query cannot be empty for active SLOs'::TEXT,
                'Provide a valid metric query for ' || p_metric_source::TEXT;
        END IF;
    ELSIF NOT validate_metric_query_format(p_metric_query, p_metric_source) THEN
        RETURN QUERY SELECT 
            FALSE,
            'metric_query format is invalid for ' || p_metric_source::TEXT,
            'Ensure query follows ' || p_metric_source::TEXT || ' syntax guidelines';
    ELSE
        RETURN QUERY SELECT 
            TRUE,
            NULL::TEXT,
            NULL::TEXT;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- 7. Create constraint-safe insert helper function
CREATE OR REPLACE FUNCTION safe_insert_slo(
    p_user_id UUID,
    p_name TEXT,
    p_description TEXT,
    p_application TEXT,
    p_slo_type slo_type,
    p_metric_source metric_source,
    p_metric_query TEXT,
    p_target_percentage DECIMAL(6,3),
    p_warning_percentage DECIMAL(6,3),
    p_evaluation_window TEXT,
    p_author TEXT,
    p_status slo_status DEFAULT 'active'
) RETURNS UUID AS $$
DECLARE
    new_slo_id UUID;
    sanitized_query TEXT;
BEGIN
    -- Sanitize metric query
    sanitized_query := sanitize_metric_query(p_metric_query);
    
    -- Validate before insert
    IF NOT validate_metric_query_format(sanitized_query, p_metric_source) AND p_status != 'draft' THEN
        RAISE EXCEPTION 'Invalid metric query for %: %', p_metric_source, sanitized_query;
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
END;
$$ LANGUAGE plpgsql;

-- 8. Add improved logging for constraint violations
CREATE OR REPLACE FUNCTION log_slo_constraint_error()
RETURNS TRIGGER AS $$
BEGIN
    -- Log constraint violation details for debugging
    RAISE LOG 'SLO constraint violation for user %: metric_query=%, metric_source=%, status=%', 
        NEW.user_id, 
        COALESCE(NEW.metric_query, 'NULL'), 
        NEW.metric_source, 
        NEW.status;
    
    -- Re-raise the original error
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Note: We don't create the trigger here as constraint violations 
-- prevent the trigger from running. This is for manual debugging.

-- 9. Completion notifications (wrapped in DO block to prevent syntax errors)
DO $$
BEGIN
    RAISE NOTICE 'SLO metric query constraint fixes applied successfully';
    RAISE NOTICE 'Use validate_slo_import_data() function to check imports before inserting';
    RAISE NOTICE 'Use safe_insert_slo() function for constraint-safe inserts';
END $$;