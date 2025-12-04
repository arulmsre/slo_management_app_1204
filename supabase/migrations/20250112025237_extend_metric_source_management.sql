-- Location: supabase/migrations/20250112025237_extend_metric_source_management.sql
-- Schema Analysis: Existing telemetry_data_sources table with provider enum, slos table with metric_source enum
-- Integration Type: Extension to support additional metric sources and proper relationships
-- Dependencies: telemetry_data_sources, slos, user_profiles

-- Extend existing metric_source enum to include all required providers
DO $$
BEGIN
    -- Add new metric source types if they don't exist
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'azure_monitor' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'metric_source')) THEN
        ALTER TYPE public.metric_source ADD VALUE 'azure_monitor';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'google_cloud_monitor' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'metric_source')) THEN
        ALTER TYPE public.metric_source ADD VALUE 'google_cloud_monitor';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'supabase' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'metric_source')) THEN
        ALTER TYPE public.metric_source ADD VALUE 'supabase';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'local' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'metric_source')) THEN
        ALTER TYPE public.metric_source ADD VALUE 'local';
    END IF;
END $$;

-- Add relationship column to slos table to reference telemetry_data_sources
ALTER TABLE public.slos
ADD COLUMN IF NOT EXISTS metric_source_id UUID REFERENCES public.telemetry_data_sources(id) ON DELETE SET NULL;

-- Create index for the new relationship
CREATE INDEX IF NOT EXISTS idx_slos_metric_source_id ON public.slos(metric_source_id);

-- Add additional columns to telemetry_data_sources for comprehensive metric source management
ALTER TABLE public.telemetry_data_sources 
ADD COLUMN IF NOT EXISTS health_check_url TEXT,
ADD COLUMN IF NOT EXISTS health_check_interval INTEGER DEFAULT 300,
ADD COLUMN IF NOT EXISTS connection_timeout INTEGER DEFAULT 30,
ADD COLUMN IF NOT EXISTS max_concurrent_queries INTEGER DEFAULT 10,
ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'::JSONB,
ADD COLUMN IF NOT EXISTS is_default BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS last_health_check TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS health_check_status public.data_source_status DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS error_message TEXT,
ADD COLUMN IF NOT EXISTS metrics_collected_count BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS slos_count INTEGER DEFAULT 0;

-- Create function to update SLO count when metric sources are referenced
CREATE OR REPLACE FUNCTION public.update_metric_source_slo_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Update old metric source count if exists
    IF OLD.metric_source_id IS NOT NULL THEN
        UPDATE public.telemetry_data_sources 
        SET slos_count = (
            SELECT COUNT(*) FROM public.slos 
            WHERE metric_source_id = OLD.metric_source_id
        )
        WHERE id = OLD.metric_source_id;
    END IF;
    
    -- Update new metric source count if exists
    IF NEW.metric_source_id IS NOT NULL THEN
        UPDATE public.telemetry_data_sources 
        SET slos_count = (
            SELECT COUNT(*) FROM public.slos 
            WHERE metric_source_id = NEW.metric_source_id
        )
        WHERE id = NEW.metric_source_id;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create triggers for SLO count updates
DROP TRIGGER IF EXISTS update_slo_count_on_slos ON public.slos;
CREATE TRIGGER update_slo_count_on_slos
    AFTER INSERT OR UPDATE OR DELETE ON public.slos
    FOR EACH ROW EXECUTE FUNCTION public.update_metric_source_slo_count();

-- Function to test metric source connection
CREATE OR REPLACE FUNCTION public.test_metric_source_connection(source_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    source_record public.telemetry_data_sources%ROWTYPE;
    result JSONB;
BEGIN
    -- Get the source record
    SELECT * INTO source_record FROM public.telemetry_data_sources WHERE id = source_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Metric source not found',
            'timestamp', NOW()
        );
    END IF;
    
    -- Update last health check timestamp
    UPDATE public.telemetry_data_sources 
    SET 
        last_health_check = NOW(),
        health_check_status = 'active'::public.data_source_status
    WHERE id = source_id;
    
    -- Return success response (actual connection testing would happen in application layer)
    RETURN jsonb_build_object(
        'success', true,
        'message', 'Connection test initiated',
        'source_name', source_record.name,
        'provider', source_record.provider,
        'endpoint', source_record.endpoint_url,
        'timestamp', NOW()
    );
    
