-- Location: supabase/migrations/20250111040000_add_api_integration_columns.sql
-- Schema Analysis: Existing slos table with comprehensive SLO management fields
-- Integration Type: MODIFICATIVE - Adding missing API integration columns
-- Dependencies: Existing slos table

-- Add API Integration columns to existing slos table
ALTER TABLE public.slos
ADD COLUMN api_base_url TEXT,
ADD COLUMN api_port TEXT,
ADD COLUMN auth_method TEXT DEFAULT 'none',
ADD COLUMN api_key TEXT,
ADD COLUMN api_token TEXT,
ADD COLUMN api_username TEXT,
ADD COLUMN api_password TEXT,
ADD COLUMN custom_header_name TEXT,
ADD COLUMN custom_header_value TEXT,
ADD COLUMN api_timeout TEXT DEFAULT '30',
ADD COLUMN rate_limit TEXT DEFAULT '60',
ADD COLUMN retry_attempts TEXT DEFAULT '3',
ADD COLUMN user_agent TEXT,
ADD COLUMN custom_headers TEXT;

-- Add indexes for commonly queried API fields
CREATE INDEX idx_slos_api_base_url ON public.slos(api_base_url) WHERE api_base_url IS NOT NULL;
CREATE INDEX idx_slos_auth_method ON public.slos(auth_method);

-- Add comments for documentation
COMMENT ON COLUMN public.slos.api_base_url IS 'Base URL for monitoring system API integration';
COMMENT ON COLUMN public.slos.api_port IS 'Port number for API connection';
COMMENT ON COLUMN public.slos.auth_method IS 'Authentication method: none, api_key, bearer_token, basic_auth, custom_header';
COMMENT ON COLUMN public.slos.api_key IS 'API key for authentication';
COMMENT ON COLUMN public.slos.api_token IS 'Bearer token for OAuth2 authentication';
COMMENT ON COLUMN public.slos.api_username IS 'Username for basic authentication';
COMMENT ON COLUMN public.slos.api_password IS 'Password for basic authentication';
COMMENT ON COLUMN public.slos.custom_header_name IS 'Custom authentication header name';
COMMENT ON COLUMN public.slos.custom_header_value IS 'Custom authentication header value';
COMMENT ON COLUMN public.slos.api_timeout IS 'API request timeout in seconds';
COMMENT ON COLUMN public.slos.rate_limit IS 'Requests per minute limit';
COMMENT ON COLUMN public.slos.retry_attempts IS 'Number of retry attempts for failed requests';
COMMENT ON COLUMN public.slos.user_agent IS 'Custom user agent string for API requests';
COMMENT ON COLUMN public.slos.custom_headers IS 'Additional custom headers in JSON format';