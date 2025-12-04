import React from 'react';
import { BrowserRouter, Routes as RouterRoutes, Route } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';

// Import pages
import SLODashboard from './pages/slo-dashboard';
import SLOPerformanceAnalytics from './pages/slo-performance-analytics';
import CompositeSLODetails from './pages/composite-slo-details';
import SLOMonitoring from './pages/slo-monitoring';
import CreateSLO from './pages/create-slo';
import SLOManagement from './pages/slo-management';
import EditSLO from './pages/edit-slo';
import SLODetails from './pages/slo-details';
import SignIn from './pages/signin';
import SignUp from './pages/signup';
import NotFound from './pages/NotFound';
import TelemetryDataIngestion from "./pages/telemetry-data-ingestion";
import SLOMetricDefinition from "./pages/slo-metric-definition";
import AlertManagement from './pages/alert-management';
import ApplicationMonitoring from "./pages/application-monitoring";
import MetricSourceIntegrationWidget from "./pages/metric-source-integration-widget";
import MetricSourceManagement from './pages/metric-source-management';
import BulkSLOUpload from './pages/bulk-slo-upload';

const Routes = () => {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <ScrollToTop />
        <RouterRoutes>
          <Route path="/" element={<SignIn />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/slo-dashboard" element={<SLODashboard />} />
          <Route path="/create-slo" element={<CreateSLO />} />
          <Route path="/slo-management" element={<SLOManagement />} />
          <Route path="/edit-slo/:id" element={<EditSLO />} />
          <Route path="/slo-details/:id" element={<SLODetails />} />
          <Route path="/slo-performance-analytics" element={<SLOPerformanceAnalytics />} />
          <Route path="/composite-slo-details/:id" element={<CompositeSLODetails />} />
          <Route path="/slo-monitoring" element={<SLOMonitoring />} />
          <Route path="/bulk-slo-upload" element={<BulkSLOUpload />} />
          <Route path="/telemetry-data-ingestion" element={<TelemetryDataIngestion />} />
          <Route path="/slo-metric-definition" element={<SLOMetricDefinition />} />
          <Route path="/alert-management" element={<AlertManagement />} />
          <Route path="/application-monitoring/:applicationId" element={<ApplicationMonitoring />} />
          <Route path="/metric-source-integration-widget" element={<MetricSourceIntegrationWidget />} />
          <Route path="/metric-source-management" element={<MetricSourceManagement />} />
          <Route path="*" element={<NotFound />} />
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;