import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Header from '../../components/ui/Header';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Icon from '../../components/AppIcon';

const SignIn = () => {
  const navigate = useNavigate();
  const { signIn, user, loading } = useAuth();
  
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user && !loading) {
      navigate('/slo-dashboard');
    }
  }, [user, loading, navigate]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    if (errors?.[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData?.email?.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/?.test(formData?.email)) {
      newErrors.email = 'Please enter a valid email';
    }
    
    if (!formData?.password) {
      newErrors.password = 'Password is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors)?.length === 0;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    setErrors({});
    
    try {
      await signIn(formData?.email, formData?.password);
      navigate('/slo-dashboard');
    } catch (error) {
      setErrors({ 
        submit: error?.message || 'Failed to sign in. Please check your credentials.' 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoSignIn = async (email, password) => {
    setFormData({ email, password });
    setIsSubmitting(true);
    setErrors({});
    
    try {
      await signIn(email, password);
      navigate('/slo-dashboard');
    } catch (error) {
      setErrors({ 
        submit: error?.message || 'Failed to sign in with demo credentials.' 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        <div className="min-h-screen flex items-center justify-center px-6 py-12">
          <div className="max-w-md w-full space-y-8">
            <div className="text-center">
              <Icon name="BarChart3" size={48} className="text-primary mx-auto mb-4" />
              <h2 className="text-3xl font-bold text-foreground">Sign In</h2>
              <p className="mt-2 text-muted-foreground">
                Welcome back to SLO Manager
              </p>
            </div>

            <div className="bg-card rounded-lg border border-border p-8 shadow-elevation-1">
              {errors?.submit && (
                <div className="mb-6 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <Icon name="AlertCircle" size={16} className="text-destructive" />
                    <span className="text-sm text-destructive font-medium">{errors?.submit}</span>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                <Input
                  label="Email Address"
                  type="email"
                  value={formData?.email}
                  onChange={(e) => handleInputChange('email', e?.target?.value)}
                  error={errors?.email}
                  placeholder="Enter your email"
                  required
                />

                <Input
                  label="Password"
                  type="password"
                  value={formData?.password}
                  onChange={(e) => handleInputChange('password', e?.target?.value)}
                  error={errors?.password}
                  placeholder="Enter your password"
                  required
                />

                <Button
                  type="submit"
                  variant="default"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full"
                  iconName="LogIn"
                  iconPosition="left"
                >
                  Sign In
                </Button>
              </form>

              <div className="mt-6 text-center">
                <p className="text-sm text-muted-foreground">
                  Don't have an account?{' '}
                  <button
                    onClick={() => navigate('/signup')}
                    className="text-primary hover:underline font-medium"
                  >
                    Sign up here
                  </button>
                </p>
              </div>

              {/* Demo Credentials */}
              <div className="mt-8 p-4 bg-primary/10 border border-primary/20 rounded-lg">
                <h3 className="text-sm font-medium text-primary mb-3">Demo Credentials</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Admin:</span>
                    <button
                      onClick={() => handleDemoSignIn('admin@slo.com', 'admin123')}
                      className="text-primary hover:underline font-mono"
                      disabled={isSubmitting}
                    >
                      admin@slo.com / admin123
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">User:</span>
                    <button
                      onClick={() => handleDemoSignIn('demo@slo.com', 'demo123')}
                      className="text-primary hover:underline font-mono"
                      disabled={isSubmitting}
                    >
                      demo@slo.com / demo123
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SignIn;