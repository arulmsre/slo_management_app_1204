-- ============================================
-- Migration: Telemetry Data Ingestion Module
-- Description: Creates tables for managing telemetry data sources, metrics, logs, events, and traces
-- Dependencies: user_profiles (from existing schema)
-- ============================================

-- 1. ENUM TYPES
CREATE TYPE public.telemetry_type AS ENUM ('metrics', 'logs', 'events', 'traces');
CREATE TYPE public.data_source_status AS ENUM ('active', 'inactive', 'error', 'pending');
CREATE TYPE public.ingestion_status AS ENUM ('healthy', 'warning', 'critical', 'unknown');
CREATE TYPE public.protocol_type AS ENUM ('http', 'grpc', 'tcp', 'udp', 'websocket');

-- 2. TELEMETRY DATA SOURCES TABLE
CREATE TABLE public.telemetry_data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) > 0),
    description TEXT,
    source_type public.telemetry_type NOT NULL,
    endpoint_url TEXT NOT NULL,
    protocol public.protocol_type NOT NULL DEFAULT 'http',
    auth_method TEXT DEFAULT 'none',
    auth_credentials JSONB,
    status public.data_source_status NOT NULL DEFAULT 'pending',
    configuration JSONB DEFAULT '{}',
    sampling_rate DECIMAL(5,4) DEFAULT 1.0 CHECK (sampling_rate >= 0 AND sampling_rate <= 1),
    retention_days INTEGER DEFAULT 30 CHECK (retention_days > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_ingestion_at TIMESTAMPTZ
);

-- 3. TELEMETRY METRICS TABLE
CREATE TABLE public.telemetry_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    data_source_id UUID NOT NULL REFERENCES public.telemetry_data_sources(id) ON DELETE CASCADE,
    metric_name TEXT NOT NULL,
    metric_type TEXT NOT NULL DEFAULT 'gauge',
    value DECIMAL,
    labels JSONB DEFAULT '{}',
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    raw_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. INGESTION PIPELINES TABLE
CREATE TABLE public.ingestion_pipelines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) > 0),
    data_source_id UUID NOT NULL REFERENCES public.telemetry_data_sources(id) ON DELETE CASCADE,
    status public.ingestion_status NOT NULL DEFAULT 'unknown',
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ,
    run_interval_minutes INTEGER DEFAULT 5 CHECK (run_interval_minutes > 0),
    transformation_rules JSONB DEFAULT '{}',
    error_count INTEGER DEFAULT 0,
    success_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. DATA TRANSFORMATION RULES TABLE
CREATE TABLE public.data_transformation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pipeline_id UUID NOT NULL REFERENCES public.ingestion_pipelines(id) ON DELETE CASCADE,
    rule_name TEXT NOT NULL,
    rule_type TEXT NOT NULL,
    source_field TEXT NOT NULL,
    target_field TEXT NOT NULL,
    transformation_logic JSONB NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. SLO METRIC DEFINITIONS TABLE
CREATE TABLE public.slo_metric_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) > 0),
    description TEXT,
    metric_query TEXT NOT NULL,
    data_sources JSONB NOT NULL DEFAULT '[]',
    aggregation_function TEXT NOT NULL DEFAULT 'avg',
    time_window_minutes INTEGER NOT NULL DEFAULT 60 CHECK (time_window_minutes > 0),
    threshold_value DECIMAL,
    comparison_operator TEXT DEFAULT 'gte',
    baseline_calculation JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    version INTEGER DEFAULT 1
);

-- 7. CREATE INDEXES FOR PERFORMANCE
CREATE INDEX idx_telemetry_data_sources_user_id ON public.telemetry_data_sources(user_id);
CREATE INDEX idx_telemetry_data_sources_status ON public.telemetry_data_sources(status);
CREATE INDEX idx_telemetry_data_sources_type ON public.telemetry_data_sources(source_type);

