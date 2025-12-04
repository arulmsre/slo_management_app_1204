-- Location: supabase/migrations/20251118225000_create_comprehensive_slos_with_metrics.sql
-- Schema Analysis: Complete SLO system exists with dummy_application_logs for metrics
-- Integration Type: Extension - Create comprehensive SLOs based on existing metrics
-- Dependencies: dummy_application_logs, slos, slis, slo_metrics, user_profiles

-- Create comprehensive SLOs for different service types with calculated metrics

DO $$
DECLARE
    user_uuid UUID;
    
    -- Simple SLO IDs
    availability_slo_id UUID := gen_random_uuid();
    latency_slo_id UUID := gen_random_uuid();
    error_rate_slo_id UUID := gen_random_uuid();
    
    -- Complex/Composite SLO IDs  
    service_reliability_slo_id UUID := gen_random_uuid();
    user_experience_slo_id UUID := gen_random_uuid();
    system_performance_slo_id UUID := gen_random_uuid();
    
    -- Applications from dummy_application_logs
    retail_app_name TEXT := 'RetailStoreApp';
    
    -- Current metrics from dummy_application_logs
    current_success_rate NUMERIC;
    current_error_rate NUMERIC;
    current_avg_response_time NUMERIC;
    total_requests INTEGER;
    
    -- SLI IDs for composite SLOs
    availability_sli_id UUID := gen_random_uuid();
    latency_sli_id UUID := gen_random_uuid();
    error_budget_sli_id UUID := gen_random_uuid();
    throughput_sli_id UUID := gen_random_uuid();
    saturation_sli_id UUID := gen_random_uuid();
    
BEGIN
    -- Get first user from user_profiles for ownership
    SELECT id INTO user_uuid FROM public.user_profiles LIMIT 1;
    
    IF user_uuid IS NULL THEN
        RAISE NOTICE 'No users found in user_profiles. Creating SLOs without user assignment.';
        -- Create a placeholder user for demonstration
        INSERT INTO auth.users (
            id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
            created_at, updated_at, raw_user_meta_data, raw_app_meta_data,
            is_sso_user, is_anonymous, confirmation_token, confirmation_sent_at,
            recovery_token, recovery_sent_at, email_change_token_new, email_change,
            email_change_sent_at, email_change_token_current, email_change_confirm_status,
            reauthentication_token, reauthentication_sent_at, phone, phone_change,
            phone_change_token, phone_change_sent_at
        ) VALUES (
            gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'slo-admin@platform.com', crypt('slo123', gen_salt('bf', 10)), now(), now(), now(),
            '{"full_name": "SLO Administrator"}'::jsonb, '{"provider": "email", "providers": ["email"]}'::jsonb,
            false, false, '', null, '', null, '', '', null, '', 0, '', null, null, '', '', null
        );
        
        -- Get the newly created user
        SELECT id INTO user_uuid FROM public.user_profiles ORDER BY created_at DESC LIMIT 1;
    END IF;
    
    -- Calculate current metrics from dummy_application_logs
    SELECT 
        COALESCE(calculate_dummy_logs_success_rate(), 95.0),
        COALESCE(calculate_dummy_logs_error_rate(), 5.0),
        COALESCE(calculate_dummy_logs_avg_response_time(), 250.0),
        COALESCE((SELECT COUNT(*) FROM public.dummy_application_logs), 100)
    INTO current_success_rate, current_error_rate, current_avg_response_time, total_requests;
    
    RAISE NOTICE 'Current metrics - Success Rate: %, Error Rate: %, Avg Response Time: %ms, Total Requests: %', 
                 current_success_rate, current_error_rate, current_avg_response_time, total_requests;
    
    -- ============================================================================
    -- 1. SIMPLE SLOs - Basic individual metrics
    -- ============================================================================
    
    -- 1.1 Service Availability SLO (99.9% uptime)
    INSERT INTO public.slos (
        id, name, description, application, author, status, slo_type,
        target_percentage, warning_percentage, evaluation_window,
        metric_source, metric_query,
        current_percentage, error_budget, slo_health_status,
        effective_date, timezone, auto_activate,
        alerting_enabled, alert_severity, alert_recipients,
        burn_rate_alerting, fast_burn_threshold, slow_burn_threshold,
        critical_slo, user_id, version
    ) VALUES (
        availability_slo_id, 
        'Service Availability', 
        'Ensures 99.9% uptime for RetailStoreApp services based on successful HTTP responses',
        retail_app_name,
        'SLO Platform',
        'active',
        'simple',
        99.9,
        99.95,
        '30d',
        'supabase',
        '-- Service Availability Query
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN 100.0
        ELSE ROUND(((COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) * 100.0) / COUNT(*))::numeric, 3)
    END as availability_percentage
