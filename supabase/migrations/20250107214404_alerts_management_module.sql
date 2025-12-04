-- Location: supabase/migrations/20250107214404_alerts_management_module.sql
-- Schema Analysis: Existing schema has applications, slos, user_profiles tables
-- Integration Type: Addition - new alerts table to track SLO-related alerts
-- Dependencies: slos, applications, user_profiles tables

-- Create alert status enum
CREATE TYPE public.alert_status AS ENUM ('active', 'acknowledged', 'resolved', 'suppressed');

-- Create alert priority enum
CREATE TYPE public.alert_priority AS ENUM ('low', 'medium', 'high', 'critical');

-- Create alerts table that references existing SLOs and applications
CREATE TABLE public.alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slo_id UUID REFERENCES public.slos(id) ON DELETE CASCADE,
    application_name TEXT NOT NULL, -- Reference application by name
    alert_name TEXT NOT NULL,
    alert_message TEXT NOT NULL,
    alert_status public.alert_status DEFAULT 'active'::public.alert_status,
    alert_priority public.alert_priority DEFAULT 'medium'::public.alert_priority,
    trigger_condition TEXT NOT NULL,
    trigger_threshold NUMERIC NOT NULL,
    current_value NUMERIC,
    error_budget_impact NUMERIC DEFAULT 0,
    assigned_team TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    triggered_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    acknowledged_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    resolved_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    escalation_level INTEGER DEFAULT 1,
    notification_channels TEXT[] DEFAULT '{}',
    tags TEXT[] DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for alerts table
CREATE INDEX idx_alerts_slo_id ON public.alerts(slo_id);
CREATE INDEX idx_alerts_application_name ON public.alerts(application_name);
CREATE INDEX idx_alerts_status ON public.alerts(alert_status);
CREATE INDEX idx_alerts_priority ON public.alerts(alert_priority);
CREATE INDEX idx_alerts_created_at ON public.alerts(created_at);
CREATE INDEX idx_alerts_triggered_at ON public.alerts(triggered_at);
CREATE INDEX idx_alerts_assigned_team ON public.alerts(assigned_team);
CREATE INDEX idx_alerts_created_by ON public.alerts(created_by);

-- Create alert statistics view
CREATE OR REPLACE VIEW public.alert_stats AS
SELECT 
    COUNT(*) as total_alerts,
    COUNT(*) FILTER (WHERE alert_status = 'active') as active_alerts,
    COUNT(*) FILTER (WHERE alert_status = 'acknowledged') as acknowledged_alerts,
    COUNT(*) FILTER (WHERE alert_status = 'resolved') as resolved_alerts,
    COUNT(*) FILTER (WHERE alert_priority = 'critical') as critical_alerts,
    COUNT(*) FILTER (WHERE alert_priority = 'high') as high_alerts,
    COUNT(*) FILTER (WHERE alert_priority = 'medium') as medium_alerts,
    COUNT(*) FILTER (WHERE alert_priority = 'low') as low_alerts,
    COUNT(*) FILTER (WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as alerts_last_24h,
    COUNT(*) FILTER (WHERE triggered_at >= CURRENT_TIMESTAMP - INTERVAL '1 hour') as alerts_last_hour
FROM public.alerts;

-- Function to calculate alert metrics for applications
CREATE OR REPLACE FUNCTION public.get_alert_metrics_for_application(app_name TEXT DEFAULT NULL)
RETURNS TABLE(
    total_alerts BIGINT,
    active_alerts BIGINT,
    triggered_today BIGINT,
    critical_alerts BIGINT,
    avg_resolution_time INTERVAL
) 
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
SELECT 
    COUNT(*) as total_alerts,
    COUNT(*) FILTER (WHERE alert_status = 'active') as active_alerts,
    COUNT(*) FILTER (WHERE DATE(triggered_at) = CURRENT_DATE) as triggered_today,
    COUNT(*) FILTER (WHERE alert_priority = 'critical') as critical_alerts,
    AVG(resolved_at - triggered_at) FILTER (WHERE resolved_at IS NOT NULL) as avg_resolution_time
FROM public.alerts a
WHERE app_name IS NULL OR a.application_name = app_name;
$$;

-- Function to update alert updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_alerts_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

-- Create trigger for alerts updated_at
CREATE TRIGGER alerts_updated_at
    BEFORE UPDATE ON public.alerts
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_alerts_updated_at();

-- Enable RLS for alerts table
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view alerts for SLOs they have access to
CREATE POLICY "users_can_view_accessible_alerts"
ON public.alerts
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.slos s 
        WHERE s.id = alerts.slo_id 
        AND s.user_id = auth.uid()
    )
    OR created_by = auth.uid()
);