CREATE INDEX idx_telemetry_metrics_data_source_id ON public.telemetry_metrics(data_source_id);
CREATE INDEX idx_telemetry_metrics_timestamp ON public.telemetry_metrics(timestamp DESC);
CREATE INDEX idx_telemetry_metrics_name ON public.telemetry_metrics(metric_name);

CREATE INDEX idx_ingestion_pipelines_user_id ON public.ingestion_pipelines(user_id);
CREATE INDEX idx_ingestion_pipelines_data_source_id ON public.ingestion_pipelines(data_source_id);
CREATE INDEX idx_ingestion_pipelines_status ON public.ingestion_pipelines(status);

CREATE INDEX idx_data_transformation_rules_pipeline_id ON public.data_transformation_rules(pipeline_id);
CREATE INDEX idx_slo_metric_definitions_user_id ON public.slo_metric_definitions(user_id);

-- 8. CREATE TRIGGERS FOR UPDATED_AT
CREATE TRIGGER update_telemetry_data_sources_updated_at
    BEFORE UPDATE ON public.telemetry_data_sources
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_ingestion_pipelines_updated_at
    BEFORE UPDATE ON public.ingestion_pipelines  
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_data_transformation_rules_updated_at
    BEFORE UPDATE ON public.data_transformation_rules
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_slo_metric_definitions_updated_at
    BEFORE UPDATE ON public.slo_metric_definitions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 9. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.telemetry_data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telemetry_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_pipelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_transformation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slo_metric_definitions ENABLE ROW LEVEL SECURITY;

-- 10. CREATE RLS POLICIES

-- Telemetry Data Sources Policies
CREATE POLICY "users_manage_own_data_sources" 
ON public.telemetry_data_sources 
FOR ALL 
TO authenticated 
USING (user_id = auth.uid()) 
WITH CHECK (user_id = auth.uid());

-- Telemetry Metrics Policies  
CREATE POLICY "users_access_own_metrics" 
ON public.telemetry_metrics 
FOR ALL 
TO authenticated 
USING (
    data_source_id IN (
        SELECT id FROM public.telemetry_data_sources WHERE user_id = auth.uid()
    )
);

-- Ingestion Pipelines Policies
CREATE POLICY "users_manage_own_pipelines" 
ON public.ingestion_pipelines 
FOR ALL 
TO authenticated 
USING (user_id = auth.uid()) 
WITH CHECK (user_id = auth.uid());

-- Data Transformation Rules Policies
CREATE POLICY "users_manage_own_transformation_rules" 
ON public.data_transformation_rules 
FOR ALL 
TO authenticated 
USING (
    pipeline_id IN (
        SELECT id FROM public.ingestion_pipelines WHERE user_id = auth.uid()
    )
);

-- SLO Metric Definitions Policies
CREATE POLICY "users_manage_own_metric_definitions" 
ON public.slo_metric_definitions 
FOR ALL 
TO authenticated 
USING (user_id = auth.uid()) 
WITH CHECK (user_id = auth.uid());

-- 11. INSERT MOCK DATA FOR TESTING
DO $$
DECLARE
    existing_user_id UUID;
    prometheus_source_id UUID;
    pipeline_id UUID;
