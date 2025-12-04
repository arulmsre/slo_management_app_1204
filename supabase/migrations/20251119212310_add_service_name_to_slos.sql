-- Migration: Add service_name column to slos table
-- Description: Adds service_name field to store the actual service name separate from application name
-- Date: 2025-11-19 21:23:10

-- Add service_name column to slos table
ALTER TABLE public.slos 
ADD COLUMN IF NOT EXISTS service_name TEXT;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_slos_service_name 
ON public.slos USING btree (service_name);

-- Add comment for documentation
COMMENT ON COLUMN public.slos.service_name IS 'Service name associated with this SLO (e.g., order-service, checkout-service)';

-- Update existing SLOs with service names from dummy_application_logs
-- This query finds the most common service for each application
UPDATE public.slos s
SET service_name = (
  SELECT dal."ServiceName"
  FROM public.dummy_application_logs dal
  WHERE dal."ApplicationName" = s.application
  GROUP BY dal."ServiceName"
  ORDER BY COUNT(*) DESC
  LIMIT 1
)
WHERE s.service_name IS NULL AND s.application IS NOT NULL;

-- Log migration completion
DO $$
BEGIN
  RAISE NOTICE 'Migration completed: Added service_name column to slos table';
END $$;