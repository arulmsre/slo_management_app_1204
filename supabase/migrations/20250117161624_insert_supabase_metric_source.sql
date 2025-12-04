-- Location: supabase/migrations/20250117161624_insert_supabase_metric_source.sql
-- Purpose: Insert Supabase metric source after enum value is committed
-- Dependencies: 20250117161623_add_supabase_metric_source_support.sql

-- STEP 3: Insert the default Supabase metric source
-- This is done in a separate migration to ensure the enum value is committed
DO $$
DECLARE
    existing_source_count INTEGER;
    target_user_id UUID;
BEGIN
    -- Check if any Supabase metric sources exist
    SELECT COUNT(*) INTO existing_source_count 
    FROM public.telemetry_data_sources 
    WHERE provider = 'supabase'::public.metric_source;
    
    -- Get a user ID for the metric source (preferably the first user)
    SELECT id INTO target_user_id 
    FROM public.user_profiles 
    LIMIT 1;
    
    -- Only create if none exist and we have a user
    IF existing_source_count = 0 AND target_user_id IS NOT NULL THEN
        INSERT INTO public.telemetry_data_sources (
            name,
            provider,
            source_type,
            endpoint_url,
            status,
            auth_method,
            configuration,
            description,
            health_check_url,
            health_check_interval,
            connection_timeout,
            max_concurrent_queries,
            tags,
            is_default,
            retention_days,
            sampling_rate,
            protocol,
            user_id
        )
        VALUES (
            'Supabase Internal - dummy_application_logs',
            'supabase'::public.metric_source,
            'logs'::public.telemetry_type,
            'supabase://dummy_application_logs',
            'active'::public.data_source_status,
            'none',
            json_build_object(
                'table_name', 'dummy_application_logs',
                'supports_real_time', true,
                'query_capabilities', json_build_array('availability', 'latency', 'error_rate', 'throughput'),
                'time_column', 'Timestamp',
                'service_column', 'ServiceName',
                'application_column', 'ApplicationName',
                'response_code_column', 'ResponseCode',
                'duration_column', 'DurationMs',
                'url_column', 'RequestURL'
            ),
            'Internal Supabase connection to dummy_application_logs table for SLO metrics calculation',
            NULL,
            300,
            5,
            1,
            ARRAY['supabase', 'internal', 'logs', 'application-logs'],
            FALSE, -- Not default initially
            365, -- Keep logs for 1 year
            1.0,
            'internal',
            target_user_id
        );
        
        RAISE NOTICE 'Successfully created Supabase metric source for user %', target_user_id;
    ELSIF existing_source_count > 0 THEN
        RAISE NOTICE 'Supabase metric source already exists, skipping creation';
    ELSE
        RAISE NOTICE 'No user profiles found, skipping Supabase metric source creation';
    END IF;
END $$;