import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from '../AppIcon';

const Breadcrumb = ({ customBreadcrumbs = null }) => {
  const location = useLocation();

  const routeMap = {
    '/slo-dashboard': 'Dashboard',
    '/slo-management': 'SLO Management',
    '/create-slo': 'Create SLO',
    '/edit-slo': 'Edit SLO',
    '/composite-slo-details': 'Composite SLO Details',
    '/slo-performance-analytics': 'Performance Analytics'
  };

  const generateBreadcrumbs = () => {
    if (customBreadcrumbs) {
      return customBreadcrumbs;
    }

    const pathSegments = location?.pathname?.split('/')?.filter(Boolean);
    const breadcrumbs = [];

    // Always start with Dashboard as home
    breadcrumbs?.push({
      label: 'Dashboard',
      path: '/slo-dashboard',
      isActive: false
    });

    // Handle current page
    const currentPath = location?.pathname;
    const currentLabel = routeMap?.[currentPath];

    if (currentLabel && currentPath !== '/slo-dashboard') {
      // Add parent context for nested pages
      if (currentPath === '/create-slo' || currentPath === '/edit-slo') {
        breadcrumbs?.push({
          label: 'SLO Management',
          path: '/slo-management',
          isActive: false
        });
      }

      breadcrumbs?.push({
        label: currentLabel,
        path: currentPath,
        isActive: true
      });
    } else if (currentPath === '/slo-dashboard') {
      breadcrumbs[0].isActive = true;
    }

    return breadcrumbs;
  };

  const breadcrumbs = generateBreadcrumbs();

  if (breadcrumbs?.length <= 1) {
    return null;
  }

  return (
    <nav className="flex items-center space-x-2 text-sm text-muted-foreground mb-6" aria-label="Breadcrumb">
      {breadcrumbs?.map((crumb, index) => (
        <React.Fragment key={crumb?.path}>
          {index > 0 && (
            <Icon name="ChevronRight" size={14} className="text-border" />
          )}
          {crumb?.isActive ? (
            <span className="text-foreground font-medium" aria-current="page">
              {crumb?.label}
            </span>
          ) : (
            <Link
              to={crumb?.path}
              className="hover:text-foreground transition-micro"
            >
              {crumb?.label}
            </Link>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
};

export default Breadcrumb;