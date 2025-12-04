-- Migration: Add time range support for metrics calculation
-- Purpose: Enable metrics calculation for custom time ranges (30, 60, 90, 120, 150, 180 days)

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS public.calculate_dummy_logs_metrics_with_time_range(text, integer);

-- Create enhanced function with time range support
CREATE OR REPLACE FUNCTION public.calculate_dummy_logs_metrics_with_time_range(
  app_name_filter text DEFAULT NULL,
  days_back integer DEFAULT 30
)
RETURNS TABLE(
  "ApplicationName" text,
  total_requests bigint,
  success_count bigint,
  error_count bigint,
  success_rate numeric,
  error_rate numeric,
  avg_response_time_ms numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  start_timestamp timestamptz;
BEGIN
  -- Calculate start timestamp based on days_back
  start_timestamp := NOW() - (days_back || ' days')::INTERVAL;
  
  RETURN QUERY
  SELECT
    dal."ApplicationName",
    COUNT(*) AS total_requests,
    COUNT(*) FILTER (WHERE dal."ResponseCode" BETWEEN 200 AND 299) AS success_count,
    COUNT(*) FILTER (WHERE dal."ResponseCode" >= 500) AS error_count,
    ROUND(
      COUNT(*) FILTER (WHERE dal."ResponseCode" BETWEEN 200 AND 299) * 100.0 / NULLIF(COUNT(*), 0),
      2
    ) AS success_rate,
    ROUND(
      COUNT(*) FILTER (WHERE dal."ResponseCode" >= 500) * 100.0 / NULLIF(COUNT(*), 0),
      2
    ) AS error_rate,
    ROUND(
      SUM(dal."DurationMs") * 1.0 / NULLIF(COUNT(*), 0),
      2
    ) AS avg_response_time_ms
  FROM dummy_application_logs dal
  WHERE 
    dal."Timestamp" >= start_timestamp
    AND (app_name_filter IS NULL OR dal."ApplicationName" = app_name_filter)
  GROUP BY dal."ApplicationName"
  ORDER BY dal."ApplicationName";
END;
$$;

-- Grant execute permission to authenticated and anon roles
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_metrics_with_time_range(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_metrics_with_time_range(text, integer) TO anon;

-- Add comment for documentation
COMMENT ON FUNCTION public.calculate_dummy_logs_metrics_with_time_range(text, integer) IS 
'Calculates application metrics (total requests, success rate, error rate, avg response time) for a specified time range.
Parameters:
- app_name_filter: Optional application name filter (NULL returns all applications)
- days_back: Number of days to look back (default 30, supports 30/60/90/120/150/180)';