import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import LandingPage from './pages/LandingPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MfaChallengePage from './pages/MfaChallengePage.jsx';
import MfaSetupPage from './pages/MfaSetupPage.jsx';
import MfaSettingsPage from './pages/MfaSettingsPage.jsx';
import VerifyEmailPage from './pages/VerifyEmailPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CalculatorPage from './pages/CalculatorPage.jsx';
import PricingPage from './pages/PricingPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AcceptInvitePage from './pages/AcceptInvitePage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import LegalPage from './pages/LegalPage.jsx';
import ConsentPage from './pages/ConsentPage.jsx';
import PrivacySettingsPage from './pages/PrivacySettingsPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminRoute from './components/AdminRoute.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<App />}>
          <Route index element={<LandingPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="login/mfa" element={<MfaChallengePage />} />
          <Route path="mfa/setup" element={<ProtectedRoute><MfaSetupPage /></ProtectedRoute>} />
          <Route path="settings/security" element={<ProtectedRoute><MfaSettingsPage /></ProtectedRoute>} />
          <Route path="invite/accept" element={<AcceptInvitePage />} />
          <Route path="verify" element={<VerifyEmailPage />} />
          <Route path="consent" element={<ConsentPage />} />
          <Route path="terms" element={<LegalPage />} />
          <Route path="privacy" element={<LegalPage />} />
          <Route path="refunds" element={<LegalPage />} />
          <Route path="settings/privacy" element={<ProtectedRoute><PrivacySettingsPage /></ProtectedRoute>} />
          <Route path="pricing" element={<PricingPage />} />
          <Route
            path="dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="calculator"
            element={
              <ProtectedRoute>
                <CalculatorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin"
            element={
              <AdminRoute>
                <AdminPage />
              </AdminRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