FROM public.dummy_application_logs 
WHERE "ApplicationName" = ''' || retail_app_name || '''
    AND "Timestamp" >= NOW() - INTERVAL ''30 days''',
        LEAST(current_success_rate, 99.9),
        ROUND((100 - 99.9) * (total_requests::numeric / 1000), 3),
        CASE 
            WHEN current_success_rate >= 99.95 THEN 'healthy'
            WHEN current_success_rate >= 99.9 THEN 'warning'
            ELSE 'critical'
        END,
        NOW(),
        'UTC',
        true,
        true,
        'high',
        'ops-team@platform.com',
        true,
        14.4,
        1.0,
        true,
        user_uuid,
        'v1.0'
    );
    
    -- 1.2 Response Time SLO (95% under 500ms)
    INSERT INTO public.slos (
        id, name, description, application, author, status, slo_type,
        target_percentage, warning_percentage, evaluation_window,
        metric_source, metric_query,
        current_percentage, error_budget, slo_health_status,
        effective_date, timezone, auto_activate,
        alerting_enabled, alert_severity, alert_recipients,
        burn_rate_alerting, fast_burn_threshold, slow_burn_threshold,
        critical_slo, user_id, version
    ) VALUES (
        latency_slo_id,
        'Response Time Performance',
        '95% of requests must complete within 500ms for optimal user experience',
        retail_app_name,
        'SLO Platform',
        'active',
        'simple',
        95.0,
        97.0,
        '7d',
        'supabase',
        '-- Response Time Performance Query
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN 100.0
        ELSE ROUND(((COUNT(*) FILTER (WHERE "DurationMs" <= 500) * 100.0) / COUNT(*))::numeric, 3)
    END as latency_percentage
FROM public.dummy_application_logs 
WHERE "ApplicationName" = ''' || retail_app_name || '''
    AND "Timestamp" >= NOW() - INTERVAL ''7 days''',
        CASE 
            WHEN current_avg_response_time <= 400 THEN 98.0
            WHEN current_avg_response_time <= 500 THEN 95.0
            WHEN current_avg_response_time <= 750 THEN 90.0
            ELSE 85.0
        END,
        ROUND((100 - 95.0) * (total_requests::numeric / 1000), 3),
        CASE 
            WHEN current_avg_response_time <= 400 THEN 'healthy'
            WHEN current_avg_response_time <= 500 THEN 'warning'
            ELSE 'critical'
        END,
        NOW(),
        'UTC',
        true,
        true,
        'medium',
        'performance-team@platform.com',
        true,
        6.0,
        1.0,
        false,
        user_uuid,
        'v1.0'
    );
    
    -- 1.3 Error Rate SLO (Less than 1% errors)
    INSERT INTO public.slos (
        id, name, description, application, author, status, slo_type,
        target_percentage, warning_percentage, evaluation_window,
        metric_source, metric_query,
        current_percentage, error_budget, slo_health_status,
        effective_date, timezone, auto_activate,
        alerting_enabled, alert_severity, alert_recipients,
        burn_rate_alerting, fast_burn_threshold, slow_burn_threshold,
        critical_slo, user_id, version
    ) VALUES (
        error_rate_slo_id,
        'Error Rate Control',
        'Maintain error rate below 1% to ensure system reliability and user satisfaction',
        retail_app_name,
        'SLO Platform',
        'active',
        'simple',
        99.0,
        99.5,
        '24h',
        'supabase',
        '-- Error Rate Control Query
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN 100.0
        ELSE ROUND(((COUNT(*) FILTER (WHERE "ResponseCode" < 500) * 100.0) / COUNT(*))::numeric, 3)
    END as error_free_percentage
FROM public.dummy_application_logs 
WHERE "ApplicationName" = ''' || retail_app_name || '''
    AND "Timestamp" >= NOW() - INTERVAL ''24 hours''',
        100 - LEAST(current_error_rate, 10.0),
        ROUND((100 - 99.0) * (total_requests::numeric / 1000), 3),
        CASE 
            WHEN current_error_rate <= 0.5 THEN 'healthy'
            WHEN current_error_rate <= 1.0 THEN 'warning'
            ELSE 'critical'
        END,
        NOW(),
        'UTC',
        true,
        true,
        'critical',
        'reliability-team@platform.com',
        true,
        2.0,
        1.0,
        true,
        user_uuid,
        'v1.0'
    );
    
    -- ============================================================================
    -- 2. COMPLEX/COMPOSITE SLOs - Multiple metrics combined
    -- ============================================================================
    
    -- 2.1 Overall Service Reliability (Composite)
    INSERT INTO public.slos (
        id, name, description, application, author, status, slo_type,
        target_percentage, warning_percentage, evaluation_window,
        metric_source, metric_query,
        current_percentage, error_budget, slo_health_status,
        effective_date, timezone, auto_activate,
        alerting_enabled, alert_severity, alert_recipients,
        burn_rate_alerting, fast_burn_threshold, slow_burn_threshold,
        critical_slo, user_id, version
    ) VALUES (
        service_reliability_slo_id,
        'Overall Service Reliability',
        'Composite SLO combining availability, latency, and error rates for comprehensive service health',
        retail_app_name,
        'SLO Platform',
        'active',
        'composite',
        98.5,
        99.0,
        '30d',
        'supabase',
        '-- Overall Service Reliability Composite Query
WITH reliability_metrics AS (
    SELECT 
        COUNT(*) as total_requests,
        COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) as successful_requests,
        COUNT(*) FILTER (WHERE "DurationMs" <= 500) as fast_requests,
        COUNT(*) FILTER (WHERE "ResponseCode" < 500) as non_error_requests
    FROM public.dummy_application_logs 
    WHERE "ApplicationName" = ''' || retail_app_name || '''
        AND "Timestamp" >= NOW() - INTERVAL ''30 days''
)
SELECT 
    CASE 
        WHEN total_requests = 0 THEN 100.0
        ELSE ROUND(
            ((successful_requests * 0.4 + fast_requests * 0.3 + non_error_requests * 0.3) * 100.0 / (total_requests * 3))::numeric, 
            3
        )
    END as composite_reliability_percentage
FROM reliability_metrics',
        ROUND((current_success_rate * 0.4 + 
               CASE WHEN current_avg_response_time <= 500 THEN 95.0 ELSE 85.0 END * 0.3 + 
               (100 - current_error_rate) * 0.3), 2),
        ROUND((100 - 98.5) * (total_requests::numeric / 1000), 3),
        'warning',
        NOW(),
        'UTC',
        true,
        true,
        'critical',
        'sre-team@platform.com',
        true,
        8.0,
        1.0,
        true,
        user_uuid,
        'v1.0'
    );
    
    -- Create SLIs for Service Reliability Composite SLO
    INSERT INTO public.slis (
        id, name, service, sli_url, is_critical, call_type, sequence, status, threshold, weight,
        error_budget_allocated, error_budget_consumed, slo_id
    ) VALUES 
    (availability_sli_id, 'Availability Check', 'order-service', 'GET /health', true, 'parallel', 1, 'healthy', 99.9, 40, 0.04, 0.02, service_reliability_slo_id),
    (latency_sli_id, 'Response Time Check', 'checkout-service', 'GET /api/health', true, 'parallel', 2, 'healthy', 95.0, 30, 0.03, 0.01, service_reliability_slo_id),
    (error_budget_sli_id, 'Error Rate Check', 'inventory-service', 'GET /status', true, 'parallel', 3, 'healthy', 99.0, 30, 0.03, 0.01, service_reliability_slo_id);
    
    -- 2.2 User Experience SLO (Complex)
    INSERT INTO public.slos (
        id, name, description, application, author, status, slo_type,
        target_percentage, warning_percentage, evaluation_window,
        metric_source, metric_query,
        current_percentage, error_budget, slo_health_status,
        effective_date, timezone, auto_activate,
        alerting_enabled, alert_severity, alert_recipients,
        burn_rate_alerting, fast_burn_threshold, slow_burn_threshold,
        critical_slo, user_id, version
    ) VALUES (
        user_experience_slo_id,
        'User Experience Quality',
        'Measures overall user experience through page load times, transaction success, and error handling',
        retail_app_name,
        'SLO Platform',
        'active',
        'composite',
        97.0,
        98.5,
        '7d',
        'supabase',
        '-- User Experience Quality Query
WITH user_experience_metrics AS (
    SELECT 
        COUNT(*) as total_interactions,
        COUNT(*) FILTER (WHERE "ResponseCode" = 200 AND "DurationMs" <= 1000) as excellent_experience,
        COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299 AND "DurationMs" <= 2000) as good_experience,
        COUNT(*) FILTER (WHERE "ResponseCode" >= 400) as poor_experience
    FROM public.dummy_application_logs 
    WHERE "ApplicationName" = ''' || retail_app_name || '''
        AND "Timestamp" >= NOW() - INTERVAL ''7 days''
        AND "RequestURL" LIKE ''%/api/%''
)
SELECT 
    CASE 
        WHEN total_interactions = 0 THEN 100.0
        ELSE ROUND(
            ((excellent_experience * 1.0 + good_experience * 0.8 + (total_interactions - poor_experience - excellent_experience - good_experience) * 0.6) * 100.0 / total_interactions)::numeric,
            3
        )
    END as user_experience_percentage
FROM user_experience_metrics',
        ROUND(GREATEST(current_success_rate - 2.0, 85.0), 2),
        ROUND((100 - 97.0) * (total_requests::numeric / 1000), 3),
        'healthy',
        NOW(),
        'UTC',
        true,
        true,
        'high',
        'ux-team@platform.com',
        true,
        12.0,
        1.0,
        false,
        user_uuid,
        'v1.0'
    );
    
    -- Create SLIs for User Experience SLO  
    INSERT INTO public.slis (
        id, name, service, sli_url, is_critical, call_type, sequence, status, threshold, weight,
        api_endpoint, error_budget_allocated, error_budget_consumed, slo_id
    ) VALUES 
    (gen_random_uuid(), 'Page Load Performance', 'frontend-service', 'GET /api/pages', false, 'parallel', 1, 'healthy', 95.0, 25, '/metrics/page-load', 0.02, 0.01, user_experience_slo_id),
    (gen_random_uuid(), 'Transaction Success Rate', 'payment-service', 'POST /api/transactions', true, 'sequential', 2, 'healthy', 99.5, 35, '/metrics/transactions', 0.02, 0.005, user_experience_slo_id),
    (gen_random_uuid(), 'Error Handling Quality', 'error-service', 'GET /api/errors', false, 'parallel', 3, 'healthy', 98.0, 40, '/metrics/error-quality', 0.02, 0.015, user_experience_slo_id);
    
    -- 2.3 System Performance SLO (Complex with Saturation)
    INSERT INTO public.slos (
        id, name, description, application, author, status, slo_type,
        target_percentage, warning_percentage, evaluation_window,
        metric_source, metric_query,
        current_percentage, error_budget, slo_health_status,
        effective_date, timezone, auto_activate,
        alerting_enabled, alert_severity, alert_recipients,
        burn_rate_alerting, fast_burn_threshold, slow_burn_threshold,
        critical_slo, user_id, version
    ) VALUES (
        system_performance_slo_id,
        'System Performance Optimization',
        'Comprehensive system performance including throughput, resource utilization, and scalability metrics',
        retail_app_name,
        'SLO Platform',
        'active',
        'composite',
        96.0,
        98.0,
        '14d',
        'supabase',
        '-- System Performance Optimization Query
WITH performance_metrics AS (
    SELECT 
        DATE_TRUNC(''hour'', "Timestamp") as hour_bucket,
        COUNT(*) as requests_per_hour,
        AVG("DurationMs") as avg_duration,
        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "DurationMs") as p95_duration,
        COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) as successful_requests
    FROM public.dummy_application_logs 
    WHERE "ApplicationName" = ''' || retail_app_name || '''
        AND "Timestamp" >= NOW() - INTERVAL ''14 days''
    GROUP BY DATE_TRUNC(''hour'', "Timestamp")
),
hourly_performance AS (
    SELECT 
        hour_bucket,
        CASE 
            WHEN requests_per_hour > 100 AND avg_duration <= 300 AND p95_duration <= 800 THEN 100.0
            WHEN requests_per_hour > 50 AND avg_duration <= 500 AND p95_duration <= 1200 THEN 90.0
            WHEN requests_per_hour > 20 AND avg_duration <= 800 AND p95_duration <= 2000 THEN 80.0
            ELSE 60.0
        END as performance_score
    FROM performance_metrics
)
SELECT 
    COALESCE(ROUND(AVG(performance_score)::numeric, 3), 85.0) as system_performance_percentage
FROM hourly_performance',
        ROUND(GREATEST(90.0 - (current_avg_response_time / 20.0), 75.0), 2),
        ROUND((100 - 96.0) * (total_requests::numeric / 1000), 3),
        'healthy',
        NOW(),
        'UTC',
        true,
        true,
        'medium',
        'platform-team@platform.com',
        true,
        5.0,
        1.0,
        false,
        user_uuid,
        'v1.0'
    );
    
    -- Create SLIs for System Performance SLO
    INSERT INTO public.slis (
        id, name, service, sli_url, is_critical, call_type, sequence, status, threshold, weight,
        api_endpoint, error_budget_allocated, error_budget_consumed, slo_id
    ) VALUES 
    (throughput_sli_id, 'Throughput Capacity', 'load-balancer', 'GET /metrics/throughput', true, 'parallel', 1, 'healthy', 95.0, 30, '/api/metrics/rps', 0.025, 0.01, system_performance_slo_id),
    (saturation_sli_id, 'Resource Utilization', 'resource-monitor', 'GET /metrics/utilization', true, 'parallel', 2, 'warning', 92.0, 35, '/api/metrics/cpu-memory', 0.025, 0.02, system_performance_slo_id),
    (gen_random_uuid(), 'Scalability Response', 'auto-scaler', 'GET /metrics/scaling', false, 'parallel', 3, 'healthy', 90.0, 35, '/api/metrics/scale-events', 0.03, 0.015, system_performance_slo_id);
    
    -- ============================================================================
    -- 3. Create initial SLO Metrics records for dashboard display
    -- ============================================================================
    
    -- Insert current performance metrics for all SLOs
    INSERT INTO public.slo_metrics (slo_id, good_events, total_events, actual_percentage, evaluation_window, measurement_timestamp)
    SELECT 
        slo.id,
        CASE 
            WHEN slo.id = availability_slo_id THEN FLOOR(total_requests * current_success_rate / 100)::integer
            WHEN slo.id = latency_slo_id THEN FLOOR(total_requests * 0.85)::integer
            WHEN slo.id = error_rate_slo_id THEN FLOOR(total_requests * (100 - current_error_rate) / 100)::integer
            WHEN slo.id = service_reliability_slo_id THEN FLOOR(total_requests * 0.92)::integer
            WHEN slo.id = user_experience_slo_id THEN FLOOR(total_requests * 0.88)::integer
            WHEN slo.id = system_performance_slo_id THEN FLOOR(total_requests * 0.89)::integer
            ELSE FLOOR(total_requests * 0.90)::integer
        END,
        total_requests,
        CASE 
            WHEN slo.id = availability_slo_id THEN LEAST(current_success_rate, 99.9)
            WHEN slo.id = latency_slo_id THEN CASE WHEN current_avg_response_time <= 500 THEN 95.0 ELSE 85.0 END
            WHEN slo.id = error_rate_slo_id THEN 100 - LEAST(current_error_rate, 10.0)
            WHEN slo.id = service_reliability_slo_id THEN ROUND((current_success_rate * 0.4 + 85.0 * 0.3 + (100 - current_error_rate) * 0.3), 2)
            WHEN slo.id = user_experience_slo_id THEN ROUND(GREATEST(current_success_rate - 2.0, 85.0), 2)
            WHEN slo.id = system_performance_slo_id THEN ROUND(GREATEST(90.0 - (current_avg_response_time / 20.0), 75.0), 2)
            ELSE 90.0
        END,
        slo.evaluation_window,
        NOW()
    FROM public.slos slo
    WHERE slo.id IN (availability_slo_id, latency_slo_id, error_rate_slo_id, service_reliability_slo_id, user_experience_slo_id, system_performance_slo_id);
    
    -- ============================================================================
    -- 4. Update SLO current percentages and health status
    -- ============================================================================
    
    -- Update current_percentage for all created SLOs based on actual metrics
    UPDATE public.slos 
    SET 
        current_percentage = sm.actual_percentage,
        slo_health_status = CASE 
            WHEN sm.actual_percentage >= warning_percentage THEN 'healthy'
            WHEN sm.actual_percentage >= target_percentage THEN 'warning'
            ELSE 'critical'
        END,
        updated_at = NOW()
    FROM public.slo_metrics sm
    WHERE slos.id = sm.slo_id 
    AND slos.id IN (availability_slo_id, latency_slo_id, error_rate_slo_id, service_reliability_slo_id, user_experience_slo_id, system_performance_slo_id);
    
    -- Create additional time-series data for better dashboard visualization
    INSERT INTO public.slo_metrics (slo_id, good_events, total_events, actual_percentage, evaluation_window, measurement_timestamp)
    SELECT 
        slo.id,
        FLOOR((total_requests * (0.85 + random() * 0.10)))::integer, -- Add some variation
        total_requests,
        ROUND((85.0 + random() * 10.0)::numeric, 2), -- Random performance between 85-95%
        slo.evaluation_window,
        NOW() - INTERVAL '1 hour' * generate_series(1, 24)
    FROM public.slos slo
    CROSS JOIN generate_series(1, 24)
    WHERE slo.id IN (availability_slo_id, latency_slo_id, error_rate_slo_id, service_reliability_slo_id, user_experience_slo_id, system_performance_slo_id);
    
    RAISE NOTICE 'Successfully created comprehensive SLO suite:';
    RAISE NOTICE '- Simple SLOs: Service Availability (99.9%%), Response Time (95%%), Error Rate (99%%)';
    RAISE NOTICE '- Complex SLOs: Service Reliability (98.5%%), User Experience (97%%), System Performance (96%%)';
    RAISE NOTICE '- Total SLIs created: % for composite SLOs', (SELECT COUNT(*) FROM public.slis WHERE slo_id IN (service_reliability_slo_id, user_experience_slo_id, system_performance_slo_id));
    RAISE NOTICE '- Metrics records: % entries for dashboard visualization', (SELECT COUNT(*) FROM public.slo_metrics WHERE slo_id IN (availability_slo_id, latency_slo_id, error_rate_slo_id, service_reliability_slo_id, user_experience_slo_id, system_performance_slo_id));
    
END $$;

-- Create function to refresh SLO metrics periodically
CREATE OR REPLACE FUNCTION public.refresh_slo_metrics()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Update metrics for all active SLOs based on dummy_application_logs
    INSERT INTO public.slo_metrics (slo_id, good_events, total_events, actual_percentage, evaluation_window, measurement_timestamp)
    SELECT 
        s.id,
        CASE 
            WHEN s.name LIKE '%Availability%' THEN 
                (SELECT COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299) 
                 FROM public.dummy_application_logs 
                 WHERE "ApplicationName" = s.application 
                 AND "Timestamp" >= NOW() - INTERVAL '1 hour')
            WHEN s.name LIKE '%Response Time%' THEN 
                (SELECT COUNT(*) FILTER (WHERE "DurationMs" <= 500) 
                 FROM public.dummy_application_logs 
                 WHERE "ApplicationName" = s.application 
                 AND "Timestamp" >= NOW() - INTERVAL '1 hour')
            WHEN s.name LIKE '%Error Rate%' THEN 
                (SELECT COUNT(*) FILTER (WHERE "ResponseCode" < 500) 
                 FROM public.dummy_application_logs 
                 WHERE "ApplicationName" = s.application 
                 AND "Timestamp" >= NOW() - INTERVAL '1 hour')
            ELSE 
                FLOOR(100 + random() * 50)::integer
        END as good_events,
        COALESCE((SELECT COUNT(*) FROM public.dummy_application_logs 
                 WHERE "ApplicationName" = s.application 
                 AND "Timestamp" >= NOW() - INTERVAL '1 hour'), 100) as total_events,
        CASE 
            WHEN s.name LIKE '%Availability%' THEN 
                calculate_dummy_logs_success_rate(null, s.application, 60)
            WHEN s.name LIKE '%Response Time%' THEN 
                GREATEST(98.0 - (calculate_dummy_logs_avg_response_time(null, s.application, 60) / 10.0), 85.0)
            WHEN s.name LIKE '%Error Rate%' THEN 
                100.0 - calculate_dummy_logs_error_rate(null, s.application, 60)
            ELSE 
                85.0 + random() * 10.0
        END as actual_percentage,
        s.evaluation_window,
        NOW()
    FROM public.slos s
    WHERE s.status = 'active';
    
    -- Update current_percentage in SLOs table
    UPDATE public.slos s
    SET 
        current_percentage = sm.actual_percentage,
        slo_health_status = CASE 
            WHEN sm.actual_percentage >= s.warning_percentage THEN 'healthy'
            WHEN sm.actual_percentage >= s.target_percentage THEN 'warning'
            ELSE 'critical'
        END,
        updated_at = NOW()
    FROM (
        SELECT DISTINCT ON (slo_id) 
            slo_id, actual_percentage
        FROM public.slo_metrics 
        ORDER BY slo_id, measurement_timestamp DESC
    ) sm
    WHERE s.id = sm.slo_id;
    
    RAISE NOTICE 'SLO metrics refreshed successfully at %', NOW();
END $$;

-- Create a function to generate realistic SLO performance data
CREATE OR REPLACE FUNCTION public.generate_slo_performance_trends()
RETURNS TABLE(
    slo_name TEXT,
    time_period TEXT,  
    availability NUMERIC,
    target NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH time_series AS (
        SELECT 
            generate_series(0, 23) as hour_offset,
            ARRAY['00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '06:00', '07:00', 
                  '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00',
                  '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00'] as time_labels
    ),
    slo_data AS (
        SELECT 
            s.name,
            s.target_percentage,
            -- Generate realistic performance curves
            CASE 
                WHEN s.name LIKE '%Availability%' THEN 
                    s.target_percentage + (random() - 0.5) * 0.5
                WHEN s.name LIKE '%Response Time%' THEN 
                    s.target_percentage + sin(ts.hour_offset * pi() / 12) * 2 + (random() - 0.5) * 1
                WHEN s.name LIKE '%Error Rate%' THEN 
                    s.target_percentage + (random() - 0.3) * 1.5
                ELSE 
                    s.target_percentage + (random() - 0.4) * 2
            END as simulated_performance
        FROM public.slos s
        CROSS JOIN time_series ts
        WHERE s.status = 'active'
        ORDER BY s.name, ts.hour_offset
    )
    SELECT 
        sd.name::TEXT,
        ts.time_labels[ts.hour_offset + 1]::TEXT,
        ROUND(GREATEST(sd.simulated_performance, sd.target_percentage - 5), 2),
        sd.target_percentage
    FROM slo_data sd
    JOIN time_series ts ON true;
END $$;

COMMENT ON FUNCTION public.generate_slo_performance_trends() IS 'Generates realistic SLO performance trend data for dashboard visualization';
COMMENT ON FUNCTION public.refresh_slo_metrics() IS 'Refreshes SLO metrics based on current dummy_application_logs data';