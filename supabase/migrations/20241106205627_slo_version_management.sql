-- ============================================
-- Migration: SLO Version Management Enhancement
-- Description: Adds auto-incrementing version functionality for SLO updates
-- Dependencies: Existing slos and slis tables from previous migration
-- ============================================

-- 1. CREATE VERSION MANAGEMENT FUNCTION
CREATE OR REPLACE FUNCTION public.increment_slo_version()
RETURNS TRIGGER AS $$
DECLARE
    current_version TEXT;
    version_number INTEGER;
    new_version TEXT;
BEGIN
    -- Get the current version from the OLD record
    current_version := OLD.version;
    
    -- Extract version number (handle formats: v1.0, v1.1, v2.0, etc.)
    IF current_version ~ '^v\d+\.\d+$' THEN
        -- Extract the major version number (e.g., "v1.0" -> 1)
        version_number := CAST(substring(current_version from 'v(\d+)\.') AS INTEGER);
        -- Increment version number
        version_number := version_number + 1;
        -- Create new version string
        new_version := 'v' || version_number || '.0';
    ELSE
        -- Fallback for unexpected version formats
        new_version := 'v1.0';
    END IF;
    
    -- Set the new version in the NEW record
    NEW.version := new_version;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. CREATE TRIGGER FOR AUTO VERSION INCREMENT
DROP TRIGGER IF EXISTS slo_version_increment ON public.slos;

CREATE TRIGGER slo_version_increment
    BEFORE UPDATE ON public.slos
    FOR EACH ROW
    WHEN (OLD.* IS DISTINCT FROM NEW.*)  -- Only trigger when actual changes occur
    EXECUTE FUNCTION public.increment_slo_version();

-- 3. ADD VERSION HISTORY TRACKING TABLE
CREATE TABLE IF NOT EXISTS public.slo_version_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slo_id UUID NOT NULL REFERENCES public.slos(id) ON DELETE CASCADE,
    version TEXT NOT NULL,
    changes_summary TEXT,
    changed_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    slo_data JSONB NOT NULL -- Store full SLO state at this version
);

-- 4. CREATE INDEX FOR VERSION HISTORY
CREATE INDEX idx_slo_version_history_slo_id ON public.slo_version_history(slo_id);
CREATE INDEX idx_slo_version_history_version ON public.slo_version_history(version);
CREATE INDEX idx_slo_version_history_created_at ON public.slo_version_history(created_at DESC);

-- 5. ENABLE RLS ON VERSION HISTORY
ALTER TABLE public.slo_version_history ENABLE ROW LEVEL SECURITY;

-- 6. CREATE RLS POLICIES FOR VERSION HISTORY
CREATE POLICY "users_view_own_slo_version_history" 
ON public.slo_version_history 
FOR SELECT 
TO authenticated 
USING (EXISTS (
    SELECT 1 FROM public.slos 
    WHERE public.slos.id = public.slo_version_history.slo_id 
    AND public.slos.user_id = auth.uid()
));

CREATE POLICY "users_insert_own_slo_version_history" 
ON public.slo_version_history 
FOR INSERT 
TO authenticated 
WITH CHECK (changed_by = auth.uid());

-- 7. CREATE FUNCTION TO SAVE VERSION HISTORY
CREATE OR REPLACE FUNCTION public.save_slo_version_history()
RETURNS TRIGGER AS $$
BEGIN
    -- Only save history if this is an UPDATE (not INSERT)
    IF TG_OP = 'UPDATE' THEN
        -- Insert version history record
        INSERT INTO public.slo_version_history (
            slo_id,
            version,
            changes_summary,
            changed_by,
            slo_data
        ) VALUES (
            NEW.id,
            NEW.version,
            'SLO updated via application',
            NEW.user_id,
            row_to_json(NEW)::jsonb
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. CREATE TRIGGER FOR VERSION HISTORY TRACKING
DROP TRIGGER IF EXISTS slo_version_history_tracker ON public.slos;

CREATE TRIGGER slo_version_history_tracker
    AFTER UPDATE ON public.slos
    FOR EACH ROW
    EXECUTE FUNCTION public.save_slo_version_history();

-- 9. ENSURE EXISTING SLOs HAVE PROPER VERSION FORMAT
DO $$
BEGIN
    -- Update any SLOs that don't have proper version format
    UPDATE public.slos 
    SET version = 'v1.0' 
    WHERE version IS NULL 
       OR version = '' 
       OR version !~ '^v\d+\.\d+$';
    
    RAISE NOTICE 'Version management system initialized successfully';
    RAISE NOTICE 'Auto-increment versioning: Enabled';
    RAISE NOTICE 'Version history tracking: Enabled';
END $$;