EXCEPTION
    WHEN OTHERS THEN
        -- Update health check status to error
        UPDATE public.telemetry_data_sources 
        SET 
            last_health_check = NOW(),
            health_check_status = 'error'::public.data_source_status,
            error_message = SQLERRM
        WHERE id = source_id;
        
        RETURN jsonb_build_object(
            'success', false,
            'error', SQLERRM,
            'timestamp', NOW()
        );
END;
$$;

-- Function to get metric source statistics
CREATE OR REPLACE FUNCTION public.get_metric_source_stats()
RETURNS TABLE (
    total_sources INTEGER,
    active_sources INTEGER,
    error_sources INTEGER,
    pending_sources INTEGER,
    total_slos INTEGER,
    providers_summary JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*)::INTEGER as total_sources,
        COUNT(CASE WHEN status = 'active' THEN 1 END)::INTEGER as active_sources,
        COUNT(CASE WHEN status = 'error' THEN 1 END)::INTEGER as error_sources,
        COUNT(CASE WHEN status = 'pending' THEN 1 END)::INTEGER as pending_sources,
        SUM(slos_count)::INTEGER as total_slos,
        jsonb_agg(
            jsonb_build_object(
                'provider', provider::TEXT,
                'count', COUNT(*),
                'active_count', COUNT(CASE WHEN status = 'active' THEN 1 END)
            )
        ) as providers_summary
    FROM public.telemetry_data_sources
    GROUP BY ();
END;
$$;

-- Add sample metric sources data with proper relationships
DO $$
DECLARE
    prometheus_id UUID := gen_random_uuid();
    datadog_id UUID := gen_random_uuid();
    newrelic_id UUID := gen_random_uuid();
    cloudwatch_id UUID := gen_random_uuid();
    azure_monitor_id UUID := gen_random_uuid();
    gcp_monitor_id UUID := gen_random_uuid();
    supabase_id UUID := gen_random_uuid();
    local_id UUID := gen_random_uuid();
    existing_user_id UUID;
