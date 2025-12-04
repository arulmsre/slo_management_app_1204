import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY;

// CRITICAL FIX: Better error handling for missing credentials
if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Missing Supabase environment variables!');
  console.error('VITE_SUPABASE_URL:', supabaseUrl ? '✅ Set' : '❌ Missing');
  console.error('VITE_SUPABASE_ANON_KEY:', supabaseAnonKey ? '✅ Set' : '❌ Missing');
  throw new Error('Missing Supabase environment variables. Please check your .env file.');
}

// CRITICAL FIX: Validate URL format
try {
  new URL(supabaseUrl);
} catch (error) {
  console.error('❌ Invalid Supabase URL format:', supabaseUrl);
  throw new Error(`Invalid Supabase URL format: ${supabaseUrl}`);
}

console.log('✅ Initializing Supabase client with URL:', supabaseUrl?.substring(0, 30) + '...');

// 🔥 NEW: Enhanced fetch wrapper with retry logic and better error handling
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  },
  global: {
    headers: {
      'x-client-info': 'slo-management-app'
    },
    // 🔥 CRITICAL FIX: Enhanced fetch wrapper with retry logic
    fetch: async (url, options = {}) => {
      const maxRetries = 3;
      const retryDelay = 1000; // 1 second
      
      console.log('🌐 Supabase fetch request:', {
        url: url?.toString()?.substring(0, 50) + '...',
        method: options?.method || 'GET',
        timestamp: new Date()?.toISOString()
      });

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const response = await fetch(url, {
            ...options,
            signal: AbortSignal?.timeout?.(10000) // 10 second timeout
          });
          
          // If successful, return response
          if (response?.ok || response?.status < 500) {
            return response;
          }
          
          // If server error and not last attempt, retry
          if (attempt < maxRetries) {
            console.warn(`⚠️ Request failed with status ${response?.status}, retrying (${attempt}/${maxRetries})...`);
            await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
            continue;
          }
          
          return response;
        } catch (fetchError) {
          console.error(`❌ Supabase fetch error (attempt ${attempt}/${maxRetries}):`, {
            error: fetchError?.message,
            url: url?.toString()?.substring(0, 50) + '...',
            stack: fetchError?.stack
          });

          // If last attempt, throw enhanced error
          if (attempt === maxRetries) {
            if (fetchError?.message?.includes('Failed to fetch') || fetchError?.name === 'TypeError') {
              const enhancedError = new Error(
                `Network connection to Supabase failed after ${maxRetries} attempts. This could be due to:\n` +
                `1. CORS configuration - Check Supabase project settings\n` +
                `2. Network connectivity - Verify internet connection\n` +
                `3. Firewall/proxy - Check if ${supabaseUrl} is accessible\n` +
                `4. Supabase project status - Verify project is active\n\n` +
                `Original error: ${fetchError?.message}`
              );
              enhancedError.originalError = fetchError;
              enhancedError.isNetworkError = true;
              throw enhancedError;
            }

            // Re-throw other errors
            throw new Error(`Supabase network error: ${fetchError?.message}`);
          }
          
          // Wait before retry
          console.log(`🔄 Retrying in ${retryDelay * attempt}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
        }
      }
    }
  }
});

// CRITICAL FIX: Enhanced connection test with detailed diagnostics
async function testSupabaseConnection() {
  try {
    console.log('🔍 Testing Supabase connection...');
    console.log('📍 Supabase URL:', supabaseUrl);
    console.log('🔑 Anon Key:', supabaseAnonKey?.substring(0, 20) + '...');

    // Test basic connectivity with timeout
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Connection test timed out after 10 seconds')), 10000)
    );

    const testPromise = supabase
      ?.from('slos')
      ?.select('count', { count: 'exact', head: true })
      ?.limit(1);

    const { error } = await Promise.race([testPromise, timeoutPromise]);
    
    if (error) {
      console.error('❌ Supabase connection test failed:', {
        message: error?.message,
        code: error?.code,
        hint: error?.hint,
        details: error?.details
      });
      console.error('💡 Troubleshooting steps:');
      console.error('1. Verify Supabase project is active at', supabaseUrl);
      console.error('2. Check CORS configuration in Supabase dashboard');
      console.error('3. Verify anon key is correct in .env file');
      console.error('4. Check browser console for network errors');
      return false;
    }
    
    console.log('✅ Supabase connection test successful');
    return true;
  } catch (error) {
    console.error('❌ Supabase connection test exception:', {
      message: error?.message,
      stack: error?.stack
    });
    console.error('💡 This indicates a network-level issue. Check:');
    console.error('1. Internet connectivity');
    console.error('2. Firewall/proxy settings');
    console.error('3. Supabase project status');
    return false;
  }
}

// 🔥 NEW: Export connection status checker for use in components
export async function checkSupabaseConnection() {
  return testSupabaseConnection();
}

// Run connection test (non-blocking)
testSupabaseConnection()?.then(success => {
  if (!success) {
    console.warn('⚠️ Initial Supabase connection test failed. Some features may not work correctly.');
    console.warn('💡 Please check the console logs above for troubleshooting guidance.');
  }
})?.catch(error => {
  console.error('❌ Connection test failed with error:', error);
});