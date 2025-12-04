-- Location: supabase/migrations/20250118222600_fix_function_parameter_error.sql
-- Schema Analysis: Existing schema with query execution functions that have parameter name conflicts
-- Integration Type: Function parameter fix to resolve PostgreSQL "cannot change name of input parameter" error
-- Dependencies: dummy_application_logs table, existing query execution service

-- =====================================================
-- FIX FUNCTION PARAMETER NAME CONFLICTS
-- =====================================================
-- Problem: PostgreSQL cannot change parameter names with CREATE OR REPLACE FUNCTION
-- Solution: DROP and recreate function with correct parameter name
-- Error: "cannot change name of input parameter "row_limit""
-- Fix: Use consistent parameter naming throughout the codebase

-- DROP existing function with old parameter name first
DROP FUNCTION IF EXISTS public.get_sample_application_logs(INTEGER);

-- Recreate function with consistent parameter naming
CREATE OR REPLACE FUNCTION public.get_sample_application_logs(sample_limit INTEGER DEFAULT 5)
RETURNS TABLE(
    sample_result JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result_record RECORD;
    results_array JSONB := '[]'::JSONB;
BEGIN
    -- Validate sample_limit parameter
    IF sample_limit <= 0 OR sample_limit > 100 THEN
        sample_limit := 5;
    END IF;
    
    -- Direct table query without dynamic SQL to avoid Supabase restrictions
    FOR result_record IN 
        SELECT 
            "Timestamp", 
            "RequestURL", 
            "ServiceName", 
            "ResponseCode", 
            "DurationMs", 
            "ApplicationName"
        FROM public.dummy_application_logs 
        ORDER BY "Timestamp" DESC 
        LIMIT sample_limit
    LOOP
        results_array := results_array || to_jsonb(result_record);
    END LOOP;
    
    -- Return the sample data as JSONB array
    RETURN QUERY SELECT results_array;
END;
$$;

-- Add proper function documentation
COMMENT ON FUNCTION public.get_sample_application_logs(INTEGER) IS 
'Retrieves sample application logs without dynamic SQL execution. Fixed parameter naming to resolve PostgreSQL conflicts.';

-- =====================================================
-- VERIFICATION TEST
-- =====================================================

-- Test the corrected function to ensure it works properly
DO $$
DECLARE
    test_result JSONB;
    result_count INTEGER;
BEGIN
    -- Test with default parameter
    SELECT sample_result INTO test_result
    FROM public.get_sample_application_logs();
    
    -- Count returned results
    result_count := jsonb_array_length(test_result);
    
    -- Log test results
    RAISE NOTICE 'Function test completed. Sample data rows returned: %', result_count;
    
    -- Test with custom limit
    SELECT sample_result INTO test_result
    FROM public.get_sample_application_logs(3);
    
    result_count := jsonb_array_length(test_result);
    RAISE NOTICE 'Custom limit test completed. Expected: 3, Actual: %', result_count;
    
    RAISE NOTICE 'Function parameter fix applied successfully';
END $$;