BEGIN
    -- Get existing user from user_profiles
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;
    
    IF existing_user_id IS NOT NULL THEN
        -- Insert sample Prometheus data source
        INSERT INTO public.telemetry_data_sources (
            user_id, name, description, source_type, endpoint_url, protocol, 
            auth_method, status, configuration, sampling_rate, retention_days
        ) VALUES (
            existing_user_id, 
            'Prometheus Server', 
            'Main Prometheus metrics server for application monitoring',
            'metrics',
            'http://4.156.153.116:9090',
            'http',
            'none',
            'active',
            '{"query_path": "/api/v1/query", "metrics_path": "/metrics"}'::jsonb,
            1.0,
            30
        ) RETURNING id INTO prometheus_source_id;

        -- Insert sample DataDog logs source
        INSERT INTO public.telemetry_data_sources (
            user_id, name, description, source_type, endpoint_url, protocol, 
            auth_method, status, configuration, sampling_rate, retention_days
        ) VALUES (
            existing_user_id,
            'DataDog Logs API',
            'Centralized logging via DataDog API integration',
            'logs',
            'https://api.datadoghq.com/api/v1/logs',
            'http',
            'api_key',
            'active',
            '{"api_version": "v1", "compression": "gzip"}'::jsonb,
            0.8,
            7
        );

        -- Insert OpenTelemetry traces source
        INSERT INTO public.telemetry_data_sources (
            user_id, name, description, source_type, endpoint_url, protocol,
            auth_method, status, configuration, sampling_rate, retention_days
        ) VALUES (
            existing_user_id,
            'OpenTelemetry Collector',
            'Distributed tracing via OpenTelemetry OTLP endpoint',
            'traces',
            'http://localhost:4318/v1/traces',
            'http',
            'bearer_token',
            'pending',
            '{"format": "otlp", "batch_size": 100}'::jsonb,
            0.1,
            14
        );

        -- Insert ingestion pipeline
        INSERT INTO public.ingestion_pipelines (
            user_id, name, data_source_id, status, run_interval_minutes,
            transformation_rules, success_count
        ) VALUES (
            existing_user_id,
            'Prometheus Metrics Pipeline',
            prometheus_source_id,
            'healthy',
            5,
            '{"filters": ["up", "http_requests_total"], "aggregations": ["rate", "histogram_quantile"]}'::jsonb,
            147
        ) RETURNING id INTO pipeline_id;

        -- Insert transformation rule
        INSERT INTO public.data_transformation_rules (
            pipeline_id, rule_name, rule_type, source_field, target_field,
            transformation_logic, is_active
        ) VALUES (
            pipeline_id,
            'HTTP Request Rate Calculation',
            'rate_calculation',
            'http_requests_total',
            'http_request_rate',
            '{"function": "rate", "interval": "5m", "groupby": ["method", "status"]}'::jsonb,
            true
        );

        -- Insert SLO metric definitions
        INSERT INTO public.slo_metric_definitions (
            user_id, name, description, metric_query, data_sources,
            aggregation_function, time_window_minutes, threshold_value,
            comparison_operator, is_active
        ) VALUES (
            existing_user_id,
            'API Availability SLO',
            'Measures API uptime based on successful HTTP responses',
            'sum(rate(http_requests_total{status!~"5.."}[5m])) / sum(rate(http_requests_total[5m]))',
            '["prometheus"]'::jsonb,
            'avg',
            60,
            0.995,  
            'gte',
            true
        ), (
            existing_user_id,
            'Response Time SLO',
            'Measures 95th percentile response time for critical endpoints', 
            'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))',
            '["prometheus"]'::jsonb,
            'p95',
            30,
            0.200,
            'lte',
            true
        );

        -- Insert sample metrics data
        INSERT INTO public.telemetry_metrics (
            data_source_id, metric_name, metric_type, value, labels, timestamp
        ) VALUES (
            prometheus_source_id,
            'http_requests_total',
            'counter',
            15647.0,
            '{"method": "GET", "endpoint": "/api/health", "status": "200"}'::jsonb,
            now() - interval '5 minutes'
        ), (
            prometheus_source_id,
            'http_request_duration_seconds',
            'histogram',
            0.142,
            '{"method": "POST", "endpoint": "/api/data", "quantile": "0.95"}'::jsonb,
            now() - interval '2 minutes'
        );

        RAISE NOTICE 'Telemetry data sources, pipelines, and sample metrics created successfully';
        RAISE NOTICE 'Prometheus endpoint configured: http://4.156.153.116:9090';
        RAISE NOTICE 'Sample SLO metric definitions created for API monitoring';
    ELSE
        RAISE NOTICE 'No users found - run auth migration first';
    END IF;
END $$;