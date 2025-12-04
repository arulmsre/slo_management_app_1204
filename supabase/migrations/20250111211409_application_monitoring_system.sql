-- Location: supabase/migrations/20250111211409_application_monitoring_system.sql
-- Schema Analysis: Existing tables (applications, user_profiles, slos, alerts, telemetry_data_sources, telemetry_metrics)
-- Integration Type: Addition - New application logs monitoring system
-- Dependencies: applications, user_profiles tables

-- 1. Create ENUM types for application logs
CREATE TYPE public.log_level AS ENUM ('trace', 'debug', 'info', 'warn', 'error', 'fatal');
CREATE TYPE public.log_category AS ENUM ('application', 'api', 'database', 'security', 'performance');

-- 2. Create application_logs table for monitoring
CREATE TABLE public.application_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES public.applications(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    log_level public.log_level NOT NULL DEFAULT 'info'::public.log_level,
    category public.log_category NOT NULL DEFAULT 'application'::public.log_category,
    message TEXT NOT NULL,
    details JSONB DEFAULT '{}'::jsonb,
    service_name TEXT,
    endpoint TEXT,
    method TEXT,
    status_code INTEGER,
    response_time_ms NUMERIC,
    request_id TEXT,
    session_id TEXT,
    ip_address INET,
    user_agent TEXT,
    error_stack TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Create essential indexes for performance
CREATE INDEX idx_application_logs_application_id ON public.application_logs(application_id);
CREATE INDEX idx_application_logs_user_id ON public.application_logs(user_id);
CREATE INDEX idx_application_logs_timestamp ON public.application_logs(timestamp DESC);
CREATE INDEX idx_application_logs_log_level ON public.application_logs(log_level);
CREATE INDEX idx_application_logs_category ON public.application_logs(category);
CREATE INDEX idx_application_logs_status_code ON public.application_logs(status_code);
CREATE INDEX idx_application_logs_service_endpoint ON public.application_logs(service_name, endpoint);
CREATE INDEX idx_application_logs_error_logs ON public.application_logs(log_level) WHERE log_level IN ('error', 'fatal');

-- 4. Functions for SLO calculation (MUST BE BEFORE RLS POLICIES)
CREATE OR REPLACE FUNCTION public.calculate_slo_success_rate(
    app_id UUID,
    time_window INTERVAL DEFAULT '1 hour'::INTERVAL
)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN 100.0
        ELSE ROUND(
            (COUNT(*) FILTER (WHERE status_code BETWEEN 200 AND 299) * 100.0) / COUNT(*),
            2
        )
    END
FROM public.application_logs
WHERE application_id = app_id
    AND timestamp >= (now() - time_window)
    AND status_code IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.calculate_error_rate(
    app_id UUID,
    time_window INTERVAL DEFAULT '1 hour'::INTERVAL
)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN 0.0
        ELSE ROUND(
            (COUNT(*) FILTER (WHERE log_level IN ('error', 'fatal')) * 100.0) / COUNT(*),
            2
        )
    END
FROM public.application_logs
WHERE application_id = app_id
    AND timestamp >= (now() - time_window);
$$;

CREATE OR REPLACE FUNCTION public.calculate_avg_response_time(
    app_id UUID,
    time_window INTERVAL DEFAULT '1 hour'::INTERVAL
)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
SELECT COALESCE(ROUND(AVG(response_time_ms), 2), 0)
FROM public.application_logs
WHERE application_id = app_id
    AND timestamp >= (now() - time_window)
    AND response_time_ms IS NOT NULL;
$$;

-- 5. Enable RLS
ALTER TABLE public.application_logs ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies (after functions are created)
CREATE POLICY "users_manage_own_application_logs"
ON public.application_logs
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- 7. Triggers for updated_at
CREATE OR REPLACE FUNCTION public.handle_application_logs_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

CREATE TRIGGER application_logs_updated_at
    BEFORE UPDATE ON public.application_logs
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_application_logs_updated_at();

-- 8. Sample data for testing SLO calculations
DO $$
DECLARE
    existing_app_id UUID;
    existing_user_id UUID;
    log_id1 UUID := gen_random_uuid();
    log_id2 UUID := gen_random_uuid();
    log_id3 UUID := gen_random_uuid();
    log_id4 UUID := gen_random_uuid();
    log_id5 UUID := gen_random_uuid();
BEGIN
    -- Get existing application and user IDs
    SELECT id INTO existing_app_id FROM public.applications LIMIT 1;
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;

    -- Only create sample data if we have existing records
    IF existing_app_id IS NOT NULL AND existing_user_id IS NOT NULL THEN
        INSERT INTO public.application_logs (
            id, application_id, user_id, timestamp, log_level, category, 
            message, service_name, endpoint, method, status_code, response_time_ms, request_id
        ) VALUES
            (log_id1, existing_app_id, existing_user_id, now() - INTERVAL '30 minutes', 
             'info'::public.log_level, 'api'::public.log_category,
             'API request processed successfully', 'user-service', '/api/users', 'GET', 200, 150.5, 'req-001'),
            (log_id2, existing_app_id, existing_user_id, now() - INTERVAL '25 minutes', 
             'error'::public.log_level, 'api'::public.log_category,
             'Database connection timeout', 'user-service', '/api/users/create', 'POST', 500, 3000.0, 'req-002'),
            (log_id3, existing_app_id, existing_user_id, now() - INTERVAL '20 minutes', 
             'info'::public.log_level, 'api'::public.log_category,
             'User profile updated', 'user-service', '/api/users/123', 'PUT', 200, 89.2, 'req-003'),
            (log_id4, existing_app_id, existing_user_id, now() - INTERVAL '15 minutes', 
             'warn'::public.log_level, 'performance'::public.log_category,
             'High response time detected', 'user-service', '/api/users/search', 'GET', 200, 2500.0, 'req-004'),
            (log_id5, existing_app_id, existing_user_id, now() - INTERVAL '10 minutes', 
             'info'::public.log_level, 'api'::public.log_category,
             'Authentication successful', 'auth-service', '/api/auth/login', 'POST', 200, 120.8, 'req-005');
            
        RAISE NOTICE 'Sample application logs created for SLO calculation testing';
    ELSE
        RAISE NOTICE 'No existing applications or users found. Sample data not created.';
    END IF;
END $$;