-- Location: supabase/migrations/20250114183100_add_slo_alert_automation.sql
-- Schema Analysis: Building on existing slos and alerts tables
-- Integration Type: Enhancement - Adding automatic alert creation functionality
-- Dependencies: public.slos, public.alerts, public.user_profiles

-- ===================================================================
-- SLO ALERT AUTOMATION SYSTEM
-- ===================================================================

-- 1. Function to create alerts when SLO thresholds are breached
CREATE OR REPLACE FUNCTION public.create_slo_threshold_alert(
    slo_uuid UUID,
    alert_type TEXT, -- 'warning' or 'critical'
    current_value NUMERIC,
    threshold_value NUMERIC
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    slo_record RECORD;
    alert_id UUID;
    alert_message TEXT;
    alert_priority public.alert_priority;
BEGIN
    -- Get SLO details
    SELECT * INTO slo_record FROM public.slos WHERE id = slo_uuid;
    
    IF NOT FOUND OR slo_record.alerting_enabled = FALSE THEN
        RETURN NULL;
    END IF;

    -- Determine alert priority and construct message
    IF alert_type = 'critical' THEN
        alert_priority := 'critical'::public.alert_priority;
        alert_message := format(
            'CRITICAL: SLO "%s" is performing at %.2f%% (below target of %.2f%%). Immediate attention required!',
            slo_record.name,
            current_value,
            threshold_value
        );
    ELSE
        alert_priority := COALESCE(slo_record.alert_severity::public.alert_priority, 'medium'::public.alert_priority);
        alert_message := format(
            'WARNING: SLO "%s" is performing at %.2f%% (below warning threshold of %.2f%%). Performance degradation detected.',
            slo_record.name,
            current_value,
            threshold_value
        );
    END IF;

    -- Use custom alert message if provided
    IF slo_record.custom_alert_message IS NOT NULL AND slo_record.custom_alert_message != '' THEN
        alert_message := slo_record.custom_alert_message;
    END IF;

    -- Generate unique alert ID
    alert_id := gen_random_uuid();

    -- Create alert record
    INSERT INTO public.alerts (
        id,
        slo_id,
        alert_name,
        alert_message,
        alert_priority,
        alert_status,
        application_name,
        trigger_condition,
        trigger_threshold,
        current_value,
        error_budget_impact,
        escalation_level,
        notification_channels,
        created_by,
        triggered_at,
        tags,
        metadata
    ) VALUES (
        alert_id,
        slo_uuid,
        format('SLO Threshold Breach: %s', slo_record.name),
        alert_message,
        alert_priority,
        'active'::public.alert_status,
        slo_record.application,
        format('%s_threshold_breach', alert_type),
        threshold_value,
        current_value,
        CASE 
            WHEN alert_type = 'critical' THEN GREATEST(threshold_value - current_value, 0)
            ELSE GREATEST((threshold_value - current_value) * 0.5, 0)
        END,
        CASE WHEN alert_type = 'critical' THEN 2 ELSE 1 END,
        COALESCE(slo_record.alert_channels, ARRAY[]::TEXT[]),
        slo_record.user_id,
        CURRENT_TIMESTAMP,
        ARRAY[alert_type, 'slo_breach', slo_record.application]::TEXT[],
        jsonb_build_object(
            'slo_name', slo_record.name,
            'slo_type', slo_record.slo_type,
            'metric_source', slo_record.metric_source,
            'evaluation_window', slo_record.evaluation_window,
            'alert_recipients', slo_record.alert_recipients,
            'burn_rate_alerting', slo_record.burn_rate_alerting
        )
    );

    RETURN alert_id;

EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't fail the main operation
        RAISE NOTICE 'Failed to create SLO alert: %', SQLERRM;
        RETURN NULL;
END;
$$;

-- 2. Function to automatically create alerts based on SLO status changes
CREATE OR REPLACE FUNCTION public.handle_slo_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    warning_alert_id UUID;
    critical_alert_id UUID;
BEGIN
    -- Skip if alerting is not enabled
    IF NEW.alerting_enabled = FALSE THEN
        RETURN NEW;
    END IF;

    -- Only process if current_percentage or slo_health_status changed
    IF OLD.current_percentage IS NOT DISTINCT FROM NEW.current_percentage 
       AND OLD.slo_health_status IS NOT DISTINCT FROM NEW.slo_health_status THEN
        RETURN NEW;
    END IF;

    -- Create warning alert if performance drops below warning threshold
    IF NEW.current_percentage IS NOT NULL 
       AND NEW.warning_percentage IS NOT NULL
       AND NEW.current_percentage < NEW.warning_percentage THEN
        
        -- Check if warning alert already exists for this condition
        IF NOT EXISTS (
            SELECT 1 FROM public.alerts 
            WHERE slo_id = NEW.id 
            AND alert_status = 'active'
            AND trigger_condition = 'warning_threshold_breach'
            AND ABS(trigger_threshold - NEW.warning_percentage) < 0.01
        ) THEN
            warning_alert_id := public.create_slo_threshold_alert(
                NEW.id, 
                'warning', 
                NEW.current_percentage, 
                NEW.warning_percentage
            );
        END IF;
    END IF;

    -- Create critical alert if performance drops below target threshold  
    IF NEW.current_percentage IS NOT NULL 
       AND NEW.target_percentage IS NOT NULL
       AND NEW.current_percentage < NEW.target_percentage THEN
        
        -- Check if critical alert already exists for this condition
        IF NOT EXISTS (
            SELECT 1 FROM public.alerts 
            WHERE slo_id = NEW.id 
            AND alert_status = 'active'
            AND trigger_condition = 'critical_threshold_breach'
            AND ABS(trigger_threshold - NEW.target_percentage) < 0.01
        ) THEN
            critical_alert_id := public.create_slo_threshold_alert(
                NEW.id, 
                'critical', 
                NEW.current_percentage, 
                NEW.target_percentage
            );
        END IF;
    END IF;

    -- Auto-resolve alerts if SLO performance improves
    IF NEW.current_percentage IS NOT NULL 
       AND NEW.warning_percentage IS NOT NULL
       AND NEW.current_percentage >= NEW.warning_percentage THEN
        
        UPDATE public.alerts 
        SET 
            alert_status = 'resolved'::public.alert_status,
            resolved_at = CURRENT_TIMESTAMP,
            resolved_by = NEW.user_id,
            updated_at = CURRENT_TIMESTAMP
        WHERE slo_id = NEW.id 
        AND alert_status = 'active'
        AND trigger_condition IN ('warning_threshold_breach', 'critical_threshold_breach');
    END IF;

    RETURN NEW;

EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't fail the main SLO update
        RAISE NOTICE 'SLO alert trigger failed: %', SQLERRM;
        RETURN NEW;
END;
$$;

-- 3. Trigger to automatically handle SLO status changes
DROP TRIGGER IF EXISTS slo_alert_automation_trigger ON public.slos;

CREATE TRIGGER slo_alert_automation_trigger
    AFTER UPDATE ON public.slos
    FOR EACH ROW
    WHEN (OLD IS DISTINCT FROM NEW)
    EXECUTE FUNCTION public.handle_slo_status_change();

-- 4. Function to create initial alerts for newly enabled SLOs  
CREATE OR REPLACE FUNCTION public.create_initial_slo_alerts(slo_uuid UUID)
RETURNS TEXT[]
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    slo_record RECORD;
    alert_ids TEXT[] := ARRAY[]::TEXT[];
    warning_alert_id UUID;
    critical_alert_id UUID;
BEGIN
    -- Get SLO details
    SELECT * INTO slo_record FROM public.slos WHERE id = slo_uuid;
    
    IF NOT FOUND OR slo_record.alerting_enabled = FALSE THEN
        RETURN ARRAY['No alerts created - SLO not found or alerting disabled']::TEXT[];
    END IF;

    -- Force SLO status calculation if not already done
    PERFORM public.update_slo_current_status(slo_uuid);
    
    -- Refresh SLO record after status update
    SELECT * INTO slo_record FROM public.slos WHERE id = slo_uuid;

    -- Create warning alert if current performance is below warning threshold
    IF slo_record.current_percentage IS NOT NULL 
       AND slo_record.warning_percentage IS NOT NULL
       AND slo_record.current_percentage < slo_record.warning_percentage THEN
        
        warning_alert_id := public.create_slo_threshold_alert(
            slo_uuid, 
            'warning', 
            slo_record.current_percentage, 
            slo_record.warning_percentage
        );
        
        IF warning_alert_id IS NOT NULL THEN
            alert_ids := alert_ids || warning_alert_id::TEXT;
        END IF;
    END IF;

    -- Create critical alert if current performance is below target threshold
    IF slo_record.current_percentage IS NOT NULL 
       AND slo_record.target_percentage IS NOT NULL
       AND slo_record.current_percentage < slo_record.target_percentage THEN
        
        critical_alert_id := public.create_slo_threshold_alert(
            slo_uuid, 
            'critical', 
            slo_record.current_percentage, 
            slo_record.target_percentage
        );
        
        IF critical_alert_id IS NOT NULL THEN
            alert_ids := alert_ids || critical_alert_id::TEXT;
        END IF;
    END IF;

    -- Return summary
    IF array_length(alert_ids, 1) > 0 THEN
        RETURN ARRAY[format('Created %s alerts for SLO: %s', array_length(alert_ids, 1), slo_record.name)] || alert_ids;
    ELSE
        RETURN ARRAY[format('No alerts needed - SLO "%s" is performing within thresholds', slo_record.name)]::TEXT[];
    END IF;

EXCEPTION
    WHEN OTHERS THEN
        RETURN ARRAY[format('Error creating initial alerts: %s', SQLERRM)]::TEXT[];
END;
$$;

-- 5. Function to create alerts for all existing SLOs with alerting enabled
CREATE OR REPLACE FUNCTION public.initialize_all_slo_alerts()
RETURNS TABLE(slo_name TEXT, slo_id UUID, alerts_created TEXT[])
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    slo_rec RECORD;
BEGIN
    -- Process all SLOs with alerting enabled
    FOR slo_rec IN 
        SELECT id, name FROM public.slos 
        WHERE alerting_enabled = TRUE 
        AND status = 'active'
        ORDER BY created_at
    LOOP
        slo_name := slo_rec.name;
        slo_id := slo_rec.id;
        alerts_created := public.create_initial_slo_alerts(slo_rec.id);
        
        RETURN NEXT;
    END LOOP;
END;
$$;

-- 6. Create alerts for existing SLOs (run once during migration)
DO $$
DECLARE
    result_count INTEGER := 0;
    alert_result RECORD;
BEGIN
    -- Initialize alerts for all existing SLOs with alerting enabled
    FOR alert_result IN SELECT * FROM public.initialize_all_slo_alerts()
    LOOP
        result_count := result_count + 1;
        RAISE NOTICE 'SLO: % - %', alert_result.slo_name, alert_result.alerts_created[1];
    END LOOP;
    
    RAISE NOTICE 'Alert initialization completed. Processed % SLO(s) with alerting enabled.', result_count;
END $$;