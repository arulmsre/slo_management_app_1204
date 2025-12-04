-- Location: supabase/migrations/20241107190621_applications_management_module.sql
-- Schema Analysis: Existing SLO management system with applications as text field
-- Integration Type: Addition - Add applications table and enhance application management
-- Dependencies: user_profiles, slos tables (references existing schema)

-- Create applications table for proper application management
CREATE TABLE public.applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    display_name TEXT NOT NULL,
    description TEXT,
    owner_id UUID REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    team_members TEXT[] DEFAULT '{}',
    technology_stack TEXT[] DEFAULT '{}',
    environment TEXT DEFAULT 'production',
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Essential indexes for applications
CREATE INDEX idx_applications_owner_id ON public.applications(owner_id);
CREATE INDEX idx_applications_name ON public.applications(name);
CREATE INDEX idx_applications_status ON public.applications(status);
CREATE UNIQUE INDEX idx_applications_name_owner ON public.applications(name, owner_id);

-- Enable RLS for applications
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- RLS Policy for applications - Pattern 2: Simple User Ownership
CREATE POLICY "users_manage_own_applications"
ON public.applications
FOR ALL
TO authenticated
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

-- Function for automatic updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_applications_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

-- Trigger for updated_at
CREATE TRIGGER applications_updated_at
    BEFORE UPDATE ON public.applications
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_applications_updated_at();

-- Mock data for existing users
DO $$
DECLARE
    existing_user_id UUID;
    app1_id UUID := gen_random_uuid();
    app2_id UUID := gen_random_uuid();
    app3_id UUID := gen_random_uuid();
    app4_id UUID := gen_random_uuid();
BEGIN
    -- Get existing user ID from user_profiles (assume auth already exists)
    SELECT id INTO existing_user_id FROM public.user_profiles LIMIT 1;
    
    -- Create sample applications using existing user (if available)
    IF existing_user_id IS NOT NULL THEN
        INSERT INTO public.applications (id, name, display_name, description, owner_id, team_members, technology_stack, environment, status)
        VALUES
            (app1_id, 'petclinic', 'Pet Clinic System', 'Spring Boot pet clinic application for managing veterinary appointments', existing_user_id, ARRAY['backend-team', 'devops-team'], ARRAY['Java', 'Spring Boot', 'MySQL'], 'production', 'active'),
            (app2_id, 'user-service', 'User Management Service', 'Microservice handling user authentication and profile management', existing_user_id, ARRAY['backend-team', 'security-team'], ARRAY['Node.js', 'Express', 'PostgreSQL'], 'production', 'active'),
            (app3_id, 'payment-gateway', 'Payment Processing Gateway', 'Secure payment processing and transaction management system', existing_user_id, ARRAY['payment-team', 'security-team'], ARRAY['Java', 'Spring Security', 'Redis'], 'production', 'active'),
            (app4_id, 'ecommerce-platform', 'E-commerce Platform', 'Full-stack e-commerce solution with inventory management', existing_user_id, ARRAY['frontend-team', 'backend-team'], ARRAY['React', 'Node.js', 'MongoDB'], 'staging', 'active');
            
        -- Update existing SLOs to reference proper application names
        UPDATE public.slos 
        SET application = 'petclinic' 
        WHERE application LIKE '%petclinic%' OR application LIKE '%pet%clinic%';
        
        UPDATE public.slos 
        SET application = 'user-service' 
        WHERE application LIKE '%user%service%' OR application LIKE '%user-service%';
        
        UPDATE public.slos 
        SET application = 'payment-gateway' 
        WHERE application LIKE '%payment%gateway%' OR application LIKE '%payment-gateway%';
        
        UPDATE public.slos 
        SET application = 'ecommerce-platform' 
        WHERE application LIKE '%ecommerce%platform%' OR application LIKE '%ecommerce-platform%';

    ELSE
        RAISE NOTICE 'No existing users found. Run auth migration first or create users manually to populate applications.';
    END IF;
END $$;