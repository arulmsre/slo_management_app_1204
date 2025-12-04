-- ============================================
-- Migration: SLO Management Module
-- Description: Complete SLO storage and management system with authentication
-- Dependencies: None (fresh project)
-- Timestamp: 20241106165457_slo_management_module.sql
-- ============================================

-- 1. CREATE ENUM TYPES
CREATE TYPE public.slo_type AS ENUM ('simple', 'composite');
CREATE TYPE public.slo_status AS ENUM ('active', 'inactive', 'draft', 'archived');
CREATE TYPE public.metric_source AS ENUM ('prometheus', 'datadog', 'newrelic', 'grafana', 'cloudwatch', 'stackdriver');
CREATE TYPE public.alert_severity AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE public.sli_status AS ENUM ('healthy', 'warning', 'critical');

-- 2. CREATE USER_PROFILES TABLE (trigger-based pattern)
CREATE TABLE public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT,
    avatar_url TEXT,
    role TEXT DEFAULT 'user',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. CREATE SLO TABLES
CREATE TABLE public.slos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) > 0),
    description TEXT,
    application TEXT NOT NULL,
    slo_type public.slo_type NOT NULL DEFAULT 'simple',
    qualifier TEXT,
    version TEXT DEFAULT 'v1.0',
    critical_slo BOOLEAN DEFAULT FALSE,
    status public.slo_status DEFAULT 'active',
    
    -- Technical Configuration
    metric_source public.metric_source NOT NULL,
    metric_query TEXT NOT NULL CHECK (length(metric_query) > 0),
    target_percentage DECIMAL(5,3) NOT NULL CHECK (target_percentage > 0 AND target_percentage <= 100),
    warning_threshold DECIMAL(5,3) CHECK (warning_threshold IS NULL OR (warning_threshold > 0 AND warning_threshold < target_percentage)),
    evaluation_window TEXT NOT NULL,
    sli_url TEXT,
    
    -- Alerting Configuration
    alerting_enabled BOOLEAN DEFAULT TRUE,
    burn_rate_alerting BOOLEAN DEFAULT FALSE,
    alert_channels TEXT[] DEFAULT '{}',
    alert_severity public.alert_severity DEFAULT 'medium',
    alert_recipients TEXT,
    escalation_timeout TEXT DEFAULT '15m',
    burn_rate_fast_window TEXT DEFAULT '1h',
    burn_rate_slow_window TEXT DEFAULT '6h',
    fast_burn_threshold DECIMAL(5,2) DEFAULT 14.4,
    slow_burn_threshold DECIMAL(5,2) DEFAULT 1.0,
    custom_alert_message TEXT,
    
    -- Scheduling & Lifecycle
    effective_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_date TIMESTAMPTZ,
    timezone TEXT DEFAULT 'UTC',
    author TEXT NOT NULL,
    auto_activate BOOLEAN DEFAULT TRUE,
    lifecycle_notifications BOOLEAN DEFAULT TRUE,
    archive_on_expiration BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT valid_date_range CHECK (end_date IS NULL OR end_date > effective_date)
);

-- 4. CREATE SLI TABLE (for composite SLOs)
CREATE TABLE public.slis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slo_id UUID NOT NULL REFERENCES public.slos(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) > 0),
    sli_url TEXT NOT NULL,
    service TEXT NOT NULL,
    api_endpoint TEXT,
    call_type TEXT DEFAULT 'parallel' CHECK (call_type IN ('parallel', 'sequential')),
    threshold DECIMAL(5,3) NOT NULL CHECK (threshold > 0 AND threshold <= 100),
    weight INTEGER DEFAULT 0 CHECK (weight >= 0 AND weight <= 100),
    status public.sli_status DEFAULT 'healthy',
    is_critical BOOLEAN DEFAULT FALSE,
    sequence INTEGER DEFAULT 1,
    error_budget_allocated DECIMAL(5,3) DEFAULT 0,
    error_budget_consumed DECIMAL(5,3) DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. CREATE INDEXES
CREATE INDEX idx_slos_user_id ON public.slos(user_id);
CREATE INDEX idx_slos_status ON public.slos(status);
CREATE INDEX idx_slos_slo_type ON public.slos(slo_type);
CREATE INDEX idx_slos_application ON public.slos(application);
CREATE INDEX idx_slos_created_at ON public.slos(created_at DESC);
CREATE INDEX idx_slos_effective_date ON public.slos(effective_date);

CREATE INDEX idx_slis_slo_id ON public.slis(slo_id);
CREATE INDEX idx_slis_service ON public.slis(service);
CREATE INDEX idx_slis_sequence ON public.slis(slo_id, sequence);

CREATE INDEX idx_user_profiles_email ON public.user_profiles(email);

