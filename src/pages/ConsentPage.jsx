import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import ConsentFields from '../components/ConsentFields.jsx';
import { validateConsent, buildConsentPayload } from '../lib/consent.js';
import { submitConsent, logout } from '../lib/auth.js';

export default function ConsentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { consentToken, firstConsent, marketingOptIn: prevMarketing } = location.state || {};

  const [consent, setConsent] = useState({
    acceptTerms: false,
    consentTransfer: false,
    marketingOptIn: firstConsent ? false : !!prevMarketing,
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  if (!consentToken) {
    return (
      <div className="page-container-narrow">
        <div className="auth-card glass-card">
          <h1>Session Expired</h1>
          <p>Please log in again to continue.</p>
          <button className="btn btn-primary btn-lg" onClick={() => navigate('/login')}>
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  async function handleAccept(e) {
    e.preventDefault();
    setApiError('');
    const errs = validateConsent(consent);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    const payload = buildConsentPayload(consent);
    const result = await submitConsent(consentToken, payload);
    setLoading(false);
    if (result.success) {
      navigate('/dashboard', { replace: true });
    } else {
      setApiError(result.error);
    }
  }

  function handleDecline() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="page-container-narrow">
      <div className="auth-card glass-card">
        <h1>{firstConsent ? 'Please review our terms' : 'We have updated our terms'}</h1>
        <p>To keep using IKO CFO, please review and accept the current documents.</p>

        {apiError && <div className="alert alert-error">{apiError}</div>}

        <form onSubmit={handleAccept}>
          <ConsentFields
            values={consent}
            onChange={setConsent}
            errors={errors}
          />

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
            {loading ? 'Saving...' : 'Accept and continue'}
          </button>

          <button
            type="button"
            className="btn btn-outline btn-lg"
            onClick={handleDecline}
            style={{ marginTop: 8 }}
          >
            Not now
          </button>
        </form>

        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: 16 }}>
          If you do not agree, you can close your account by emailing support.
        </p>
      </div>
    </div>
  );
}
