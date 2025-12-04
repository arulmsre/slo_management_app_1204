-- Location: supabase/migrations/20250112031046_enforce_slo_sli_relationship_constraints.sql
-- Schema Analysis: SLO and SLI tables exist with relationship, need constraint enforcement
-- Integration Type: enhancement  
-- Dependencies: public.slos, public.slis

-- Constraint function to validate SLO-SLI relationship
CREATE OR REPLACE FUNCTION public.validate_slo_sli_constraint()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $trigger_func$
DECLARE
    sli_count INTEGER;
    slo_type_value TEXT;
BEGIN
    -- Get the SLO type and current SLI count
    SELECT slo_type INTO slo_type_value 
    FROM public.slos 
    WHERE id = COALESCE(NEW.slo_id, OLD.slo_id);
    
    -- Count current SLIs for this SLO
    SELECT COUNT(*) INTO sli_count 
    FROM public.slis 
    WHERE slo_id = COALESCE(NEW.slo_id, OLD.slo_id);
    
    -- For INSERT operations, increment count
    IF TG_OP = 'INSERT' THEN
        sli_count := sli_count + 1;
    END IF;
    
    -- For DELETE operations, decrement count  
    IF TG_OP = 'DELETE' THEN
        sli_count := sli_count - 1;
    END IF;
    
    -- Validate constraints based on SLO type
    IF slo_type_value = 'simple' THEN
        IF sli_count > 1 THEN
            RAISE EXCEPTION 'Simple SLOs can have at most 1 SLI. Current count would be: %', sli_count
                USING ERRCODE = '23514',
                      HINT = 'Simple SLOs require exactly one Service Level Indicator for straightforward monitoring.';
        END IF;
        
        IF sli_count = 0 AND TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'Simple SLOs must have exactly 1 SLI. Cannot delete the last SLI.'
                USING ERRCODE = '23514',
                      HINT = 'Create another SLI before deleting this one, or change SLO type to composite.';
        END IF;
        
    ELSIF slo_type_value = 'composite' THEN
        IF sli_count < 1 AND TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'Composite SLOs must have at least 1 SLI. Cannot delete the last SLI.'
                USING ERRCODE = '23514',
                      HINT = 'Composite SLOs require multiple indicators for comprehensive monitoring.';
        END IF;
    END IF;
    
    -- Return appropriate record based on operation
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$trigger_func$;

-- Create triggers on SLIs table to enforce constraints
DROP TRIGGER IF EXISTS validate_sli_constraints_on_insert ON public.slis;
CREATE TRIGGER validate_sli_constraints_on_insert
    BEFORE INSERT ON public.slis
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_slo_sli_constraint();

DROP TRIGGER IF EXISTS validate_sli_constraints_on_delete ON public.slis;
CREATE TRIGGER validate_sli_constraints_on_delete
    BEFORE DELETE ON public.slis
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_slo_sli_constraint();

-- Constraint function to validate when changing SLO type
CREATE OR REPLACE FUNCTION public.validate_slo_type_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $type_trigger_func$
DECLARE
    sli_count INTEGER;
BEGIN
    -- Only validate if slo_type is being changed
    IF OLD.slo_type IS DISTINCT FROM NEW.slo_type THEN
        -- Count current SLIs for this SLO
        SELECT COUNT(*) INTO sli_count 
        FROM public.slis 
        WHERE slo_id = NEW.id;
        
        -- Validate constraints based on new SLO type
        IF NEW.slo_type = 'simple' THEN
            IF sli_count > 1 THEN
                RAISE EXCEPTION 'Cannot change to Simple SLO: currently has % SLIs, but Simple SLOs can have at most 1 SLI', sli_count
                    USING ERRCODE = '23514',
                          HINT = 'Remove extra SLIs before changing to Simple type, or keep as Composite SLO.';
            END IF;
            
            IF sli_count = 0 THEN
                RAISE EXCEPTION 'Cannot change to Simple SLO: no SLIs defined. Simple SLOs require exactly 1 SLI.'
                    USING ERRCODE = '23514',
                          HINT = 'Add exactly one SLI before changing to Simple type.';
            END IF;
            
        ELSIF NEW.slo_type = 'composite' THEN
            IF sli_count = 0 THEN
                RAISE EXCEPTION 'Cannot change to Composite SLO: no SLIs defined. Composite SLOs require at least 1 SLI.'
                    USING ERRCODE = '23514',
                          HINT = 'Add at least one SLI before changing to Composite type.';
            END IF;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$type_trigger_func$;

-- Create trigger on SLOs table to validate type changes
DROP TRIGGER IF EXISTS validate_slo_type_constraints ON public.slos;
CREATE TRIGGER validate_slo_type_constraints
    BEFORE UPDATE ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_slo_type_change();

-- Helper function to check SLO-SLI relationship compliance
CREATE OR REPLACE FUNCTION public.check_slo_sli_compliance(slo_uuid UUID DEFAULT NULL)
RETURNS TABLE(
    slo_id UUID,
    slo_name TEXT,
    slo_type TEXT,
    sli_count INTEGER,
    is_compliant BOOLEAN,
    issue_description TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $compliance_func$
BEGIN
    RETURN QUERY
    SELECT 
        s.id as slo_id,
        s.name as slo_name,
        s.slo_type::TEXT as slo_type,
        COALESCE(sli_counts.count, 0)::INTEGER as sli_count,
        CASE 
            WHEN s.slo_type = 'simple' THEN COALESCE(sli_counts.count, 0) = 1
            WHEN s.slo_type = 'composite' THEN COALESCE(sli_counts.count, 0) >= 1
            ELSE false
        END as is_compliant,
        CASE 
            WHEN s.slo_type = 'simple' AND COALESCE(sli_counts.count, 0) = 0 THEN 'Simple SLO missing required SLI'
            WHEN s.slo_type = 'simple' AND COALESCE(sli_counts.count, 0) > 1 THEN 'Simple SLO has too many SLIs (should have exactly 1)'
            WHEN s.slo_type = 'composite' AND COALESCE(sli_counts.count, 0) = 0 THEN 'Composite SLO missing required SLIs'
            WHEN s.slo_type = 'composite' AND COALESCE(sli_counts.count, 0) = 1 THEN 'Composite SLO should have multiple SLIs for comprehensive monitoring'
            ELSE 'Compliant'
        END as issue_description
    FROM public.slos s
    LEFT JOIN (
        SELECT slo_id, COUNT(*) as count
        FROM public.slis
        GROUP BY slo_id
    ) sli_counts ON s.id = sli_counts.slo_id
    WHERE (slo_uuid IS NULL OR s.id = slo_uuid)
    ORDER BY s.created_at DESC;
END;
$compliance_func$;

-- Create index for efficient SLI counting by SLO
CREATE INDEX IF NOT EXISTS idx_slis_slo_id_count ON public.slis(slo_id);

-- Notification message for existing data
DO $$
BEGIN
    RAISE NOTICE '✅ SLO-SLI relationship constraints have been implemented successfully!';
    RAISE NOTICE '📋 Constraint Rules:';
    RAISE NOTICE '   • Simple SLOs: Must have exactly 1 SLI';
    RAISE NOTICE '   • Composite SLOs: Must have at least 1 SLI (recommended: multiple SLIs)';
    RAISE NOTICE '🔍 Use SELECT * FROM public.check_slo_sli_compliance() to verify existing data compliance';
    RAISE NOTICE '⚠️  Existing non-compliant SLOs will need manual adjustment to meet the new constraints';
END $$;