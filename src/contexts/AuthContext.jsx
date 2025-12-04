import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(null);

  useEffect(() => {
    // Get initial session
    const getInitialSession = async () => {
      try {
        const { data: { session }, error } = await supabase?.auth?.getSession();
        
        if (error) {
          console.error('Session error:', error);
          setSessionError(error?.message);
          setUser(null);
          setProfile(null);
          setLoading(false);
          return;
        }

        setUser(session?.user ?? null);
        if (session?.user) {
          loadUserProfile(session?.user?.id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to get session:', err);
        setSessionError('Failed to load authentication session');
        setLoading(false);
      }
    };

    getInitialSession();

    // Listen for auth changes (MUST be synchronous)
    const { data: { subscription } } = supabase?.auth?.onAuthStateChange(
      (event, session) => {
        console.log('Auth state changed:', event);
        
        if (event === 'SIGNED_IN') {
          setSessionError(null);
        }
        
        setUser(session?.user ?? null);
        
        if (session?.user) {
          loadUserProfile(session?.user?.id);
        } else {
          setProfile(null);
          setLoading(false);
        }
      }
    );

    return () => subscription?.unsubscribe();
  }, []);

  const loadUserProfile = async (userId) => {
    try {
      const { data, error } = await supabase?.from('user_profiles')?.select('*')?.eq('id', userId)?.single();

      if (error && error?.code === 'PGRST116') {
        // Profile not found, create one
        const { data: userData } = await supabase?.auth?.getUser();
        if (userData?.user) {
          const newProfile = {
            id: userData?.user?.id,
            email: userData?.user?.email,
            full_name: userData?.user?.user_metadata?.full_name || '',
            avatar_url: userData?.user?.user_metadata?.avatar_url || '',
            role: 'user'
          };
          
          const { data: createdProfile } = await supabase?.from('user_profiles')?.insert(newProfile)?.select()?.single();
            
          setProfile(createdProfile || newProfile);
        }
      } else if (error) {
        console.error('Error loading profile:', error);
        setProfile(null);
      } else {
        setProfile(data);
      }
    } catch (err) {
      console.error('Error in loadUserProfile:', err);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email, password, fullName = '') => {
    const { data, error } = await supabase?.auth?.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          avatar_url: '',
          role: 'user'
        }
      }
    });

    if (error) throw error;
    return data;
  };

  const signIn = async (email, password) => {
    const { data, error } = await supabase?.auth?.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
    return data;
  };

  const signOut = async () => {
    const { error } = await supabase?.auth?.signOut();
    if (error) throw error;
    
    setUser(null);
    setProfile(null);
    setSessionError(null);
  };

  const updateProfile = async (updates) => {
    if (!user) throw new Error('No user found');

    const { data, error } = await supabase?.from('user_profiles')?.update(updates)?.eq('id', user?.id)?.select()?.single();

    if (error) throw error;

    setProfile(data);
    return data;
  };

  const refreshSession = async () => {
    try {
      const { data: { session }, error } = await supabase?.auth?.refreshSession();
      
      if (error) {
        console.error('Failed to refresh session:', error);
        setSessionError('Session refresh failed');
        return false;
      }

      if (session?.user) {
        setUser(session?.user);
        setSessionError(null);
        return true;
      }
      
      return false;
    } catch (err) {
      console.error('Session refresh error:', err);
      setSessionError('Failed to refresh session');
      return false;
    }
  };

  const value = {
    user,
    profile,
    loading,
    sessionError,
    signUp,
    signIn,
    signOut,
    updateProfile,
    loadUserProfile,
    refreshSession
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;