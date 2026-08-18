import {
  UserProfile,
  DecryptedVaultItem,
  VaultHygieneSummary,
  AuditLogItem,
  PasswordStrengthReport,
  WebAuthnCredentialItem,
} from '../types';

const TOKEN_KEY = 'cipherguard_session_jwt';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string, remember = true): void {
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function removeStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      removeStoredToken();
      // Dispatch custom event for auth timeout / invalidation
      window.dispatchEvent(new Event('auth:unauthorized'));
    }
    throw new Error(data.error || `HTTP error ${response.status}`);
  }

  return data as T;
}

export const api = {
  // Auth
  register: (payload: { name: string; email: string; masterPassword: string; confirmMasterPassword: string }) =>
    request<{ message: string; token: string; user: UserProfile; emergencyRecoveryKey: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; masterPassword: string }) =>
    request<{
      message: string;
      requiresOtp?: boolean;
      sessionId?: string;
      maskedEmail?: string;
      email?: string;
      expiresInSeconds?: number;
      deliveryMethod?: 'gmail_smtp' | 'custom_smtp' | 'server_dispatch';
      deliveryStatus?: string;
      deliveryError?: string;
      smtpAuthFailed?: boolean;
      backupOtpCode?: string;
      isSmtpConfigured?: boolean;
      token?: string;
      user?: UserProfile;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyOtp: (payload: { sessionId: string; otpCode: string }) =>
    request<{ message: string; token: string; user: UserProfile }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resendOtp: (payload: { sessionId?: string; email?: string }) =>
    request<{
      message: string;
      sessionId: string;
      maskedEmail: string;
      expiresInSeconds: number;
      deliveryMethod?: 'gmail_smtp' | 'custom_smtp' | 'server_dispatch';
      deliveryStatus?: string;
      deliveryError?: string;
      smtpAuthFailed?: boolean;
      backupOtpCode?: string;
      isSmtpConfigured?: boolean;
    }>('/api/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  emergencyUnlock: (payload: { email: string; masterPassword: string; recoveryKey: string }) =>
    request<{ message: string; token: string; user: UserProfile }>('/api/auth/emergency-unlock', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSmtpStatus: () =>
    request<{
      isConfigured: boolean;
      user: string | null;
      provider: 'gmail' | 'smtp' | null;
      host?: string;
      updatedAt?: string;
      message?: string;
    }>('/api/auth/smtp-status'),

  saveSmtpConfig: (payload: { user: string; pass: string; host?: string; port?: number }) =>
    request<{
      message: string;
      verification: { success: boolean; message: string; user?: string; errorDetails?: string };
      isConfigured: boolean;
      user: string;
    }>('/api/auth/smtp-config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  clearSmtpConfig: () =>
    request<{ message: string }>('/api/auth/smtp-config', {
      method: 'DELETE',
    }),

  sendTestEmail: (recipientEmail: string) =>
    request<{ success: boolean; message: string; error?: string }>('/api/auth/test-email', {
      method: 'POST',
      body: JSON.stringify({ recipientEmail }),
    }),

  getMe: () =>
    request<{ user: UserProfile }>('/api/auth/me'),

  verifyMaster: (masterPassword: string) =>
    request<{ verified: boolean }>('/api/auth/verify-master', {
      method: 'POST',
      body: JSON.stringify({ masterPassword }),
    }),

  updateSettings: (settings: any) =>
    request<{ message: string; settings: any; name?: string }>('/api/auth/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  changeMasterPassword: (payload: { currentPassword: string; newMasterPassword: string; confirmNewPassword: string }) =>
    request<{ message: string; token: string }>('/api/auth/change-master', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Vault
  getVaultItems: () =>
    request<{ items: DecryptedVaultItem[]; summary: VaultHygieneSummary }>('/api/vault'),

  createVaultItem: (payload: Partial<DecryptedVaultItem>) =>
    request<{ message: string; item: DecryptedVaultItem }>('/api/vault', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateVaultItem: (id: string, payload: Partial<DecryptedVaultItem>) =>
    request<{ message: string; item: DecryptedVaultItem }>(`/api/vault/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteVaultItem: (id: string) =>
    request<{ message: string }>(`/api/vault/${id}`, {
      method: 'DELETE',
    }),

  batchBreachScan: () =>
    request<{ items: DecryptedVaultItem[]; summary: VaultHygieneSummary; message: string }>('/api/vault/batch-breach-scan', {
      method: 'POST',
    }),

  exportVault: (format: 'json' | 'csv' = 'json') =>
    request<{ format: string; content: string; filename: string }>('/api/vault/export', {
      method: 'POST',
      body: JSON.stringify({ format }),
    }),

  importVault: (items: any[]) =>
    request<{ message: string; count: number }>('/api/vault/import', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  getAuditLogs: () =>
    request<{ logs: AuditLogItem[] }>('/api/vault/audit-logs'),

  // Security Lab
  analyzePassword: (password: string, userInputs: string[] = []) =>
    request<PasswordStrengthReport>('/api/security/analyze', {
      method: 'POST',
      body: JSON.stringify({ password, userInputs }),
    }),

  checkBreach: (password: string) =>
    request<{ breached: boolean; count: number }>('/api/security/check-breach', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  generatePassphrase: (options: { wordsCount?: number; separator?: string; capitalize?: boolean; includeNumber?: boolean }) =>
    request<{ passphrase: string; strength: PasswordStrengthReport; entropy: number }>('/api/security/generate-passphrase', {
      method: 'POST',
      body: JSON.stringify(options),
    }),

  getAIRemediationAdvice: (auditSummary: VaultHygieneSummary, weakServices: string[]) =>
    request<{ advice: string }>('/api/security/ai-hygiene-remediation', {
      method: 'POST',
      body: JSON.stringify({ auditSummary, weakServices }),
    }),

  // WebAuthn Biometrics & Security Keys
  getWebAuthnRegisterOptions: () =>
    request<{ sessionId: string; options: any }>('/api/webauthn/register/options', {
      method: 'POST',
    }),

  verifyWebAuthnRegistration: (payload: {
    sessionId: string;
    registrationResponse: any;
    deviceLabel?: string;
    deviceType?: string;
  }) =>
    request<{ message: string; credential: WebAuthnCredentialItem }>('/api/webauthn/register/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getWebAuthnAuthOptions: (email?: string) =>
    request<{ sessionId: string; options: any }>('/api/webauthn/authenticate/options', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  verifyWebAuthnAuthentication: (payload: { sessionId: string; authenticationResponse: any }) =>
    request<{
      message: string;
      token: string;
      user: UserProfile;
      credential: { id: string; deviceName: string };
    }>('/api/webauthn/authenticate/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getWebAuthnCredentials: () =>
    request<{ credentials: WebAuthnCredentialItem[] }>('/api/webauthn/credentials'),

  updateWebAuthnCredentialName: (id: string, deviceName: string) =>
    request<{ message: string }>(`/api/webauthn/credentials/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ deviceName }),
    }),

  deleteWebAuthnCredential: (id: string) =>
    request<{ message: string }>(`/api/webauthn/credentials/${id}`, {
      method: 'DELETE',
    }),
};
