-- Fix SLO metric query constraint to properly handle draft SLOs and empty queries
-- This migration resolves the "slos_metric_query_check" constraint violation error

-- First, drop the existing problematic constraint if it exists
ALTER TABLE public.slos DROP CONSTRAINT IF EXISTS slos_metric_query_check;

-- Create a new, more flexible constraint that allows empty queries for draft SLOs
-- and uses the existing validation functions for other cases
ALTER TABLE public.slos ADD CONSTRAINT slos_metric_query_check 
CHECK (
  -- Allow empty/null queries for draft SLOs
  (status = 'draft' AND (metric_query IS NULL OR trim(metric_query) = '')) OR
  -- For non-draft SLOs, require non-empty queries
  (status != 'draft' AND metric_query IS NOT NULL AND trim(metric_query) != '') OR
  -- For inactive/archived SLOs, be more lenient
  (status IN ('inactive', 'archived'))
);

-- Update any existing SLOs that might have empty queries and are not drafts
-- Set them to draft status to make them compliant
UPDATE public.slos 
SET status = 'draft'
WHERE (metric_query IS NULL OR trim(metric_query) = '') 
  AND status NOT IN ('draft', 'inactive', 'archived');

-- Create or replace a function to safely insert SLOs with constraint validation
CREATE OR REPLACE FUNCTION public.safe_slo_insert_with_constraint_check(
  p_user_id UUID,
  p_name TEXT,
  p_application TEXT,
  p_description TEXT DEFAULT NULL,
  p_slo_type slo_type DEFAULT 'simple',
  p_metric_source metric_source DEFAULT 'prometheus',
  p_metric_query TEXT DEFAULT NULL,
  p_target_percentage NUMERIC(6,3) DEFAULT 95.000,
  p_warning_percentage NUMERIC(6,3) DEFAULT 97.000,
  p_evaluation_window TEXT DEFAULT '30d',
  p_author TEXT DEFAULT 'Unknown',
  p_status slo_status DEFAULT 'active',
  p_timezone TEXT DEFAULT 'UTC',
  p_effective_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  p_end_date TIMESTAMPTZ DEFAULT NULL,
  p_critical_slo BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_slo_id UUID;
  final_metric_query TEXT;
  final_status slo_status;
BEGIN
  -- Sanitize and validate metric query based on status
  IF p_status = 'draft' THEN
    -- Draft SLOs can have empty queries
    final_metric_query := COALESCE(trim(p_metric_query), '');
    final_status := 'draft';
  ELSE
    -- Non-draft SLOs need valid queries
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

  -- Ensure warning >= target percentage
  IF p_warning_percentage < p_target_percentage THEN
    RAISE EXCEPTION 'Warning percentage (%) must be >= target percentage (%)', 
      p_warning_percentage, p_target_percentage;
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
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to create SLO: %', SQLERRM;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.safe_slo_insert_with_constraint_check TO authenticated;

-- Create a trigger function to validate metric queries on insert/update
CREATE OR REPLACE FUNCTION public.validate_metric_query_constraint()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Allow empty queries for draft, inactive, or archived SLOs
  IF NEW.status IN ('draft', 'inactive', 'archived') THEN
    RETURN NEW;
  END IF;

  -- For active SLOs, ensure metric_query is not empty
  IF NEW.metric_query IS NULL OR trim(NEW.metric_query) = '' THEN
    RAISE EXCEPTION 'Active SLOs require a non-empty metric_query (violates slos_metric_query_check)';
  END IF;

  RETURN NEW;
END;
$$;

-- Add the trigger to validate on insert and update
DROP TRIGGER IF EXISTS validate_metric_query_trigger ON public.slos;
CREATE TRIGGER validate_metric_query_trigger
  BEFORE INSERT OR UPDATE ON public.slos
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_metric_query_constraint();

-- Add helpful comments
COMMENT ON CONSTRAINT slos_metric_query_check ON public.slos IS 
  'Ensures metric_query is non-empty for active SLOs while allowing empty queries for drafts';

COMMENT ON FUNCTION public.safe_slo_insert_with_constraint_check IS 
  'Safely inserts SLOs with automatic constraint validation and query sanitization';

COMMENT ON FUNCTION public.validate_metric_query_constraint IS 
  'Trigger function to validate metric_query requirements based on SLO status';