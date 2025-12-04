-- Location: supabase/migrations/20250112012440_add_supabase_monitoring_system.sql
-- Schema Analysis: Existing SLO system with metric_source enum and application logs monitoring
-- Integration Type: Extension - Adding Supabase as monitoring system option
-- Dependencies: existing metric_source enum, slos table, application_logs table

-- Add 'supabase' to the existing metric_source enum
ALTER TYPE public.metric_source ADD VALUE 'supabase';

-- Create index for Supabase metric source if not exists
CREATE INDEX IF NOT EXISTS idx_slos_supabase_metric_source 
ON public.slos(metric_source) WHERE metric_source = 'supabase';

-- Update existing SLO calculation functions to work with Supabase logs
-- (Functions already exist and work with application_logs table)

-- Add sample SLO configuration for Supabase monitoring
DO $$
DECLARE
    existing_user_id UUID;
    existing_app_id UUID;
    supabase_slo_id UUID := gen_random_uuid();
BEGIN
    -- Get existing user and application IDs
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;
    SELECT id INTO existing_app_id FROM public.applications LIMIT 1;
    
    -- Only create sample if users and applications exist
    IF existing_user_id IS NOT NULL AND existing_app_id IS NOT NULL THEN
        -- Create sample Supabase SLO configuration
        INSERT INTO public.slos (
            id,
            name,
            application,
            description,
            user_id,
            metric_source,
            metric_query,
            target_percentage,
            warning_percentage,
            evaluation_window,
            slo_type,
            auth_method,
            api_base_url,
            api_timeout,
            rate_limit,
            retry_attempts,
            status,
            created_at,
            updated_at
        ) VALUES (
            supabase_slo_id,
            'Application Success Rate (Supabase Logs)',
            'Sample Application',
            'Monitor application success rate using Supabase application logs',
            existing_user_id,
            'supabase'::public.metric_source,
            'SELECT calculate_slo_success_rate($application_id, ''1h''::interval)',
            95.0,
            97.0,
            '1h',
            'simple'::public.slo_type,
            'none',
            'https://your-project.supabase.co',
            '30',
            '60',
            '3',
            'active'::public.slo_status,
            now(),
            now()
        );
        
        RAISE NOTICE 'Sample Supabase SLO configuration created successfully';
    ELSE
        RAISE NOTICE 'No existing users or applications found. Sample SLO not created.';
    END IF;
END $$;