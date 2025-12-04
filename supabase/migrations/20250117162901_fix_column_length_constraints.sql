-- Fix column length constraints that may be causing SLO creation failures
-- This migration addresses the "value too long for type character varying(50)" error

-- Check and fix any implicit character varying constraints
-- Since the error mentions character varying(50), we need to ensure all text fields can handle longer values

-- Update any columns that might have implicit length constraints
ALTER TABLE slos ALTER COLUMN name TYPE text;
ALTER TABLE slos ALTER COLUMN description TYPE text;
ALTER TABLE slos ALTER COLUMN application TYPE text;
ALTER TABLE slos ALTER COLUMN author TYPE text;
ALTER TABLE slos ALTER COLUMN metric_query TYPE text;
ALTER TABLE slos ALTER COLUMN evaluation_window TYPE text;
ALTER TABLE slos ALTER COLUMN qualifier TYPE text;
ALTER TABLE slos ALTER COLUMN sli_url TYPE text;
ALTER TABLE slos ALTER COLUMN slo_health_status TYPE text;
ALTER TABLE slos ALTER COLUMN timezone TYPE text;
ALTER TABLE slos ALTER COLUMN version TYPE text;

-- Also check SLIs table for similar issues
ALTER TABLE slis ALTER COLUMN name TYPE text;
ALTER TABLE slis ALTER COLUMN service TYPE text;
ALTER TABLE slis ALTER COLUMN sli_url TYPE text;
ALTER TABLE slis ALTER COLUMN api_endpoint TYPE text;

-- Add helpful comments
COMMENT ON COLUMN slos.name IS 'SLO name - unlimited length text field';
COMMENT ON COLUMN slos.description IS 'SLO description - unlimited length text field';
COMMENT ON COLUMN slos.application IS 'Application identifier - unlimited length text field';
COMMENT ON COLUMN slos.metric_query IS 'Metric query - unlimited length text field for complex queries';

-- Log the successful migration
DO $$
BEGIN
    RAISE NOTICE 'Successfully removed column length constraints for SLO creation';
END $$;