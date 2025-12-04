-- Migration: Populate Historical Daily SLO Metrics
-- Purpose: Create daily records in slo_calculated_metrics for the past 90 days
-- This enables the daily performance trend chart to display multiple days of data

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS public.populate_historical_daily_slo_metrics(uuid, integer);

-- Create function to populate historical daily metrics for a specific SLO
CREATE OR REPLACE FUNCTION public.populate_historical_daily_slo_metrics(
  p_slo_id uuid,
  p_days_back integer DEFAULT 90
)
RETURNS TABLE(
  date_populated date,
  records_created integer,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_slo_record RECORD;
  v_date_iterator date;
  v_end_date date;
  v_start_date date;
  v_records_inserted integer := 0;
  v_daily_logs RECORD;
  v_actual_percentage numeric;
  v_error_budget_allowed numeric;
  v_error_budget_utilized numeric;
  v_error_budget_remaining numeric;
  v_health_status text;
BEGIN
  -- Get SLO details
  SELECT 
    s.id, s.name, s.application, s.slo_category,
    s.target_percentage, s.warning_percentage
  INTO v_slo_record
  FROM public.slos s
  WHERE s.id = p_slo_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SLO with ID % not found', p_slo_id;
  END IF;
  
  -- Calculate date range (exclude today, go back from yesterday)
  v_end_date := CURRENT_DATE - INTERVAL '1 day';
  v_start_date := v_end_date - (p_days_back || ' days')::INTERVAL;
  
  -- Iterate through each day
  v_date_iterator := v_start_date;
  
  WHILE v_date_iterator <= v_end_date LOOP
    -- Get daily metrics from dummy_application_logs for this date
    SELECT 
      COUNT(*) AS total_requests,
      COUNT(*) FILTER (WHERE dal."ResponseCode" BETWEEN 200 AND 299) AS success_count,
      COUNT(*) FILTER (WHERE dal."ResponseCode" >= 500) AS error_count
    INTO v_daily_logs
    FROM dummy_application_logs dal
    WHERE 
      dal."ApplicationName" = v_slo_record.application
      AND DATE(dal."Timestamp") = v_date_iterator;
    
    -- Calculate metrics only if there are requests for this day
    IF v_daily_logs.total_requests > 0 THEN
      -- Calculate actual percentage (success rate)
      v_actual_percentage := ROUND(
        (v_daily_logs.success_count::numeric / v_daily_logs.total_requests) * 100, 
        2
      );
      
      -- Calculate error budget metrics
      v_error_budget_allowed := 100 - v_slo_record.target_percentage;
      v_error_budget_utilized := GREATEST(0, v_slo_record.target_percentage - v_actual_percentage);
      v_error_budget_remaining := v_error_budget_allowed - v_error_budget_utilized;
      
      -- Determine health status
      IF v_actual_percentage >= v_slo_record.target_percentage AND 
         v_actual_percentage >= v_slo_record.warning_percentage THEN
        v_health_status := 'healthy';
      ELSIF v_actual_percentage < v_slo_record.target_percentage THEN
        v_health_status := 'critical';
      ELSIF v_actual_percentage >= v_slo_record.target_percentage AND 
            v_actual_percentage < v_slo_record.warning_percentage THEN
        v_health_status := 'warning';
      ELSE
        v_health_status := 'unknown';
      END IF;
      
      -- Insert or update daily record
      INSERT INTO public.slo_calculated_metrics (
        slo_id, 
        application_name, 
        slo_name, 
        category,
        target_percentage, 
        warning_percentage, 
        actual_percentage,
        slo_health_status, 
        error_budget_allowed, 
        error_budget_utilized,
        error_budget_remaining, 
        calculated_at, 
        calculated_date,
        created_at,
        updated_at
      )
      VALUES (
        v_slo_record.id,
        v_slo_record.application,
        v_slo_record.name,
        v_slo_record.slo_category,
        v_slo_record.target_percentage,
        v_slo_record.warning_percentage,
        v_actual_percentage,
        v_health_status,
        v_error_budget_allowed,
        v_error_budget_utilized,
        v_error_budget_remaining,
        v_date_iterator::timestamp + TIME '23:59:59',  -- Set to end of day
        v_date_iterator,
        v_date_iterator::timestamp + TIME '23:59:59',
        CURRENT_TIMESTAMP
      )
      ON CONFLICT (slo_id, calculated_date)
      DO UPDATE SET
        actual_percentage = EXCLUDED.actual_percentage,
        slo_health_status = EXCLUDED.slo_health_status,
        error_budget_allowed = EXCLUDED.error_budget_allowed,
        error_budget_utilized = EXCLUDED.error_budget_utilized,
        error_budget_remaining = EXCLUDED.error_budget_remaining,
        updated_at = CURRENT_TIMESTAMP;
      
      v_records_inserted := v_records_inserted + 1;
    END IF;
    
    -- Move to next day
    v_date_iterator := v_date_iterator + INTERVAL '1 day';
  END LOOP;
  
  -- Return summary
  RETURN QUERY
  SELECT 
    v_start_date::date AS date_populated,
    v_records_inserted AS records_created,
    'SUCCESS'::text AS status;
END;
$$;

-- Create function to populate historical metrics for ALL SLOs
CREATE OR REPLACE FUNCTION public.populate_all_slos_historical_metrics(
  p_days_back integer DEFAULT 90
)
RETURNS TABLE(
  slo_id uuid,
  slo_name text,
  records_created integer,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_slo_record RECORD;
  v_total_records integer;
BEGIN
  -- Iterate through all active SLOs
  FOR v_slo_record IN 
    SELECT id, name
    FROM public.slos
    WHERE status = 'active'
  LOOP
    -- Populate historical metrics for each SLO
    SELECT SUM(pc.records_created)
    INTO v_total_records
    FROM populate_historical_daily_slo_metrics(v_slo_record.id, p_days_back) pc;
    
    RETURN QUERY
    SELECT 
      v_slo_record.id,
      v_slo_record.name,
      COALESCE(v_total_records, 0),
      'SUCCESS'::text;
  END LOOP;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.populate_historical_daily_slo_metrics(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.populate_all_slos_historical_metrics(integer) TO authenticated;

-- Add comments for documentation
COMMENT ON FUNCTION public.populate_historical_daily_slo_metrics(uuid, integer) IS 
'Populates historical daily metrics for a specific SLO by calculating daily aggregates from dummy_application_logs.
Parameters:
- p_slo_id: UUID of the SLO to populate metrics for
- p_days_back: Number of days to backfill (default 90, excludes today)
Returns a summary of dates populated and records created.';

COMMENT ON FUNCTION public.populate_all_slos_historical_metrics(integer) IS 
'Populates historical daily metrics for ALL active SLOs.
Parameters:
- p_days_back: Number of days to backfill (default 90)
Returns a summary for each SLO with records created.';

-- Example usage (commented out - uncomment to run manually):
-- To populate for a specific SLO:
-- SELECT * FROM populate_historical_daily_slo_metrics('your-slo-uuid-here', 30);

-- To populate for ALL SLOs:
-- SELECT * FROM populate_all_slos_historical_metrics(30);