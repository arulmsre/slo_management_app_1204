-- Migration: Add application health distribution calculation function
-- Purpose: Calculate application health based on ApplicationName instead of ServiceName
-- Author: System
-- Date: 2025-01-21

-- Drop function if exists to ensure clean recreation
DROP FUNCTION IF EXISTS public.calculate_application_health_distribution(TEXT);

-- Function to calculate application health distribution
CREATE OR REPLACE FUNCTION public.calculate_application_health_distribution(
  app_name_filter TEXT DEFAULT NULL
)
RETURNS TABLE (
  "ApplicationName" TEXT,
  total_requests BIGINT,
  success_count BIGINT,
  error_count BIGINT,
  success_rate NUMERIC,
  error_rate NUMERIC,
  avg_response_time_ms NUMERIC,
  health_status TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  RETURN QUERY
  WITH application_metrics AS (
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
    FROM public.dummy_application_logs dal
    WHERE 
      -- Apply application filter if provided
      (app_name_filter IS NULL OR dal."ApplicationName" = app_name_filter)
    GROUP BY dal."ApplicationName"
  )
  SELECT
    am."ApplicationName",
    am.total_requests,
    am.success_count,
    am.error_count,
    am.success_rate,
    am.error_rate,
    am.avg_response_time_ms,
    -- Determine health status based on success rate
    CASE
      WHEN am.success_rate >= 99 THEN 'healthy'
      WHEN am.success_rate >= 95 THEN 'warning'
      ELSE 'critical'
    END AS health_status
  FROM application_metrics am
  ORDER BY am."ApplicationName";
END;
$$;

-- Add comment to function
COMMENT ON FUNCTION public.calculate_application_health_distribution IS 
'Calculates health distribution metrics grouped by ApplicationName instead of ServiceName. 
Returns application-level health status (healthy/warning/critical) based on success rate thresholds.
Parameters:
  - app_name_filter: Optional filter to calculate metrics for specific application only';

-- Grant execute permission to authenticated users and anon (for RPC calls)
GRANT EXECUTE ON FUNCTION public.calculate_application_health_distribution(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_application_health_distribution(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.calculate_application_health_distribution(TEXT) TO service_role;

-- Force PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';