-- Location: supabase/migrations/20251203212030_fix_group_by_timestamp_error.sql
-- Purpose: Fix PostgreSQL GROUP BY error in get_current_month_daily_trends function
-- Issue: EXTRACT(DAY FROM dal."Timestamp") uses raw Timestamp column which isn't in GROUP BY
-- Solution: Use EXTRACT from the already-grouped DATE(dal."Timestamp") instead

-- Drop and recreate the function with corrected GROUP BY logic
CREATE OR REPLACE FUNCTION public.get_current_month_daily_trends(
  app_name_filter TEXT DEFAULT NULL
)
RETURNS TABLE(
  "ApplicationName" TEXT,
  metric_date DATE,
  day_of_month INTEGER,
  availability_percentage NUMERIC,
  error_rate_percentage NUMERIC,
  avg_response_time_ms NUMERIC,
  total_requests BIGINT
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
AS $func$
BEGIN
  RETURN QUERY
  SELECT
    dal."ApplicationName",
    DATE(dal."Timestamp") AS metric_date,
    EXTRACT(DAY FROM DATE(dal."Timestamp"))::INTEGER AS day_of_month,
    ROUND(
      COUNT(*) FILTER (WHERE dal."ResponseCode" < 400) * 100.0 / NULLIF(COUNT(*), 0),
      2
    ) AS availability_percentage,
    ROUND(
      COUNT(*) FILTER (WHERE dal."ResponseCode" >= 400) * 100.0 / NULLIF(COUNT(*), 0),
      2
    ) AS error_rate_percentage,
    ROUND(
      AVG(dal."DurationMs"),
      2
    ) AS avg_response_time_ms,
    COUNT(*) AS total_requests
  FROM public.dummy_application_logs dal
  WHERE 
    (app_name_filter IS NULL OR dal."ApplicationName" = app_name_filter)
    AND DATE_TRUNC('month', dal."Timestamp") = DATE_TRUNC('month', CURRENT_DATE)
  GROUP BY dal."ApplicationName", DATE(dal."Timestamp")
  ORDER BY dal."ApplicationName", DATE(dal."Timestamp");
END;
$func$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_current_month_daily_trends TO authenticated, anon;