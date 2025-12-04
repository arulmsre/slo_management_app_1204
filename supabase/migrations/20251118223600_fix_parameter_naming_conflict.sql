-- Migration to fix parameter naming conflict in validate_slo_query_syntax function
-- Schema Analysis: Fixing parameter name collision between function parameter and return column
-- Integration Type: Bug fix for existing query validation functionality
-- Dependencies: Existing tables (slos, slis, dummy_application_logs)

-- Drop the existing function with the parameter naming conflict
DROP FUNCTION IF EXISTS public.validate_slo_query_syntax(TEXT, JSONB);

-- Create the corrected validate_slo_query_syntax function with renamed parameter
CREATE OR REPLACE FUNCTION public.validate_slo_query_syntax(
    query_text TEXT,
    sli_input_context JSONB DEFAULT NULL
)
RETURNS TABLE(
    success BOOLEAN,
    message TEXT,
    enhanced_query TEXT,
    sli_context JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $func$
DECLARE
    validation_result BOOLEAN := false;
    error_message TEXT := '';
    enhanced_sql TEXT := '';
    processed_context JSONB := '{}';
BEGIN
    -- Initialize return values
    success := false;
    message := 'Query validation failed';
    enhanced_query := query_text;
    sli_context := COALESCE(sli_input_context, '{}');

    -- Basic null and empty validation
    IF query_text IS NULL OR trim(query_text) = '' THEN
        message := 'Query text cannot be null or empty';
        RETURN NEXT;
        RETURN;
    END IF;

    -- Validate query is a SELECT statement
    IF NOT (lower(trim(query_text)) LIKE 'select%' OR lower(trim(query_text)) LIKE 'with%') THEN
        message := 'Only SELECT queries and CTEs (WITH clauses) are allowed';
        RETURN NEXT;
        RETURN;
    END IF;

    -- Check for dangerous operations
    IF query_text ~* '\b(drop|delete|truncate|alter|create|insert|update|grant|revoke|exec|execute)\s+' THEN
        message := 'Query contains potentially dangerous operations. Only SELECT queries are allowed.';
        RETURN NEXT;
        RETURN;
    END IF;

    -- Validate SLO-specific requirements
    IF query_text ~* '\b(slo_percentage|good_events|total_events|dummy_application_logs)\b' THEN
        -- Check for required SLO calculation elements
        IF NOT (query_text ~* '\bcount\s*\(\s*\*\s*\)' AND query_text ~* '\bfilter\s*\(') THEN
            message := 'SLO query missing required elements: COUNT(*) and FILTER clause';
            RETURN NEXT;
            RETURN;
        END IF;

        -- Check for proper table reference
        IF NOT (query_text ~* '\bdummy_application_logs\b' OR query_text ~* '\bapplication_logs\b') THEN
            message := 'SLO queries must reference application logs table';
            RETURN NEXT;
            RETURN;
        END IF;
    END IF;

    -- Enhance query with SLI context if provided
    IF sli_input_context IS NOT NULL AND jsonb_typeof(sli_input_context) = 'object' THEN
        processed_context := sli_input_context;
        
        -- Extract SLI parameters for query enhancement
        IF sli_input_context ? 'service_name' OR sli_input_context ? 'sli_url' THEN
            enhanced_sql := query_text;
            
            -- Add service filter if provided
            IF sli_input_context ? 'service_name' AND sli_input_context->>'service_name' != '' THEN
                IF query_text ~* '\bwhere\b' THEN
                    enhanced_sql := regexp_replace(enhanced_sql, '\bwhere\b', 
                        format('WHERE service_name = %L AND', sli_input_context->>'service_name'), 'i');
                ELSE
                    enhanced_sql := enhanced_sql || format(' WHERE service_name = %L', sli_input_context->>'service_name');
                END IF;
            END IF;

            -- Add URL filter if provided
            IF sli_input_context ? 'sli_url' AND sli_input_context->>'sli_url' != '' THEN
                IF enhanced_sql ~* '\bwhere\b' THEN
                    enhanced_sql := regexp_replace(enhanced_sql, '\bwhere\b', 
                        format('WHERE endpoint = %L AND', sli_input_context->>'sli_url'), 'i');
                ELSE
                    enhanced_sql := enhanced_sql || format(' WHERE endpoint = %L', sli_input_context->>'sli_url');
                END IF;
            END IF;
        END IF;
    END IF;

    -- If we reach here, validation passed
    success := true;
    message := 'Query validation successful';
    enhanced_query := COALESCE(enhanced_sql, query_text);
    sli_context := processed_context;

    RETURN NEXT;
    RETURN;

EXCEPTION
    WHEN OTHERS THEN
        success := false;
        message := format('Query validation error: %s', SQLERRM);
        enhanced_query := query_text;
        sli_context := COALESCE(sli_input_context, '{}');
        RETURN NEXT;
        RETURN;
END;
$func$;

-- Add proper comment for documentation
COMMENT ON FUNCTION public.validate_slo_query_syntax(TEXT, JSONB) IS 
'Validates SLO query syntax and enhances queries with SLI context. Returns validation result with enhanced query. Fixed parameter naming conflict.';