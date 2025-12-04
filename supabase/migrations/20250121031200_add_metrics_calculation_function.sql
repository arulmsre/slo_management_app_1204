-- Migration: Add metrics calculation function for dashboard
-- Created: 2025-01-21 03:12:00
-- Description: Creates a PostgreSQL function to calculate success rate, error rate, and avg response time from dummy_application_logs

-- Drop existing function with old signature to avoid conflict
DROP FUNCTION IF EXISTS calculate_dummy_logs_metrics(text, text);

-- Function to calculate metrics grouped by ApplicationName
CREATE OR REPLACE FUNCTION calculate_dummy_logs_metrics(
  app_name_filter TEXT DEFAULT NULL
)
RETURNS TABLE (
  "ApplicationName" TEXT,
  total_requests BIGINT,
  success_count BIGINT,
  error_count BIGINT,
  success_rate NUMERIC,
  error_rate NUMERIC,
  avg_response_time_ms NUMERIC
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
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
    app_name_filter IS NULL OR dal."ApplicationName" = app_name_filter
  GROUP BY dal."ApplicationName"
  ORDER BY dal."ApplicationName";
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION calculate_dummy_logs_metrics(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_dummy_logs_metrics(TEXT) TO service_role;

-- Add comment for documentation
COMMENT ON FUNCTION calculate_dummy_logs_metrics IS 'Calculates success rate, error rate, and average response time metrics from dummy_application_logs table grouped by ApplicationName';