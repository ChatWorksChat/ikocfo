import { useState } from 'react';
import { getCurrentUser } from '../lib/auth.js';
import { getUsageCount, clearHistory } from '../lib/storage.js';

export default function PrivacySettingsPage() {
  const user = getCurrentUser();
  const [usageCount, setUsageCount] = useState(() => getUsageCount(user?.email));
  const [showConfirm, setShowConfirm] = useState(false);
  const [cleared, setCleared] = useState(false);

  if (!user) {
    return (
      <div className="page-container-narrow">
        <div className="auth-card glass-card">
          <h1>Not Signed In</h1>
          <p>Please log in to access privacy settings.</p>
        </div>
      </div>
    );
  }

  function handleClear() {
    clearHistory(user.email);
    setUsageCount(getUsageCount(user.email));
    setShowConfirm(false);
    setCleared(true);
  }

  return (
    <div className="page-container-narrow">
      <div className="auth-card glass-card">
        <h1>Privacy Settings</h1>
        <p>Manage your data and preferences</p>

        <div style={{ textAlign: 'left' }}>
          <h3 style={{ fontSize: 'var(--font-size-base)', marginBottom: 12 }}>Analysis History</h3>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-light)', marginBottom: 16 }}>
            Your analysis history is stored in this browser only. It is not sent to our servers.
            Clearing it removes the history from this device but does not reset your plan usage count
            ({usageCount} {usageCount === 1 ? 'analysis' : 'analyses'} used).
          </p>

          {cleared && (
            <div className="alert alert-success" style={{ marginBottom: 16 }}>
              History cleared on this device.
            </div>
          )}

          {!showConfirm ? (
            <button
              className="btn btn-outline"
              onClick={() => { setShowConfirm(true); setCleared(false); }}
              style={{ width: '100%' }}
            >
              Clear history on this device
            </button>
          ) : (
            <div style={{ padding: 16, background: 'rgba(231, 76, 60, 0.05)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(231, 76, 60, 0.15)' }}>
              <p style={{ fontSize: 'var(--font-size-sm)', marginBottom: 12 }}>
                This will remove your analysis history from this browser. This cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary" onClick={handleClear} style={{ background: 'var(--color-danger)', flex: 1 }}>
                  Yes, clear history
                </button>
                <button className="btn btn-outline" onClick={() => setShowConfirm(false)} style={{ flex: 1 }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