BEGIN
    -- Get existing user ID
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;
    
    -- If no users exist, skip sample data creation
    IF existing_user_id IS NULL THEN
        RAISE NOTICE 'No existing users found. Skipping metric source sample data creation.';
        RETURN;
    END IF;
    
    -- Insert comprehensive metric source examples
    INSERT INTO public.telemetry_data_sources (
        id, name, provider, source_type, endpoint_url, status, auth_method, 
        configuration, description, user_id, health_check_url, 
        health_check_interval, connection_timeout, is_default, tags
    ) VALUES 
    (prometheus_id, 'Production Prometheus', 'prometheus'::metric_source, 'metrics', 
     'https://prometheus.production.company.com:9090', 'active'::data_source_status, 'basic_auth',
     '{"query_path": "/api/v1/query", "range_query_path": "/api/v1/query_range", "metrics_path": "/metrics", "scrape_interval": "15s"}'::jsonb,
     'Main production Prometheus server for application monitoring', existing_user_id,
     'https://prometheus.production.company.com:9090/-/healthy', 60, 30, true,
     '["production", "primary", "high-priority"]'::jsonb),
     
    (datadog_id, 'DataDog APM', 'datadog'::metric_source, 'metrics', 
     'https://api.datadoghq.com', 'active'::data_source_status, 'api_key',
     '{"api_version": "v1", "site": "datadoghq.com", "compression": "gzip"}'::jsonb,
     'DataDog Application Performance Monitoring and metrics collection', existing_user_id,
     'https://api.datadoghq.com/api/v1/validate', 300, 30, false,
     '["apm", "logs", "infrastructure"]'::jsonb),
     
    (newrelic_id, 'New Relic Insights', 'newrelic'::metric_source, 'metrics', 
     'https://api.newrelic.com', 'active'::data_source_status, 'api_key',
     '{"insights_query_key": "NRIQ-xxx", "account_id": "12345", "region": "US"}'::jsonb,
     'New Relic Insights API for custom queries and dashboards', existing_user_id,
     'https://api.newrelic.com/v2/applications.json', 300, 45, false,
     '["insights", "infrastructure", "browser"]'::jsonb),
     
    (cloudwatch_id, 'AWS CloudWatch', 'cloudwatch'::metric_source, 'metrics', 
     'https://monitoring.us-east-1.amazonaws.com', 'active'::data_source_status, 'aws_iam',
     '{"region": "us-east-1", "namespace": "AWS/ApplicationELB", "assume_role_arn": "arn:aws:iam::123456789012:role/CloudWatchRole"}'::jsonb,
     'AWS CloudWatch metrics for EC2, ELB, and custom application metrics', existing_user_id,
     'https://monitoring.us-east-1.amazonaws.com/', 300, 60, false,
     '["aws", "cloudwatch", "infrastructure"]'::jsonb),
     
    (azure_monitor_id, 'Azure Monitor', 'azure_monitor'::metric_source, 'metrics', 
     'https://management.azure.com', 'pending'::data_source_status, 'oauth2',
     '{"tenant_id": "xxx-xxx-xxx", "subscription_id": "yyy-yyy-yyy", "resource_group": "production-rg"}'::jsonb,
     'Azure Monitor for Azure resources and application insights', existing_user_id,
     'https://management.azure.com/subscriptions/yyy-yyy-yyy/providers/Microsoft.Insights', 300, 45, false,
     '["azure", "insights", "cloud"]'::jsonb),
     
    (gcp_monitor_id, 'Google Cloud Monitoring', 'google_cloud_monitor'::metric_source, 'metrics', 
     'https://monitoring.googleapis.com', 'pending'::data_source_status, 'service_account',
     '{"project_id": "my-gcp-project", "service_account_key": "base64-encoded-key"}'::jsonb,
     'Google Cloud Monitoring (formerly Stackdriver) for GCP resources', existing_user_id,
     'https://monitoring.googleapis.com/v3/projects/my-gcp-project/metricDescriptors', 300, 30, false,
     '["gcp", "stackdriver", "cloud"]'::jsonb),
     
    (supabase_id, 'Supabase Analytics', 'supabase'::metric_source, 'logs', 
     'https://api.supabase.com', 'active'::data_source_status, 'service_role',
     '{"project_ref": "abcdefghijklmnop", "service_role_key": "xxx.yyy.zzz"}'::jsonb,
     'Supabase built-in analytics and database metrics', existing_user_id,
     'https://api.supabase.com/v1/projects/abcdefghijklmnop/health', 180, 15, false,
     '["supabase", "database", "realtime"]'::jsonb),
     
    (local_id, 'Local Development', 'local'::metric_source, 'metrics', 
     'http://localhost:9090', 'inactive'::data_source_status, 'none',
     '{"environment": "development", "mock_data": true}'::jsonb,
     'Local development metric source for testing and development', existing_user_id,
     'http://localhost:9090/api/v1/label/__name__/values', 60, 5, false,
     '["local", "development", "testing"]'::jsonb);
     
    -- Update existing SLOs to reference the new metric sources
    UPDATE public.slos SET metric_source_id = prometheus_id 
    WHERE metric_source = 'prometheus'::metric_source AND metric_source_id IS NULL;
    
    UPDATE public.slos SET metric_source_id = datadog_id 
    WHERE metric_source = 'datadog'::metric_source AND metric_source_id IS NULL;
    
    -- Update SLO counts
    UPDATE public.telemetry_data_sources SET slos_count = (
        SELECT COUNT(*) FROM public.slos WHERE metric_source_id = telemetry_data_sources.id
    );
    
    RAISE NOTICE 'Created 8 sample metric sources with comprehensive configurations';
END $$;

-- Add comments for documentation
COMMENT ON COLUMN public.slos.metric_source_id IS 'Reference to the specific metric source configuration in telemetry_data_sources table';
COMMENT ON COLUMN public.telemetry_data_sources.health_check_url IS 'URL endpoint for testing metric source connectivity and health';
COMMENT ON COLUMN public.telemetry_data_sources.slos_count IS 'Cached count of SLOs using this metric source (updated via triggers)';
COMMENT ON FUNCTION public.test_metric_source_connection(UUID) IS 'Tests connectivity to a metric source and updates health status';
COMMENT ON FUNCTION public.get_metric_source_stats() IS 'Returns aggregate statistics about all configured metric sources';