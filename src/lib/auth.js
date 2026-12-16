// Authentication module — calls Lambda API backend

import { API_URL } from './constants.js';
import { getSession, setSession, clearSession } from './storage.js';

async function apiCall(path, body) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function apiGet(path) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return res.json();
}

async function apiPut(path, body) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function register({ email, password, firstName, lastName, accountType, companyName, companyAddress, position, phoneNumber, industryDomain, companySize, geographicArea, acceptTerms, consentTransfer, marketingOptIn, termsVersion, privacyVersion }) {
  try {
    const data = await apiCall('/auth/register', {
      email, password, firstName, lastName, accountType,
      companyName, companyAddress, position,
      phone_number: phoneNumber || undefined,
      industryDomain: industryDomain || undefined,
      companySize: companySize || undefined,
      geographicArea: geographicArea || undefined,
      acceptTerms, consentTransfer, marketingOptIn,
      termsVersion, privacyVersion,
    });
    if (data.error) {
      return { success: false, error: data.error };
    }
    return { success: true, email: data.email, otp_channel: data.otp_channel };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function verifyEmail(email, code) {
  try {
    const data = await apiCall('/auth/verify', { email, code });
    if (data.error) {
      return { success: false, error: data.error };
    }
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function resendCode(email) {
  try {
    const data = await apiCall('/auth/resend', { email });
    if (data.error) {
      return { success: false, error: data.error };
    }
    return { success: true, otp_channel: data.otp_channel };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function forgotPassword(email) {
  try {
    const data = await apiCall('/auth/forgot-password', { email });
    if (data.error) {
      return { success: false, error: data.error };
    }
    return { success: true, message: data.message, otp_channel: data.otp_channel };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function resetPassword(email, code, new_password) {
  try {
    const data = await apiCall('/auth/reset-password', { email, code, new_password });
    if (data.error) {
      return { success: false, error: data.error };
    }
    return { success: true, message: data.message };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function login(email, password) {
  try {
    const data = await apiCall('/auth/login', { email, password });
    if (data.error) {
      return { success: false, error: data.error };
    }
    // MFA required — don't set session yet
    if (data.mfaRequired) {
      return { success: false, mfaRequired: true, mfaToken: data.mfaToken, methods: data.methods };
    }
    // Consent required — don't set session yet
    if (data.consentRequired) {
      return {
        success: false,
        consentRequired: true,
        consentToken: data.consentToken,
        firstConsent: !!data.firstConsent,
        marketingOptIn: !!data.marketingOptIn,
      };
    }
    setSession(data.user);
    return { success: true, user: data.user, mfaSetupRequired: !!data.mfaSetupRequired };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function verifyMfa(mfaToken, code, method = 'totp') {
  try {
    const data = await apiCall('/auth/mfa/verify', { mfaToken, code, method });
    if (data.error) {
      return { success: false, error: data.error };
    }
    // Consent required after MFA
    if (data.consentRequired) {
      return {
        success: false,
        consentRequired: true,
        consentToken: data.consentToken,
        firstConsent: !!data.firstConsent,
        marketingOptIn: !!data.marketingOptIn,
      };
    }
    setSession(data.user);
    return { success: true, user: data.user };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function sendMfaOtp(mfaToken) {
  try {
    const data = await apiCall('/auth/mfa/send-otp', { mfaToken });
    if (data.error) {
      return { success: false, error: data.error };
    }
    return { success: true, channels: data.channels, message: data.message };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function setupTotp(email) {
  try {
    const data = await apiCall('/auth/mfa/totp/setup', { email });
    if (data.error) return { success: false, error: data.error };
    return { success: true, secret: data.secret, otpauthUri: data.otpauthUri };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function verifyTotpSetup(email, code) {
  try {
    const data = await apiCall('/auth/mfa/totp/verify-setup', { email, code });
    if (data.error) return { success: false, error: data.error };
    // Update session with mfaEnabled
    const session = getSession();
    if (session) setSession({ ...session, mfaEnabled: true });
    return { success: true, recoveryCodes: data.recoveryCodes };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function disableTotp(email, password) {
  try {
    const data = await apiCall('/auth/mfa/totp/disable', { email, password });
    if (data.error) return { success: false, error: data.error };
    const session = getSession();
    if (session) setSession({ ...session, mfaEnabled: false });
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function getMfaStatus(email) {
  try {
    const data = await apiCall('/auth/mfa/status', { email });
    if (data.error) return { success: false, error: data.error };
    return {
      success: true,
      totpEnabled: data.totpEnabled,
      webauthnEnabled: data.webauthnEnabled,
      webauthnCredentials: data.webauthnCredentials || [],
      recoveryCodesRemaining: data.recoveryCodesRemaining,
    };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

// --- WebAuthn API calls ---

export async function getWebAuthnRegisterOptions(email) {
  try {
    const data = await apiCall('/auth/mfa/webauthn/register-options', { email });
    if (data.error) return { success: false, error: data.error };
    return { success: true, options: data };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function verifyWebAuthnRegistration(email, credential, friendlyName) {
  try {
    const data = await apiCall('/auth/mfa/webauthn/register-verify', { email, credential, friendlyName });
    if (data.error) return { success: false, error: data.error };
    const session = getSession();
    if (session) setSession({ ...session, mfaEnabled: true });
    return { success: true, credentialId: data.credentialId, recoveryCodes: data.recoveryCodes };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function getWebAuthnAuthOptions(mfaToken) {
  try {
    const data = await apiCall('/auth/mfa/webauthn/auth-options', { mfaToken });
    if (data.error) return { success: false, error: data.error };
    return { success: true, options: data };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function verifyWebAuthnAuth(mfaToken, credential) {
  try {
    const data = await apiCall('/auth/mfa/webauthn/auth-verify', { mfaToken, credential });
    if (data.error) return { success: false, error: data.error };
    // Consent required after WebAuthn
    if (data.consentRequired) {
      return {
        success: false,
        consentRequired: true,
        consentToken: data.consentToken,
        firstConsent: !!data.firstConsent,
        marketingOptIn: !!data.marketingOptIn,
      };
    }
    setSession(data.user);
    return { success: true, user: data.user };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function removeWebAuthnCredential(email, credentialId, password) {
  try {
    const data = await apiCall('/auth/mfa/webauthn/remove', { email, credentialId, password });
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export async function regenerateRecoveryCodes(email, password) {
  try {
    const data = await apiCall('/auth/mfa/recovery-codes/regenerate', { email, password });
    if (data.error) return { success: false, error: data.error };
    return { success: true, recoveryCodes: data.recoveryCodes };
  } catch {
    return { success: false, error: 'Unable to connect to server. Please try again.' };
  }
}

export function logout() {
  clearSession();
}

export function getCurrentUser() {
  return getSession();
}

export function isAuthenticated() {
  return getSession() !== null;
}

export function upgradeUserPlan(email, plan) {
  const session = getSession();
  if (session && session.email.toLowerCase() === email.toLowerCase()) {
    setSession({ ...session, plan });
  }
  return true;
}

// Admin API calls

export async function fetchAdminUsers() {
  try {
    const data = await apiGet('/admin/users');
    if (data.error) return { success: false, error: data.error };
    return { success: true, users: data.users };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function updateUserStatus(email, status) {
  try {
    const data = await apiPut(`/admin/users/${encodeURIComponent(email)}/status`, { status });
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function updateUserRole(email, role) {
  try {
    const data = await apiPut(`/admin/users/${encodeURIComponent(email)}/role`, { role });
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function fetchAdminStats() {
  try {
    const data = await apiGet('/admin/stats');
    if (data.error) return { success: false, error: data.error };
    return { success: true, stats: data.stats };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function sendCredentials(email) {
  try {
    const data = await apiCall('/admin/send-credentials', { email });
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function inviteUser({ email, firstName, lastName, accountType, companyName, role }) {
  try {
    const data = await apiCall('/admin/invite', { email, firstName, lastName, accountType, companyName, role });
    if (data.error) return { success: false, error: data.error };
    return { success: true, message: data.message, inviteUrl: data.inviteUrl };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function editUser(email, fields) {
  try {
    const data = await apiPut(`/admin/users/${encodeURIComponent(email)}/edit`, fields);
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function deleteUser(email) {
  try {
    const res = await fetch(`${API_URL}/admin/users/${encodeURIComponent(email)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json();
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

// --- Bank Rates API ---

async function apiDelete(path) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  });
  return res.json();
}

export async function fetchBankRates() {
  try {
    const data = await apiGet('/admin/bank-rates');
    if (data.error) return { success: false, error: data.error };
    return { success: true, rates: data.rates || [] };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function addBankRate({ name, odAPR, currency, country, aliases, type }) {
  try {
    const data = await apiCall('/admin/bank-rates', { name, odAPR, currency, country, aliases, type });
    if (data.error) return { success: false, error: data.error };
    return { success: true, rate: data };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function updateBankRate(id, fields) {
  try {
    const data = await apiPut(`/admin/bank-rates/${encodeURIComponent(id)}`, fields);
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function deleteBankRate(id) {
  try {
    const data = await apiDelete(`/admin/bank-rates/${encodeURIComponent(id)}`);
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

// --- Bank Templates API ---

export async function fetchBankTemplates() {
  try {
    const data = await apiGet('/admin/bank-templates');
    if (data.error) return { success: false, error: data.error };
    return { success: true, templates: data.templates || [] };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function saveBankTemplate(template) {
  try {
    const data = await apiCall('/admin/bank-templates', template);
    if (data.error) return { success: false, error: data.error };
    return { success: true, template: data };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function deleteBankTemplate(slug) {
  try {
    const data = await apiDelete(`/admin/bank-templates/${encodeURIComponent(slug)}`);
    if (data.error) return { success: false, error: data.error };
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function acceptInvite(token, password, consentFields) {
  try {
    const data = await apiCall('/auth/accept-invite', { token, password, ...consentFields });
    if (data.error) return { success: false, error: data.error };
    setSession(data.user);
    return { success: true, user: data.user, mfaSetupRequired: !!data.mfaSetupRequired };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function submitConsent(consentToken, consentPayload) {
  try {
    const data = await apiCall('/auth/consent', { consentToken, ...consentPayload });
    if (data.error) return { success: false, error: data.error };
    setSession(data.user);
    return { success: true, user: data.user };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

// --- Integration Config API ---

export async function fetchIntegrationConfig(provider) {
  try {
    const data = await apiGet(`/admin/config/${provider}`);
    if (data.error) return { success: false, error: data.error };
    return { success: true, provider: data.provider, configured: data.configured, config: data.config || {} };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function saveIntegrationConfig(provider, config) {
  try {
    const data = await apiPut(`/admin/config/${provider}`, config);
    if (data.error) return { success: false, error: data.error };
    return { success: true, provider: data.provider, configured: data.configured, config: data.config || {} };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function fetchPublicPaymentConfig() {
  try {
    const data = await apiGet('/config/payment');
    return {
      success: true,
      stripe: data.stripe || { configured: false },
      mpesa: data.mpesa || { configured: false },
      pesapal: data.pesapal || { configured: false },
    };
  } catch {
    return { success: false, stripe: { configured: false }, mpesa: { configured: false }, pesapal: { configured: false } };
  }
}

// --- Pricing Plans API ---

export async function fetchPlans() {
  try {
    const data = await apiGet('/config/plans');
    if (data.error) return { success: false, error: data.error };
    return { success: true, plans: data.plans || [] };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}

export async function savePlans(plans) {
  try {
    const data = await apiPut('/admin/config/plans', { plans });
    if (data.error) return { success: false, error: data.error };
    return { success: true, plans: data.plans || [] };
  } catch {
    return { success: false, error: 'Unable to connect to server.' };
  }
}