-- RLS Policy: Users can create alerts for their own SLOs
CREATE POLICY "users_can_create_alerts_for_own_slos"
ON public.alerts
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.slos s 
        WHERE s.id = alerts.slo_id 
        AND s.user_id = auth.uid()
    )
    AND created_by = auth.uid()
);

-- RLS Policy: Users can update alerts they created or for their SLOs
CREATE POLICY "users_can_update_own_alerts"
ON public.alerts
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.slos s 
        WHERE s.id = alerts.slo_id 
        AND s.user_id = auth.uid()
    )
    OR created_by = auth.uid()
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.slos s 
        WHERE s.id = alerts.slo_id 
        AND s.user_id = auth.uid()
    )
    OR created_by = auth.uid()
);

-- RLS Policy: Users can delete alerts they created or for their SLOs
CREATE POLICY "users_can_delete_own_alerts"
ON public.alerts
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.slos s 
        WHERE s.id = alerts.slo_id 
        AND s.user_id = auth.uid()
    )
    OR created_by = auth.uid()
);

-- Insert sample alert data
DO $$
DECLARE
    existing_user_id UUID;
    existing_slo_id UUID;
    app_name TEXT;
BEGIN
    -- Get existing user and SLO for sample data
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;
    SELECT id, application INTO existing_slo_id, app_name FROM public.slos LIMIT 1;
    
    -- Only insert sample data if we have existing data
    IF existing_user_id IS NOT NULL AND existing_slo_id IS NOT NULL THEN
        INSERT INTO public.alerts (
            slo_id, 
            application_name, 
            alert_name, 
            alert_message, 
            alert_status, 
            alert_priority,
            trigger_condition,
            trigger_threshold,
            current_value,
            error_budget_impact,
            assigned_team,
            created_by,
            triggered_at
        ) VALUES
        (
            existing_slo_id,
            app_name,
            'SLO Availability Below Target',
            'Service availability has dropped below the defined SLO target of 99.9%',
            'active'::public.alert_status,
            'high'::public.alert_priority,
            'availability < target_percentage',
            99.9,
            98.5,
            15.2,
            'backend-team',
            existing_user_id,
            CURRENT_TIMESTAMP - INTERVAL '2 hours'
        ),
        (
            existing_slo_id,
            app_name,
            'Error Budget Exhaustion Warning',
            'Error budget consumption is at 80% for this SLO',
            'acknowledged'::public.alert_status,
            'medium'::public.alert_priority,
            'error_budget_consumed > 80%',
            80.0,
            85.3,
            20.0,
            'sre-team',
            existing_user_id,
            CURRENT_TIMESTAMP - INTERVAL '6 hours'
        ),
        (
            existing_slo_id,
            app_name,
            'Response Time Degradation',
            'API response time has exceeded acceptable thresholds',
            'resolved'::public.alert_status,
            'critical'::public.alert_priority,
            'response_time > threshold',
            200.0,
            450.0,
            30.5,
            'backend-team',
            existing_user_id,
            CURRENT_TIMESTAMP - INTERVAL '12 hours'
        ),
        (
            existing_slo_id,
            app_name,
            'Service Degradation Alert',
            'Multiple indicators showing service performance issues',
            'active'::public.alert_status,
            'high'::public.alert_priority,
            'composite_score < target',
            95.0,
            87.2,
            25.0,
            'devops-team',
            existing_user_id,
            CURRENT_TIMESTAMP - INTERVAL '1 hour'
        );
        
        -- Update some alerts with acknowledgment and resolution details
        UPDATE public.alerts 
        SET 
            acknowledged_at = triggered_at + INTERVAL '30 minutes',
            acknowledged_by = existing_user_id
        WHERE alert_status = 'acknowledged';
        
        UPDATE public.alerts 
        SET 
            resolved_at = triggered_at + INTERVAL '4 hours',
            resolved_by = existing_user_id
        WHERE alert_status = 'resolved';
        
    END IF;
END $$;