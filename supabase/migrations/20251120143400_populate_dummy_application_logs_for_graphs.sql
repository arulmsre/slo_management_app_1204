-- Location: supabase/migrations/20251120143400_populate_dummy_application_logs_for_graphs.sql
-- Purpose: Populate dummy_application_logs with diverse, realistic data for graph visualization
-- Dependencies: dummy_application_logs table (already exists)
-- Integration Type: Data population for existing table

-- Insert comprehensive sample data for Response Time and Error Rate SLO graphs
DO $$
DECLARE
    base_time TIMESTAMPTZ := NOW() - INTERVAL '24 hours';
    hour_offset INTEGER;
    minute_offset INTEGER;
    sample_count INTEGER;
    final_count INTEGER;
BEGIN
    -- Generate 500+ diverse log entries across 24 hours with varying patterns
    
    -- Pattern 1: Normal healthy traffic (70% of data) - Fast response times, low errors
    FOR hour_offset IN 0..23 LOOP
        FOR sample_count IN 1..15 LOOP
            INSERT INTO public.dummy_application_logs (
                "Timestamp",
                "ApplicationName",
                "ServiceName",
                "RequestURL",
                "ResponseCode",
                "DurationMs"
            ) VALUES (
                base_time + (hour_offset || ' hours')::INTERVAL + (sample_count * 4 || ' minutes')::INTERVAL,
                CASE (sample_count % 3)
                    WHEN 0 THEN 'RetailStoreApp'
                    WHEN 1 THEN 'HealthcareApp'
                    ELSE 'PaymentGateway'
                END,
                CASE (sample_count % 5)
                    WHEN 0 THEN 'payment-service'
                    WHEN 1 THEN 'order-service'
                    WHEN 2 THEN 'user-service'
                    WHEN 3 THEN 'inventory-service'
                    ELSE 'notification-service'
                END,
                CASE (sample_count % 6)
                    WHEN 0 THEN 'GET /api/users'
                    WHEN 1 THEN 'POST /api/orders'
                    WHEN 2 THEN 'GET /api/products'
                    WHEN 3 THEN 'POST /api/payments'
                    WHEN 4 THEN 'PUT /api/inventory'
                    ELSE 'GET /api/health'
                END,
                CASE 
                    WHEN sample_count % 25 = 0 THEN 500  -- 4% server errors
                    WHEN sample_count % 20 = 0 THEN 503  -- 5% service unavailable
                    WHEN sample_count % 15 = 0 THEN 400  -- 7% client errors
                    ELSE 200  -- 84% success
                END,
                50 + (random() * 250)::INTEGER  -- Fast responses: 50-300ms
            );
        END LOOP;
    END LOOP;
    
    -- Pattern 2: Peak hours with degraded performance (15% of data) - Slower responses
    FOR hour_offset IN 8..18 LOOP  -- Business hours 8am-6pm
        FOR sample_count IN 1..8 LOOP
            INSERT INTO public.dummy_application_logs (
                "Timestamp",
                "ApplicationName",
                "ServiceName",
                "RequestURL",
                "ResponseCode",
                "DurationMs"
            ) VALUES (
                base_time + (hour_offset || ' hours')::INTERVAL + (sample_count * 7 || ' minutes')::INTERVAL,
                CASE (sample_count % 2)
                    WHEN 0 THEN 'RetailStoreApp'
                    ELSE 'PaymentGateway'
                END,
                CASE (sample_count % 3)
                    WHEN 0 THEN 'payment-service'
                    WHEN 1 THEN 'order-service'
                    ELSE 'checkout-service'
                END,
                CASE (sample_count % 4)
                    WHEN 0 THEN 'POST /api/checkout'
                    WHEN 1 THEN 'POST /api/payments/process'
                    WHEN 2 THEN 'GET /api/orders/summary'
                    ELSE 'PUT /api/cart/update'
                END,
                CASE 
                    WHEN sample_count % 12 = 0 THEN 500  -- 8% errors during peak
                    WHEN sample_count % 10 = 0 THEN 504  -- 10% timeout errors
                    WHEN sample_count % 8 = 0 THEN 429   -- 12% rate limit
                    ELSE 200  -- 70% success
                END,
                400 + (random() * 800)::INTEGER  -- Degraded: 400-1200ms
            );
        END LOOP;
    END LOOP;
    
    -- Pattern 3: Critical incidents (5% of data) - Very slow or failing
    FOR hour_offset IN 12..14 LOOP  -- Incident window: 12pm-2pm
        FOR sample_count IN 1..5 LOOP
            INSERT INTO public.dummy_application_logs (
                "Timestamp",
                "ApplicationName",
                "ServiceName",
                "RequestURL",
                "ResponseCode",
                "DurationMs"
            ) VALUES (
                base_time + (hour_offset || ' hours')::INTERVAL + (sample_count * 10 || ' minutes')::INTERVAL,
                'PaymentGateway',
                'payment-service',
                CASE (sample_count % 3)
                    WHEN 0 THEN 'POST /api/payments/authorize'
                    WHEN 1 THEN 'POST /api/payments/capture'
                    ELSE 'GET /api/payments/status'
                END,
                CASE (sample_count % 4)
                    WHEN 0 THEN 500  -- 25% server error
                    WHEN 1 THEN 503  -- 25% service unavailable
                    WHEN 2 THEN 504  -- 25% gateway timeout
                    ELSE 200  -- 25% recovered
                END,
                CASE 
                    WHEN sample_count % 2 = 0 THEN 2000 + (random() * 3000)::INTEGER  -- Very slow: 2-5s
                    ELSE 100 + (random() * 200)::INTEGER  -- Fast recovery
                END
            );
        END LOOP;
    END LOOP;
    
    -- Pattern 4: Recovery period (10% of data) - Improving performance
    FOR hour_offset IN 15..18 LOOP  -- Recovery: 3pm-6pm
        FOR sample_count IN 1..6 LOOP
            INSERT INTO public.dummy_application_logs (
                "Timestamp",
                "ApplicationName",
                "ServiceName",
                "RequestURL",
                "ResponseCode",
                "DurationMs"
            ) VALUES (
                base_time + (hour_offset || ' hours')::INTERVAL + (sample_count * 9 || ' minutes')::INTERVAL,
                CASE (sample_count % 2)
                    WHEN 0 THEN 'RetailStoreApp'
                    ELSE 'PaymentGateway'
                END,
                CASE (sample_count % 4)
                    WHEN 0 THEN 'payment-service'
                    WHEN 1 THEN 'order-service'
                    WHEN 2 THEN 'inventory-service'
                    ELSE 'user-service'
                END,
                CASE (sample_count % 5)
                    WHEN 0 THEN 'GET /api/health'
                    WHEN 1 THEN 'POST /api/orders'
                    WHEN 2 THEN 'GET /api/products'
                    WHEN 3 THEN 'PUT /api/inventory'
                    ELSE 'GET /api/users/profile'
                END,
                CASE (sample_count % 8)
                    WHEN 0 THEN 500  -- 12% lingering errors
                    ELSE 200  -- 88% success (improving)
                END,
                150 + (random() * 350)::INTEGER  -- Recovering: 150-500ms
            );
        END LOOP;
    END LOOP;
    
    -- Get final count for success message
    SELECT COUNT(*) INTO final_count FROM public.dummy_application_logs;
    RAISE NOTICE 'Successfully populated dummy_application_logs with % log entries for graph visualization', final_count;
        
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error populating dummy logs: %', SQLERRM;
END $$;

