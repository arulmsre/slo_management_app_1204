-- Fix UUID error by creating functions that work with dummy_application_logs
-- These functions don't require application UUIDs since dummy_application_logs doesn't have application_id

-- Function to calculate success rate from dummy_application_logs by service/application name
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
      (COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) * 100.0) / COUNT(*),
      2
    )
  END
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
  -- Note: dummy_application_logs uses text timestamps, so we can't filter by time window easily
  -- This is a limitation of the current dummy data structure
$$;

-- Function to calculate error rate from dummy_application_logs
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
      (COUNT(*) FILTER (WHERE "ResponseCode" >= 500) * 100.0) / COUNT(*),
      2
    )
  END
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
$$;

-- Function to calculate average response time from dummy_application_logs
CREATE OR REPLACE FUNCTION public.calculate_dummy_logs_avg_response_time(
  service_name_filter text DEFAULT NULL,
  application_name_filter text DEFAULT NULL,
  time_window_minutes integer DEFAULT 60
)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
SELECT COALESCE(ROUND(AVG("DurationMs"), 2), 0)
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
  AND "DurationMs" IS NOT NULL
$$;

-- Function to get available services from dummy_application_logs
CREATE OR REPLACE FUNCTION public.get_dummy_logs_services()
RETURNS TABLE(service_name text, application_name text, request_count bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
SELECT 
  "ServiceName",
  "ApplicationName",
  COUNT(*) as request_count
FROM public.dummy_application_logs
WHERE "ServiceName" IS NOT NULL
GROUP BY "ServiceName", "ApplicationName"
ORDER BY request_count DESC
$$;

-- Function to get comprehensive metrics from dummy_application_logs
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
    ELSE ROUND((COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) * 100.0) / COUNT(*), 2)
  END as success_rate,
  CASE 
    WHEN COUNT(*) = 0 THEN 0.0
    ELSE ROUND((COUNT(*) FILTER (WHERE "ResponseCode" >= 500) * 100.0) / COUNT(*), 2)
  END as error_rate,
  COALESCE(ROUND(AVG("DurationMs"), 2), 0) as avg_response_time,
  COALESCE(ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "DurationMs"), 2), 0) as p95_response_time,
  COALESCE(ROUND(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY "DurationMs"), 2), 0) as p99_response_time,
  COUNT(DISTINCT "ServiceName") as unique_services,
  COUNT(DISTINCT "ApplicationName") as unique_applications
FROM public.dummy_application_logs
WHERE 
  (service_name_filter IS NULL OR "ServiceName" ILIKE '%' || service_name_filter || '%')
  AND (application_name_filter IS NULL OR "ApplicationName" ILIKE '%' || application_name_filter || '%')
$$;

-- Enhanced function that validates UUID before calling original functions
-- This prevents the UUID error by checking format first
CREATE OR REPLACE FUNCTION public.safe_calculate_slo_success_rate(
  app_id text,
  time_window interval DEFAULT '01:00:00'::interval
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result numeric;
  valid_uuid uuid;
BEGIN
  -- First, try to validate and convert the UUID
  BEGIN
    valid_uuid := app_id::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    -- If UUID is invalid, return 0 instead of erroring
    RAISE NOTICE 'Invalid UUID format provided: %, returning 0', app_id;
    RETURN 0.0;
  END;
  
  -- If UUID is valid, call the original function
  SELECT public.calculate_slo_success_rate(valid_uuid, time_window) INTO result;
  RETURN COALESCE(result, 0.0);
END;
$$;

-- Safe wrapper for error rate calculation
CREATE OR REPLACE FUNCTION public.safe_calculate_error_rate(
  app_id text,
  time_window interval DEFAULT '01:00:00'::interval
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result numeric;
  valid_uuid uuid;
BEGIN
  BEGIN
    valid_uuid := app_id::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE NOTICE 'Invalid UUID format provided: %, returning 0', app_id;
    RETURN 0.0;
  END;
  
  SELECT public.calculate_error_rate(valid_uuid, time_window) INTO result;
  RETURN COALESCE(result, 0.0);
END;
$$;

-- Safe wrapper for average response time calculation
CREATE OR REPLACE FUNCTION public.safe_calculate_avg_response_time(
  app_id text,
  time_window interval DEFAULT '01:00:00'::interval
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result numeric;
  valid_uuid uuid;
BEGIN
  BEGIN
    valid_uuid := app_id::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE NOTICE 'Invalid UUID format provided: %, returning 0', app_id;
    RETURN 0.0;
  END;
  
  SELECT public.calculate_avg_response_time(valid_uuid, time_window) INTO result;
  RETURN COALESCE(result, 0.0);
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_success_rate(text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_error_rate(text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_avg_response_time(text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dummy_logs_services() TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_dummy_logs_metrics(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.safe_calculate_slo_success_rate(text, interval) TO authenticated;
GRANT EXECUTE ON FUNCTION public.safe_calculate_error_rate(text, interval) TO authenticated;
GRANT EXECUTE ON FUNCTION public.safe_calculate_avg_response_time(text, interval) TO authenticated;