-- 6. CREATE TRIGGER FUNCTION FOR USER_PROFILES
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_profiles (id, email, full_name, avatar_url, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
        COALESCE(NEW.raw_user_meta_data->>'role', 'user')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. CREATE TRIGGER FOR AUTO USER_PROFILES CREATION
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- 8. CREATE UPDATE TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 9. CREATE UPDATE TRIGGERS
CREATE TRIGGER update_user_profiles_updated_at
    BEFORE UPDATE ON public.user_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_slos_updated_at
    BEFORE UPDATE ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_slis_updated_at
    BEFORE UPDATE ON public.slis
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 10. ENABLE RLS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slis ENABLE ROW LEVEL SECURITY;

-- 11. CREATE RLS POLICIES FOR USER_PROFILES
CREATE POLICY "users_view_own_profile" ON public.user_profiles
FOR SELECT TO authenticated
USING (id = auth.uid());

CREATE POLICY "users_update_own_profile" ON public.user_profiles
FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- 12. CREATE RLS POLICIES FOR SLOS
CREATE POLICY "users_view_own_slos" ON public.slos
FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "users_insert_own_slos" ON public.slos
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "users_update_own_slos" ON public.slos
FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "users_delete_own_slos" ON public.slos
FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- 13. CREATE RLS POLICIES FOR SLIS
CREATE POLICY "users_access_slis_via_slo" ON public.slis
FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.slos WHERE id = slo_id AND user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.slos WHERE id = slo_id AND user_id = auth.uid()));

-- 14. INSERT MOCK DATA
DO $$
DECLARE
    admin_user_id UUID := gen_random_uuid();
    demo_user_id UUID := gen_random_uuid();
    slo1_id UUID := gen_random_uuid();
    slo2_id UUID := gen_random_uuid();
BEGIN
    -- Insert auth.users with profile data in raw_user_meta_data
    -- Trigger will automatically create user_profiles from this data
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at, raw_user_meta_data,
        raw_app_meta_data, is_sso_user, is_anonymous, confirmation_token,
        confirmation_sent_at, recovery_token, recovery_sent_at,
        email_change_token_new, email_change, email_change_sent_at,
        email_change_token_current, email_change_confirm_status,
        reauthentication_token, reauthentication_sent_at, phone,
        phone_change, phone_change_token, phone_change_sent_at
    ) VALUES (
        admin_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated',
        'authenticated', 'admin@slo.com', crypt('admin123', gen_salt('bf')),
        now(), now(), now(), 
        '{"full_name": "Admin User", "avatar_url": "", "role": "admin"}'::jsonb,
        '{"provider": "email"}'::jsonb, false, false, '', null, '', null,
        '', '', null, '', 0, '', null, null, '', '', null
    ), (
        demo_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated',
        'authenticated', 'demo@slo.com', crypt('demo123', gen_salt('bf')),
        now(), now(), now(),
        '{"full_name": "Demo User", "avatar_url": "", "role": "user"}'::jsonb,
        '{"provider": "email"}'::jsonb, false, false, '', null, '', null,
        '', '', null, '', 0, '', null, null, '', '', null
    );

    -- Insert sample SLOs (profiles created by trigger)
    INSERT INTO public.slos (
        id, user_id, name, description, application, slo_type, target_percentage,
        metric_source, metric_query, evaluation_window, author
    ) VALUES (
        slo1_id, admin_user_id, 'User Service Availability', 
        'Monitors the availability of the user authentication service',
        'user-service', 'simple', 99.9, 'prometheus',
        'sum(rate(http_requests_total[5m]))', '30d', 'Admin User'
    ), (
        slo2_id, admin_user_id, 'E-commerce Platform Composite SLO',
        'Composite SLO tracking overall platform availability across critical user journeys',
        'ecommerce-platform', 'composite', 99.5, 'datadog',
        'avg(response_time_ms)', '30d', 'Admin User'
    );

    -- Insert sample SLIs for composite SLO
    INSERT INTO public.slis (
        slo_id, name, sli_url, service, threshold, weight, is_critical, sequence
    ) VALUES (
        slo2_id, 'User Authentication Success Rate',
        'https://monitoring.company.com/auth-sli', 'auth-service',
        99.9, 25, true, 1
    ), (
        slo2_id, 'Product Catalog Response Time',
        'https://monitoring.company.com/catalog-sli', 'inventory-service',
        95.0, 20, false, 2
    ), (
        slo2_id, 'Payment Processing Success',
        'https://monitoring.company.com/payment-sli', 'payment-service',
        99.95, 30, true, 3
    ), (
        slo2_id, 'Order Confirmation Delivery',
        'https://monitoring.company.com/notification-sli', 'notification-service',
        98.0, 15, false, 4
    ), (
        slo2_id, 'User Session Management',
        'https://monitoring.company.com/session-sli', 'user-service',
        99.5, 10, false, 5
    );

    RAISE NOTICE 'Demo credentials: admin@slo.com/admin123, demo@slo.com/demo123';
    RAISE NOTICE 'SLO management tables created with sample data';
END $$;