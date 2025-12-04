-- Location: supabase/migrations/20251119224608_replace_service_name_with_slo_category.sql
-- Schema Analysis: Modifying existing slos table
-- Integration Type: MODIFICATIVE - Replacing service_name column with slo_category
-- Dependencies: public.slos table

-- Step 1: Create ENUM type for golden signals
CREATE TYPE public.slo_category AS ENUM ('Latency', 'ErrorRate', 'Throughput', 'Saturation');

-- Step 2: Add new slo_category column with default value
ALTER TABLE public.slos
ADD COLUMN slo_category public.slo_category DEFAULT 'Latency'::public.slo_category;

-- Step 3: Drop the existing index on service_name
DROP INDEX IF EXISTS public.idx_slos_service_name;

-- Step 4: Remove the service_name column
ALTER TABLE public.slos
DROP COLUMN IF EXISTS service_name;

-- Step 5: Create index for the new slo_category column
CREATE INDEX idx_slos_category ON public.slos(slo_category);

-- Step 6: Update existing records with appropriate categories based on SLO name patterns
-- This is a best-effort categorization based on common naming patterns
DO $$
BEGIN
    -- Categorize based on SLO name patterns
    UPDATE public.slos
    SET slo_category = CASE
        WHEN name ILIKE '%latency%' OR name ILIKE '%response%' OR name ILIKE '%time%' THEN 'Latency'::public.slo_category
        WHEN name ILIKE '%error%' OR name ILIKE '%failure%' THEN 'ErrorRate'::public.slo_category
        WHEN name ILIKE '%throughput%' OR name ILIKE '%requests%' OR name ILIKE '%qps%' THEN 'Throughput'::public.slo_category
        WHEN name ILIKE '%saturation%' OR name ILIKE '%capacity%' OR name ILIKE '%utilization%' THEN 'Saturation'::public.slo_category
        ELSE 'Latency'::public.slo_category  -- Default fallback
    END
    WHERE slo_category = 'Latency'::public.slo_category;  -- Only update records that still have default value
    
    RAISE NOTICE 'Updated existing SLO records with appropriate golden signal categories';
END $$;

-- Step 7: Add comment to document the golden signals
COMMENT ON COLUMN public.slos.slo_category IS 'Golden Signal category for SLO: Latency, ErrorRate, Throughput, or Saturation';