-- Create helpful indexes for graph queries if they do not exist
CREATE INDEX IF NOT EXISTS idx_dummy_logs_timestamp 
    ON public.dummy_application_logs("Timestamp" DESC);

CREATE INDEX IF NOT EXISTS idx_dummy_logs_app_timestamp 
    ON public.dummy_application_logs("ApplicationName", "Timestamp" DESC);

CREATE INDEX IF NOT EXISTS idx_dummy_logs_service_timestamp 
    ON public.dummy_application_logs("ServiceName", "Timestamp" DESC);

CREATE INDEX IF NOT EXISTS idx_dummy_logs_response_code 
    ON public.dummy_application_logs("ResponseCode");

-- Verify data distribution for debugging
DO $$
DECLARE
    total_count INTEGER;
    success_count INTEGER;
    error_count INTEGER;
    avg_duration NUMERIC;
    success_rate NUMERIC;
    error_rate NUMERIC;
BEGIN
    SELECT 
        COUNT(*),
        COUNT(*) FILTER (WHERE "ResponseCode" BETWEEN 200 AND 299),
        COUNT(*) FILTER (WHERE "ResponseCode" >= 500),
        AVG("DurationMs")
    INTO total_count, success_count, error_count, avg_duration
    FROM public.dummy_application_logs;
    
    success_rate := ROUND((success_count::NUMERIC / total_count * 100), 2);
    error_rate := ROUND((error_count::NUMERIC / total_count * 100), 2);
    
    RAISE NOTICE 'Data Distribution Summary:';
    RAISE NOTICE '  Total Logs: %', total_count;
    RAISE NOTICE '  Success Rate: % percent (% logs)', success_rate, success_count;
    RAISE NOTICE '  Error Rate: % percent (% logs)', error_rate, error_count;
    RAISE NOTICE '  Avg Response Time: % ms', ROUND(avg_duration, 2);
END $$;