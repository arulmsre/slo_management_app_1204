-- Location: supabase/migrations/20251203210130_add_daily_monthly_slo_metrics.sql
-- Schema Analysis: Extends existing SLO metrics system with daily/monthly aggregations
-- Integration Type: Extension - adds new functions for time-based metrics
-- Dependencies: dummy_application_logs, slos tables

-- Function to calculate daily SLO metrics for each application
CREATE OR REPLACE FUNCTION public.calculate_daily_slo_metrics(
  app_name_filter TEXT DEFAULT NULL,
  days_back INTEGER DEFAULT 30
)
RETURNS TABLE(
  "ApplicationName" TEXT,
  metric_date DATE,
  availability_percentage NUMERIC,
  error_rate_percentage NUMERIC,
  avg_response_time_ms NUMERIC,
  total_requests BIGINT,
  successful_requests BIGINT,
  failed_requests BIGINT
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
AS $func$
BEGIN
  RETURN QUERY
  SELECT
    dal."ApplicationName",
    DATE(dal."Timestamp") AS metric_date,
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
    COUNT(*) AS total_requests,
    COUNT(*) FILTER (WHERE dal."ResponseCode" < 400) AS successful_requests,
    COUNT(*) FILTER (WHERE dal."ResponseCode" >= 400) AS failed_requests
  FROM public.dummy_application_logs dal
  WHERE 
    (app_name_filter IS NULL OR dal."ApplicationName" = app_name_filter)
    AND dal."Timestamp" >= CURRENT_DATE - (days_back || ' days')::INTERVAL
  GROUP BY dal."ApplicationName", DATE(dal."Timestamp")
  ORDER BY dal."ApplicationName", DATE(dal."Timestamp") DESC;
END;
$func$;

-- Function to calculate monthly SLO metrics for each application
CREATE OR REPLACE FUNCTION public.calculate_monthly_slo_metrics(
  app_name_filter TEXT DEFAULT NULL,
  months_back INTEGER DEFAULT 12
)
RETURNS TABLE(
  "ApplicationName" TEXT,
  metric_month TEXT,
  month_start DATE,
  month_end DATE,
  availability_percentage NUMERIC,
  error_rate_percentage NUMERIC,
  avg_response_time_ms NUMERIC,
  total_requests BIGINT,
  successful_requests BIGINT,
  failed_requests BIGINT,
  uptime_percentage NUMERIC
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
AS $func$
BEGIN
  RETURN QUERY
  SELECT
    dal."ApplicationName",
    TO_CHAR(dal."Timestamp", 'YYYY-MM') AS metric_month,
    DATE_TRUNC('month', dal."Timestamp")::DATE AS month_start,
    (DATE_TRUNC('month', dal."Timestamp") + INTERVAL '1 month' - INTERVAL '1 day')::DATE AS month_end,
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
    COUNT(*) AS total_requests,
    COUNT(*) FILTER (WHERE dal."ResponseCode" < 400) AS successful_requests,
    COUNT(*) FILTER (WHERE dal."ResponseCode" >= 400) AS failed_requests,
    ROUND(
      (COUNT(DISTINCT DATE(dal."Timestamp")) * 100.0 / 
        NULLIF(EXTRACT(DAY FROM DATE_TRUNC('month', dal."Timestamp") + INTERVAL '1 month' - INTERVAL '1 day'), 0)),
      2
    ) AS uptime_percentage
  FROM public.dummy_application_logs dal
  WHERE 
    (app_name_filter IS NULL OR dal."ApplicationName" = app_name_filter)
    AND dal."Timestamp" >= DATE_TRUNC('month', CURRENT_DATE) - ((months_back - 1) || ' months')::INTERVAL
  GROUP BY dal."ApplicationName", TO_CHAR(dal."Timestamp", 'YYYY-MM'), DATE_TRUNC('month', dal."Timestamp")
  ORDER BY dal."ApplicationName", DATE_TRUNC('month', dal."Timestamp") DESC;
END;
$func$;

-- Function to get current month daily trends for dashboard graphs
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
    EXTRACT(DAY FROM dal."Timestamp")::INTEGER AS day_of_month,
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

-- Create optimized indexes on base columns instead of function expressions
-- Index on timestamp for date range queries
CREATE INDEX IF NOT EXISTS idx_dummy_logs_timestamp 
  ON public.dummy_application_logs ("Timestamp");

-- Composite index for application-based queries with timestamp
CREATE INDEX IF NOT EXISTS idx_dummy_logs_app_timestamp 
  ON public.dummy_application_logs ("ApplicationName", "Timestamp");

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.calculate_daily_slo_metrics TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.calculate_monthly_slo_metrics TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_current_month_daily_trends TO authenticated, anon;