-- Location: supabase/migrations/20250117161629_fix_protocol_type_enum_add_internal.sql
-- Schema Analysis: telemetry_data_sources table exists with protocol column using protocol_type enum
-- Integration Type: modificative - extending existing enum type
-- Dependencies: protocol_type enum, telemetry_data_sources table

-- Fix protocol_type enum by adding 'internal' as a valid value
-- This resolves the error: invalid input value for enum protocol_type: "internal"

-- Add 'internal' to the existing protocol_type enum
ALTER TYPE public.protocol_type ADD VALUE 'internal';

-- Add comment for documentation
COMMENT ON TYPE public.protocol_type IS 'Protocol types: http, grpc, tcp, udp, websocket, internal';

-- Log the fix in the activity
DO $$
BEGIN
    RAISE NOTICE 'Fixed protocol_type enum by adding internal value';
    RAISE NOTICE 'Available protocol types: http, grpc, tcp, udp, websocket, internal';
END $$;