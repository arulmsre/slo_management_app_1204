-- Fix PostgreSQL ROUND function compatibility issues
-- The ROUND function requires numeric type for precision parameter

-- Drop existing functions that have ROUND issues
DROP FUNCTION IF EXISTS public.calculate_dummy_logs_success_rate(text, text, integer);
DROP FUNCTION IF EXISTS public.calculate_dummy_logs_error_rate(text, text, integer);
DROP FUNCTION IF EXISTS public.calculate_dummy_logs_avg_response_time(text, text, integer);
DROP FUNCTION IF EXISTS public.calculate_dummy_logs_metrics(text, text);

-- Function to calculate success rate from dummy_application_logs by service/application name
-- Fixed: Cast to numeric before using ROUND with precision
CREATE OR REPLACE FUNCTION public.calculate_dummy_logs_success_rate(
  service_name_filter text DEFAULT NULL,
  application_name_filter text DEFAULT NULL,
  time_window_minutes integer DEFAULT 60
)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN 100.0
    ELSE ROUND(
      ((COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) * 100.0) / COUNT(*))::numeric,
      2
    )
  END
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
$$;

-- Function to calculate error rate from dummy_application_logs
-- Fixed: Cast to numeric before using ROUND with precision
CREATE OR REPLACE FUNCTION public.calculate_dummy_logs_error_rate(
  service_name_filter text DEFAULT NULL,
  application_name_filter text DEFAULT NULL,
  time_window_minutes integer DEFAULT 60
)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN 0.0
    ELSE ROUND(
      ((COUNT(*) FILTER (WHERE "ResponseCode" >= 500) * 100.0) / COUNT(*))::numeric,
      2
    )
  END
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
$$;

-- Function to calculate average response time from dummy_application_logs
-- Fixed: Cast to numeric before using ROUND with precision
CREATE OR REPLACE FUNCTION public.calculate_dummy_logs_avg_response_time(
  service_name_filter text DEFAULT NULL,
  application_name_filter text DEFAULT NULL,
  time_window_minutes integer DEFAULT 60
)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
SELECT COALESCE(ROUND(AVG("DurationMs")::numeric, 2), 0)
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
  AND "DurationMs" IS NOT NULL
$$;

-- Function to get comprehensive metrics from dummy_application_logs
-- Fixed: Cast all calculations to numeric before using ROUND with precision
CREATE OR REPLACE FUNCTION public.calculate_dummy_logs_metrics(
  service_name_filter text DEFAULT NULL,
  application_name_filter text DEFAULT NULL
)
RETURNS TABLE(
  total_requests bigint,
  success_rate numeric,
  error_rate numeric,
  avg_response_time numeric,
  p95_response_time numeric,
  p99_response_time numeric,
  unique_services bigint,
  unique_applications bigint
)
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
SELECT 
  COUNT(*) as total_requests,
  CASE 
    WHEN COUNT(*) = 0 THEN 100.0
    ELSE ROUND(((COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) * 100.0) / COUNT(*))::numeric, 2)
  END as success_rate,
  CASE 
    WHEN COUNT(*) = 0 THEN 0.0
    ELSE ROUND(((COUNT(*) FILTER (WHERE "ResponseCode" >= 500) * 100.0) / COUNT(*))::numeric, 2)
  END as error_rate,
  COALESCE(ROUND(AVG("DurationMs")::numeric, 2), 0) as avg_response_time,
  COALESCE(ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "DurationMs")::numeric, 2), 0) as p95_response_time,
  COALESCE(ROUND(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY "DurationMs")::numeric, 2), 0) as p99_response_time,
  COUNT(DISTINCT "ServiceName") as unique_services,
  COUNT(DISTINCT "ApplicationName") as unique_applications
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
$$;

-- Keep existing safe wrapper functions (they don't have ROUND issues)
-- These functions are already properly implemented and handle UUID validation

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_success_rate(text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_error_rate(text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_avg_response_time(text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_metrics(text, text) TO authenticated;