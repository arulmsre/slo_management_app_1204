import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Button from './Button';
import Icon from '../AppIcon';

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, signOut, loading } = useAuth();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/signin');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const handleProfileClick = () => {
    setIsProfileMenuOpen(!isProfileMenuOpen);
  };

  if (loading) {
    return (
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Icon name="BarChart3" size={32} className="text-primary" />
              <h1 className="text-xl font-bold text-foreground">SLO Manager</h1>
            </div>
            <div className="animate-pulse h-8 w-20 bg-muted rounded"></div>
          </div>
        </div>
      </header>
    );
  }

  if (!user) {
    return (
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Icon name="BarChart3" size={32} className="text-primary" />
              <h1 className="text-xl font-bold text-foreground">SLO Manager</h1>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                onClick={() => navigate('/signin')}
                className="text-sm"
              >
                Sign In
              </Button>
              <Button
                variant="default"
                onClick={() => navigate('/signup')}
                className="text-sm"
              >
                Sign Up
              </Button>
            </div>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-lg border-b border-border">
      {/* Enhanced Desktop-Optimized Header Container */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-3 lg:py-4">
        <div className="flex items-center justify-between">
          {/* Enhanced Logo Section */}
          <div className="flex items-center space-x-3 lg:space-x-4">
            <Icon name="BarChart3" size={32} className="text-primary" />
            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-foreground">SLO Manager</h1>
          </div>
          
          {/* Enhanced Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-2 xl:space-x-4">
            <Button
              variant="ghost"
              onClick={() => navigate('/slo-dashboard')}
              className={`text-sm lg:text-base px-4 lg:px-6 ${location?.pathname === '/slo-dashboard' ? 'text-primary bg-primary/10' : 'hover:bg-muted'}`}
            >
              Dashboard
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/slo-management')}
              className={`text-sm lg:text-base px-4 lg:px-6 ${location?.pathname === '/slo-management' ? 'text-primary bg-primary/10' : 'hover:bg-muted'}`}
            >
              SLO Management
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/slo-monitoring')}
              className={`text-sm lg:text-base px-4 lg:px-6 ${location?.pathname === '/slo-monitoring' ? 'text-primary bg-primary/10' : 'hover:bg-muted'}`}
            >
              Monitoring
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/alert-management')}
              className={`text-sm lg:text-base px-4 lg:px-6 ${location?.pathname === '/alert-management' ? 'text-primary bg-primary/10' : 'hover:bg-muted'}`}
            >
              Alerts
            </Button>
          </nav>

          {/* Enhanced Profile Section */}
          <div className="flex items-center gap-3 lg:gap-4">
            {/* Quick Actions for Desktop */}
            <div className="hidden xl:flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                iconName="Bell"
                className="relative"
                title="Notifications"
              >
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-error rounded-full"></span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                iconName="Search"
                title="Global Search"
              />
            </div>

            <div className="relative">
              <Button
                variant="ghost"
                onClick={handleProfileClick}
                className="flex items-center gap-2 text-sm lg:text-base px-3 lg:px-4"
              >
                <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-full bg-primary/10 flex items-center justify-center">
                  {profile?.avatarUrl ? (
                    <img 
                      src={profile?.avatarUrl} 
                      alt="Profile" 
                      className="w-8 h-8 lg:w-9 lg:h-9 rounded-full object-cover"
                    />
                  ) : (
                    <Icon name="User" size={18} className="text-primary" />
                  )}
                </div>
                <span className="hidden sm:block text-foreground font-medium">
                  {profile?.fullName || user?.email || 'User'}
                </span>
                <Icon 
                  name={isProfileMenuOpen ? "ChevronUp" : "ChevronDown"} 
                  size={16} 
                  className="text-muted-foreground" 
                />
              </Button>

              {/* Enhanced Profile Dropdown */}
              {isProfileMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 lg:w-64 bg-background border border-border rounded-lg shadow-xl py-2 z-50">
                  <div className="px-4 py-3 border-b border-border">
                    <div className="text-sm font-semibold text-foreground">
                      {profile?.fullName || 'User'}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {user?.email}
                    </div>
                  </div>
                  
                  <div className="py-1">
                    <button
                      onClick={() => {
                        navigate('/profile');
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-foreground hover:bg-muted flex items-center gap-3"
                    >
                      <Icon name="User" size={16} />
                      Profile Settings
                    </button>
                    
                    <button
                      onClick={() => {
                        navigate('/settings');
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-foreground hover:bg-muted flex items-center gap-3"
                    >
                      <Icon name="Settings" size={16} />
                      Preferences
                    </button>
                    
                    <div className="border-t border-border my-1"></div>
                    
                    <button
                      onClick={() => {
                        handleSignOut();
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-destructive hover:bg-destructive/10 flex items-center gap-3"
                    >
                      <Icon name="LogOut" size={16} />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* Enhanced Mobile Navigation */}
      <div className="lg:hidden border-t border-border bg-background">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-around py-2">
            <Button
              variant="ghost"
              onClick={() => navigate('/slo-dashboard')}
              className={`flex flex-col items-center gap-1 text-xs py-3 px-4 ${location?.pathname === '/slo-dashboard' ? 'text-primary' : ''}`}
            >
              <Icon name="BarChart3" size={18} />
              Dashboard
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/slo-management')}
              className={`flex flex-col items-center gap-1 text-xs py-3 px-4 ${location?.pathname === '/slo-management' ? 'text-primary' : ''}`}
            >
              <Icon name="Settings" size={18} />
              Management
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/slo-monitoring')}
              className={`flex flex-col items-center gap-1 text-xs py-3 px-4 ${location?.pathname === '/slo-monitoring' ? 'text-primary' : ''}`}
            >
              <Icon name="Activity" size={18} />
              Monitoring
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/alert-management')}
              className={`flex flex-col items-center gap-1 text-xs py-3 px-4 ${location?.pathname === '/alert-management' ? 'text-primary' : ''}`}
            >
              <Icon name="Bell" size={18} />
              Alerts
            </Button>
          </div>
        </div>
      </div>
      {/* Enhanced Backdrop */}
      {isProfileMenuOpen && (
        <div 
          className="fixed inset-0 bg-transparent z-40"
          onClick={() => setIsProfileMenuOpen(false)}
        />
      )}
    </header>
  );
};

export default Header;