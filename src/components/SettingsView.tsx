import React, { useState, useEffect } from 'react';
import {
  Settings,
  Lock,
  Download,
  Upload,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Check,
  Sparkles,
  RefreshCw,
  FileText,
  FileSpreadsheet,
  Mail,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Fingerprint,
  Laptop,
  Smartphone,
  Key,
  Trash2,
  Edit2,
  Plus,
  Shield,
  Cpu,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useVault } from '../context/VaultContext';
import { api } from '../lib/api';
import { evaluatePasswordClient } from '../lib/crypto-utils';
import {
  registerWebAuthnDevice,
  authenticateWithWebAuthn,
  checkBiometricCapabilities,
  BiometricCapability,
} from '../lib/webauthn-client';
import { WebAuthnCredentialItem } from '../types';

export const SettingsView: React.FC = () => {
  const { user, updateSettings, webAuthnCredentials, refreshWebAuthnCredentials } = useAuth();
  const { refreshVault } = useVault();

  // Settings states
  const [autoLockMinutes, setAutoLockMinutes] = useState(user?.settings?.autoLockMinutes || 15);
  const [clipboardClearSeconds, setClipboardClearSeconds] = useState(user?.settings?.clipboardClearSeconds || 30);
  const [savedSettingsSuccess, setSavedSettingsSuccess] = useState(false);

  // WebAuthn Biometric & Security Key states
  const [biometricCaps, setBiometricCaps] = useState<BiometricCapability>({ supported: false, platformAvailable: false });
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceType, setNewDeviceType] = useState<'platform' | 'security_key'>('platform');
  const [isRegisteringWebAuthn, setIsRegisteringWebAuthn] = useState(false);
  const [webAuthnMessage, setWebAuthnMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [editingCredId, setEditingCredId] = useState<string | null>(null);
  const [editingCredName, setEditingCredName] = useState('');
  const [isTestingWebAuthn, setIsTestingWebAuthn] = useState(false);
  const [testWebAuthnResult, setTestWebAuthnResult] = useState<{ success: boolean; text: string } | null>(null);

  // Change master password states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changeError, setChangeError] = useState('');
  const [changeSuccess, setChangeSuccess] = useState(false);
  const [isChangingPass, setIsChangingPass] = useState(false);

  // Email & SMTP states
  const [smtpStatus, setSmtpStatus] = useState<{ isConfigured: boolean; user: string | null; provider: string | null } | null>(null);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [smtpMessage, setSmtpMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [testEmailRecipient, setTestEmailRecipient] = useState(user?.email || 'thrishanth468@gmail.com');
  const [testEmailSending, setTestEmailSending] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string } | null>(null);

  // Export states
  const [exportFormat, setExportFormat] = useState<'json' | 'csv'>('json');
  const [isExporting, setIsExporting] = useState(false);

  // Import states
  const [importText, setImportText] = useState('');
  const [importCount, setImportCount] = useState<number | null>(null);
  const [importError, setImportError] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  const newPassStrength = evaluatePasswordClient(newMasterPassword);

  useEffect(() => {
    checkBiometricCapabilities().then(setBiometricCaps);
    refreshWebAuthnCredentials();
  }, [refreshWebAuthnCredentials]);

  const handleRegisterBiometric = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegisteringWebAuthn(true);
    setWebAuthnMessage(null);
    try {
      const defaultName = newDeviceType === 'platform'
        ? (navigator.platform.includes('Mac') ? 'MacBook Touch ID' : navigator.platform.includes('Win') ? 'Windows Hello' : 'Mobile Biometrics')
        : 'FIDO2 Security Key (YubiKey)';
      const label = newDeviceName.trim() || defaultName;

      const result = await registerWebAuthnDevice(label, newDeviceType);
      if (result.success) {
        setWebAuthnMessage({
          type: 'success',
          text: `"${label}" registered successfully! You can now unlock your vault with biometrics.`,
        });
        setNewDeviceName('');
        await refreshWebAuthnCredentials();
      } else {
        setWebAuthnMessage({
          type: 'error',
          text: result.error || 'Failed to register biometric authenticator.',
        });
      }
    } catch (err: any) {
      setWebAuthnMessage({ type: 'error', text: err.message || 'Registration failed.' });
    } finally {
      setIsRegisteringWebAuthn(false);
    }
  };

  const handleRenameCredential = async (id: string) => {
    if (!editingCredName.trim()) return;
    try {
      await api.updateWebAuthnCredentialName(id, editingCredName.trim());
      setEditingCredId(null);
      await refreshWebAuthnCredentials();
    } catch (err: any) {
      setWebAuthnMessage({ type: 'error', text: err.message || 'Failed to rename device.' });
    }
  };

  const handleDeleteCredential = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to revoke "${name}"? You will no longer be able to unlock your vault using this authenticator.`)) {
      return;
    }
    try {
      await api.deleteWebAuthnCredential(id);
      setWebAuthnMessage({ type: 'success', text: `Revoked authenticator "${name}".` });
      await refreshWebAuthnCredentials();
    } catch (err: any) {
      setWebAuthnMessage({ type: 'error', text: err.message || 'Failed to delete authenticator.' });
    }
  };

  const handleTestBiometric = async () => {
    setIsTestingWebAuthn(true);
    setTestWebAuthnResult(null);
    try {
      const res = await authenticateWithWebAuthn(user?.email);
      if (res.success) {
        setTestWebAuthnResult({
          success: true,
          text: 'Verified! System biometrics / security key authenticated successfully.',
        });
        await refreshWebAuthnCredentials();
      } else {
        setTestWebAuthnResult({
          success: false,
          text: res.error || 'Biometric test failed or was cancelled.',
        });
      }
    } catch (err: any) {
      setTestWebAuthnResult({
        success: false,
        text: err.message || 'Biometric verification test failed.',
      });
    } finally {
      setIsTestingWebAuthn(false);
    }
  };

  const fetchSmtpStatus = async () => {
    try {
      const res = await api.getSmtpStatus();
      setSmtpStatus(res);
      if (res.user && !smtpUser) {
        setSmtpUser(res.user);
      }
    } catch (err) {
      console.error('Failed to load SMTP status:', err);
    }
  };

  useEffect(() => {
    fetchSmtpStatus();
  }, []);

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmtpSaving(true);
    setSmtpMessage(null);
    try {
      const res = await api.saveSmtpConfig({
        user: smtpUser,
        pass: smtpPass,
      });

      if (res.verification.success) {
        setSmtpMessage({ type: 'success', text: `Connected! ${res.verification.message}` });
        setSmtpPass('');
        await fetchSmtpStatus();
      } else {
        setSmtpMessage({
          type: 'error',
          text: `Credentials saved, but verification failed: ${res.verification.errorDetails || res.verification.message}`,
        });
      }
    } catch (err: any) {
      setSmtpMessage({ type: 'error', text: err.message || 'Failed to save SMTP credentials' });
    } finally {
      setSmtpSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailRecipient) return;
    setTestEmailSending(true);
    setTestEmailResult(null);
    try {
      const res = await api.sendTestEmail(testEmailRecipient);
      setTestEmailResult({
        success: res.success,
        message: res.success ? res.message : (res.error || res.message),
      });
    } catch (err: any) {
      setTestEmailResult({
        success: false,
        message: err.message || 'Failed to send test email.',
      });
    } finally {
      setTestEmailSending(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      await updateSettings({
        autoLockMinutes: Number(autoLockMinutes),
        clipboardClearSeconds: Number(clipboardClearSeconds),
      });
      setSavedSettingsSuccess(true);
      setTimeout(() => setSavedSettingsSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to update settings:', err);
    }
  };

  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeError('');
    setChangeSuccess(false);

    if (newMasterPassword !== confirmNewPassword) {
      setChangeError('New passwords do not match');
      return;
    }

    if (newMasterPassword.length < 8) {
      setChangeError('Master password must be at least 8 characters long');
      return;
    }

    setIsChangingPass(true);
    try {
      await api.changeMasterPassword({
        currentPassword,
        newMasterPassword,
        confirmNewPassword,
      });
      setChangeSuccess(true);
      setCurrentPassword('');
      setNewMasterPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      setChangeError(err.message || 'Failed to change master password');
    } finally {
      setIsChangingPass(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const data = await api.exportVault(exportFormat);
      const blob = new Blob([data.content], {
        type: exportFormat === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', data.filename || `cipherguard_export.${exportFormat}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async () => {
    setImportError('');
    setImportCount(null);
    if (!importText.trim()) return;

    setIsImporting(true);
    try {
      let parsedItems: any[] = [];
      if (importText.trim().startsWith('[')) {
        parsedItems = JSON.parse(importText);
      } else {
        // Simple CSV parser
        const lines = importText.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim().toLowerCase());
        parsedItems = lines.slice(1).map(line => {
          const cols = line.split(',').map(c => c.replace(/^"|"$/g, '').trim());
          const obj: any = {};
          headers.forEach((h, idx) => {
            if (h.includes('title') || h.includes('name')) obj.title = cols[idx];
            else if (h.includes('url')) obj.url = cols[idx];
            else if (h.includes('user') || h.includes('email')) obj.username = cols[idx];
            else if (h.includes('pass')) obj.password = cols[idx];
            else if (h.includes('cat')) obj.category = cols[idx];
            else if (h.includes('note')) obj.notes = cols[idx];
          });
          return obj;
        });
      }

      const res = await api.importVault(parsedItems);
      setImportCount(res.count);
      setImportText('');
      await refreshVault();
    } catch (err: any) {
      setImportError(err.message || 'Invalid JSON/CSV payload.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl shadow-xl flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
          <Settings className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Security Preferences & Cryptography</h1>
          <p className="text-xs text-slate-400">
            Configure auto-lock timers, rotate master encryption key, and manage backup archives.
          </p>
        </div>
      </div>

      {/* 1. General Preferences */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
        <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
          <Lock className="w-4 h-4 text-cyan-400" />
          <h2 className="font-bold text-sm text-white">Session & Clipboard Security</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">
              Vault Inactivity Auto-Lock Timeout:
            </label>
            <select
              value={autoLockMinutes}
              onChange={(e) => setAutoLockMinutes(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value={5}>5 minutes</option>
              <option value={15}>15 minutes (Standard)</option>
              <option value={30}>30 minutes</option>
              <option value={60}>1 hour</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">
              Clipboard Auto-Clear Self-Destruct Timer:
            </label>
            <select
              value={clipboardClearSeconds}
              onChange={(e) => setClipboardClearSeconds(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value={10}>10 seconds (Maximum Security)</option>
              <option value={30}>30 seconds (Recommended)</option>
              <option value={60}>60 seconds</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={handleSaveSettings}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white font-bold text-xs shadow cursor-pointer transition active:scale-95"
          >
            {savedSettingsSuccess ? <Check className="w-4 h-4 text-white" /> : null}
            <span>{savedSettingsSuccess ? 'Preferences Saved!' : 'Save Preferences'}</span>
          </button>
        </div>
      </div>

      {/* 2. Biometric & Security Key Unlock (WebAuthn) */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
              <Fingerprint className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-white">Biometric & Security Keys (WebAuthn)</h2>
              <p className="text-[11px] text-slate-400">
                Unlock your encrypted vault using Touch ID, Face ID, Windows Hello, or FIDO2 Security Keys.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span
              className={`text-[10px] font-bold px-2.5 py-1 rounded-full border flex items-center space-x-1 ${
                biometricCaps.supported
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              }`}
            >
              <Cpu className="w-3 h-3" />
              <span>{biometricCaps.supported ? 'WebAuthn Supported' : 'WebAuthn Unavailable'}</span>
            </span>

            {webAuthnCredentials.length > 0 && (
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {webAuthnCredentials.length} {webAuthnCredentials.length === 1 ? 'Key Registered' : 'Keys Registered'}
              </span>
            )}
          </div>
        </div>

        {webAuthnMessage && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start space-x-2 ${
              webAuthnMessage.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            {webAuthnMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{webAuthnMessage.text}</span>
          </div>
        )}

        {/* Register New Biometric Device Form */}
        <form onSubmit={handleRegisterBiometric} className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
              <Plus className="w-3.5 h-3.5 text-cyan-400" />
              <span>Register New Authenticator or Passkey</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[11px] text-slate-400">Device / Key Label</label>
              <input
                type="text"
                placeholder="e.g. MacBook Pro Touch ID, YubiKey 5C, Windows Hello"
                value={newDeviceName}
                onChange={(e) => setNewDeviceName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Authenticator Type</label>
              <select
                value={newDeviceType}
                onChange={(e) => setNewDeviceType(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="platform">Touch ID / Face ID / Hello</option>
                <option value="security_key">FIDO2 Hardware Key</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between pt-1 gap-2">
            <p className="text-[10px] text-slate-500">
              Zero-knowledge: Public key is verified on server; your master encryption keys remain protected.
            </p>

            <button
              id="register-webauthn-btn"
              type="submit"
              disabled={isRegisteringWebAuthn}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-md cursor-pointer disabled:opacity-50 transition active:scale-95"
            >
              <Fingerprint className={`w-3.5 h-3.5 ${isRegisteringWebAuthn ? 'animate-spin' : ''}`} />
              <span>{isRegisteringWebAuthn ? 'Touch Sensor or Insert Key...' : 'Register Authenticator'}</span>
            </button>
          </div>
        </form>

        {/* Registered Devices List */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-300 block">Registered Authenticators & Passkeys</span>

          {webAuthnCredentials.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-1">
              <Fingerprint className="w-6 h-6 text-slate-600 mx-auto" />
              <p className="text-xs text-slate-400">No biometric authenticators or security keys registered yet.</p>
              <p className="text-[11px] text-slate-500">
                Register your device above to unlock your vault with 1-touch biometrics instead of typing your master password!
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {webAuthnCredentials.map((cred) => (
                <div
                  key={cred.id}
                  className="flex flex-wrap items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition gap-2"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                      {cred.deviceType === 'security_key' ? (
                        <Key className="w-4 h-4" />
                      ) : (
                        <Fingerprint className="w-4 h-4" />
                      )}
                    </div>

                    <div>
                      {editingCredId === cred.id ? (
                        <div className="flex items-center space-x-2">
                          <input
                            type="text"
                            value={editingCredName}
                            onChange={(e) => setEditingCredName(e.target.value)}
                            className="bg-slate-900 border border-cyan-500 rounded px-2 py-0.5 text-xs text-white focus:outline-none"
                            autoFocus
                          />
                          <button
                            onClick={() => handleRenameCredential(cred.id)}
                            className="text-[11px] text-cyan-400 hover:underline font-bold"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingCredId(null)}
                            className="text-[11px] text-slate-500 hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-slate-100">{cred.deviceName}</span>
                          <button
                            onClick={() => {
                              setEditingCredId(cred.id);
                              setEditingCredName(cred.deviceName);
                            }}
                            className="text-slate-500 hover:text-slate-300 transition"
                            title="Rename"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      <div className="text-[10px] text-slate-500 flex flex-wrap gap-2">
                        <span>Added: {new Date(cred.createdAt).toLocaleDateString()}</span>
                        {cred.lastUsedAt && (
                          <span>• Last used: {new Date(cred.lastUsedAt).toLocaleDateString()}</span>
                        )}
                        <span>• ID: <span className="font-mono text-slate-400">{cred.id.slice(0, 8)}...</span></span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleDeleteCredential(cred.id, cred.deviceName)}
                      className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[11px] font-semibold cursor-pointer transition"
                      title="Revoke authenticator"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Revoke</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Test Biometric Authentication */}
        {webAuthnCredentials.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              Want to verify your sensor or security key?
            </div>

            <button
              id="test-webauthn-btn"
              type="button"
              disabled={isTestingWebAuthn}
              onClick={handleTestBiometric}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 border border-slate-700 text-xs font-semibold cursor-pointer transition disabled:opacity-50"
            >
              <Fingerprint className={`w-3.5 h-3.5 ${isTestingWebAuthn ? 'animate-spin' : ''}`} />
              <span>{isTestingWebAuthn ? 'Verifying Sensor...' : 'Test Biometric Unlock'}</span>
            </button>
          </div>
        )}

        {testWebAuthnResult && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start space-x-2 ${
              testWebAuthnResult.success
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            {testWebAuthnResult.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{testWebAuthnResult.text}</span>
          </div>
        )}
      </div>

      {/* 3. Rotate Master Encryption Password */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
        <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
          <KeyRound className="w-4 h-4 text-purple-400" />
          <h2 className="font-bold text-sm text-white">Rotate Master Encryption Key</h2>
        </div>

        <p className="text-xs text-slate-400">
          Changing your master password will safely decrypt and re-encrypt all stored vault records with a newly derived 256-bit PBKDF2 key.
        </p>

        {changeError && (
          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs">
            {changeError}
          </div>
        )}

        {changeSuccess && (
          <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Master password updated and vault successfully re-encrypted with AES-256-GCM!</span>
          </div>
        )}

        <form onSubmit={handleChangeMasterPassword} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Current Master Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">New Master Password</label>
              <input
                type="password"
                required
                value={newMasterPassword}
                onChange={(e) => setNewMasterPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Confirm New Master Password</label>
              <input
                type="password"
                required
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {newMasterPassword && (
            <div className="text-[11px] text-slate-400 flex items-center space-x-2">
              <span>Entropy: <strong>{newPassStrength.metrics.entropyBits} bits</strong></span>
              <span>• Crack time: <strong>{newPassStrength.crackTimeDisplay}</strong></span>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isChangingPass || !currentPassword || !newMasterPassword}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow cursor-pointer disabled:opacity-50 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChangingPass ? 'animate-spin' : ''}`} />
              <span>{isChangingPass ? 'Re-encrypting Vault...' : 'Rotate & Re-encrypt Vault'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 3. Email & 2FA Dispatch Security */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Mail className="w-4 h-4 text-cyan-400" />
            <h2 className="font-bold text-sm text-white">Gmail Delivery & 2FA Dispatch Security</h2>
          </div>
          <span
            className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
              smtpStatus?.isConfigured
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
          >
            {smtpStatus?.isConfigured ? '✅ Live Gmail Dispatch Active' : '⚡ Setup Gmail App Password'}
          </span>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          CipherGuard uses out-of-band 2-Step Authentication. Verification codes are delivered directly to your Gmail inbox. To enable direct live email delivery from your own Google Account:
        </p>

        {/* 3-Step Google App Password Instructions */}
        <div className="bg-slate-950/80 rounded-xl p-4 border border-slate-800 space-y-2 text-xs text-slate-300">
          <div className="font-semibold text-cyan-300 flex items-center space-x-1.5">
            <span>How to generate a Google App Password (1 minute):</span>
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-slate-400 pl-1 text-[11px] leading-relaxed">
            <li>
              Go to your{' '}
              <a
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-400 underline inline-flex items-center space-x-0.5"
              >
                <span>Google Account Security page</span>
                <ExternalLink className="w-2.5 h-2.5 ml-0.5" />
              </a>{' '}
              and verify <strong>2-Step Verification</strong> is ON.
            </li>
            <li>
              Search for or click on{' '}
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-400 underline inline-flex items-center space-x-0.5"
              >
                <span>App Passwords</span>
                <ExternalLink className="w-2.5 h-2.5 ml-0.5" />
              </a>.
            </li>
            <li>Create an app name called "CipherGuard" and copy the generated <strong>16-character code</strong>.</li>
          </ol>
        </div>

        {smtpMessage && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start space-x-2 ${
              smtpMessage.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            {smtpMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{smtpMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveSmtp} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Your Gmail Address</label>
              <input
                type="email"
                required
                placeholder="e.g. thrishanth468@gmail.com"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">16-Character Google App Password</label>
              <input
                type="password"
                required={!smtpStatus?.isConfigured}
                placeholder="xxxx xxxx xxxx xxxx"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={smtpSaving || !smtpUser}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white font-bold text-xs shadow cursor-pointer disabled:opacity-50 transition"
            >
              <Mail className={`w-3.5 h-3.5 ${smtpSaving ? 'animate-spin' : ''}`} />
              <span>{smtpSaving ? 'Connecting & Verifying...' : 'Save & Verify Gmail Delivery'}</span>
            </button>
          </div>
        </form>

        {/* Live Test Email Sender */}
        <div className="pt-4 border-t border-slate-800/80 space-y-3">
          <div className="flex justify-between items-center text-xs">
            <span className="font-semibold text-slate-300">Send Live Test Email to Verify Inbox Receipt:</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              placeholder="Recipient email address (e.g. thrishanth468@gmail.com)"
              value={testEmailRecipient}
              onChange={(e) => setTestEmailRecipient(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
            />
            <button
              type="button"
              disabled={testEmailSending || !testEmailRecipient}
              onClick={handleSendTestEmail}
              className="flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 border border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50 transition"
            >
              <Send className={`w-3.5 h-3.5 ${testEmailSending ? 'animate-spin' : ''}`} />
              <span>{testEmailSending ? 'Sending to Gmail...' : 'Send Test Email'}</span>
            </button>
          </div>

          {testEmailResult && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                testEmailResult.success
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
              }`}
            >
              {testEmailResult.message}
            </div>
          )}
        </div>
      </div>

      {/* 4. Export & Backup */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
        <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
          <Download className="w-4 h-4 text-emerald-400" />
          <h2 className="font-bold text-sm text-white">Export & Backup Vault</h2>
        </div>

        <p className="text-xs text-slate-400">
          Generate an offline backup of your credentials. Keep exported files securely stored.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <label className="flex items-center space-x-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="radio"
                name="export-fmt"
                checked={exportFormat === 'json'}
                onChange={() => setExportFormat('json')}
                className="accent-cyan-500"
              />
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              <span>JSON Backup</span>
            </label>

            <label className="flex items-center space-x-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="radio"
                name="export-fmt"
                checked={exportFormat === 'csv'}
                onChange={() => setExportFormat('csv')}
                className="accent-cyan-500"
              />
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>CSV Spreadsheet</span>
            </label>
          </div>

          <button
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer transition shadow"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isExporting ? 'Preparing Archive...' : 'Download Vault Backup'}</span>
          </button>
        </div>
      </div>

      {/* 4. Import Archive */}
      <div className="bg-slate-900/90 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-lg">
        <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
          <Upload className="w-4 h-4 text-cyan-400" />
          <h2 className="font-bold text-sm text-white">Import Credentials (JSON or CSV)</h2>
        </div>

        <p className="text-xs text-slate-400">
          Paste JSON array or CSV records. Each imported password will be immediately AES-256 encrypted.
        </p>

        {importError && (
          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs">
            {importError}
          </div>
        )}

        {importCount !== null && (
          <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs">
            Successfully imported and AES-256 encrypted {importCount} credentials into your vault!
          </div>
        )}

        <div className="space-y-2">
          <textarea
            rows={4}
            placeholder='Paste JSON array: [{"title":"Work Email","username":"me@company.com","password":"SecretPassword123!","category":"Work"}]'
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          />

          <div className="flex justify-end">
            <button
              onClick={handleImport}
              disabled={isImporting || !importText.trim()}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white font-bold text-xs shadow cursor-pointer disabled:opacity-50 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isImporting ? 'Encrypting & Storing...' : 'Import & Encrypt Vault Items'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
