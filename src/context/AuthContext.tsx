import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { UserProfile, UserSettings, WebAuthnCredentialItem } from '../types';
import { api, getStoredToken, setStoredToken, removeStoredToken } from '../lib/api';
import {
  authenticateWithWebAuthn,
  checkBiometricCapabilities,
  BiometricCapability,
} from '../lib/webauthn-client';

export interface OtpChallengeData {
  sessionId: string;
  maskedEmail: string;
  email?: string;
  expiresInSeconds: number;
  deliveryMethod?: 'gmail_smtp' | 'custom_smtp' | 'server_dispatch';
  deliveryStatus?: string;
  deliveryError?: string;
  smtpAuthFailed?: boolean;
  backupOtpCode?: string;
  isSmtpConfigured?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isLocked: boolean;
  emergencyKey: string | null;
  biometricCapabilities: BiometricCapability;
  webAuthnCredentials: WebAuthnCredentialItem[];
  hasRegisteredBiometrics: boolean;
  clearEmergencyKey: () => void;
  initiateLogin: (email: string, masterPassword: string) => Promise<{ requiresOtp: boolean; otpData: OtpChallengeData }>;
  verifyLoginOtp: (sessionId: string, otpCode: string, remember?: boolean) => Promise<void>;
  resendLoginOtp: (sessionId: string, email?: string) => Promise<OtpChallengeData>;
  emergencyUnlock: (email: string, masterPassword: string, recoveryKey: string) => Promise<void>;
  login: (email: string, masterPassword: string, remember?: boolean) => Promise<void>;
  register: (name: string, email: string, masterPassword: string, confirmMasterPassword: string) => Promise<void>;
  logout: () => void;
  lockVault: () => void;
  unlockVault: (masterPassword: string) => Promise<boolean>;
  unlockWithBiometrics: () => Promise<{ success: boolean; error?: string }>;
  loginWithBiometrics: (email?: string) => Promise<{ success: boolean; error?: string }>;
  refreshWebAuthnCredentials: () => Promise<void>;
  updateSettings: (settings: Partial<UserSettings> & { name?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [emergencyKey, setEmergencyKey] = useState<string | null>(null);
  const [webAuthnCredentials, setWebAuthnCredentials] = useState<WebAuthnCredentialItem[]>([]);
  const [biometricCapabilities, setBiometricCapabilities] = useState<BiometricCapability>({
    supported: false,
    platformAvailable: false,
  });

  // Inactivity timer tracking
  const [lastActivity, setLastActivity] = useState<number>(Date.now());

  // Check biometric capability on mount
  useEffect(() => {
    checkBiometricCapabilities().then(setBiometricCapabilities);
  }, []);

  const refreshWebAuthnCredentials = useCallback(async () => {
    try {
      const res = await api.getWebAuthnCredentials();
      setWebAuthnCredentials(res.credentials || []);
    } catch {
      // Non-fatal if logged out
    }
  }, []);

  const logout = useCallback(() => {
    removeStoredToken();
    setUser(null);
    setIsLocked(false);
    setEmergencyKey(null);
    setWebAuthnCredentials([]);
  }, []);

  const lockVault = useCallback(() => {
    setIsLocked(true);
  }, []);

  const checkAuth = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const { user: profile } = await api.getMe();
      setUser(profile);
      setIsLocked(false);
      refreshWebAuthnCredentials();
    } catch (err) {
      logout();
    } finally {
      setIsLoading(false);
    }
  }, [logout, refreshWebAuthnCredentials]);

  useEffect(() => {
    checkAuth();

    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [checkAuth, logout]);

  // Activity listeners for auto-lock
  useEffect(() => {
    if (!user || isLocked) return;

    const resetTimer = () => setLastActivity(Date.now());
    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('keydown', resetTimer);
    window.addEventListener('click', resetTimer);

    const autoLockMinutes = user.settings?.autoLockMinutes || 15;
    const interval = setInterval(() => {
      const idleTime = Date.now() - lastActivity;
      if (idleTime > autoLockMinutes * 60 * 1000) {
        lockVault();
      }
    }, 15000);

    return () => {
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keydown', resetTimer);
      window.removeEventListener('click', resetTimer);
      clearInterval(interval);
    };
  }, [user, isLocked, lastActivity, lockVault]);

  const initiateLogin = async (email: string, masterPassword: string): Promise<{ requiresOtp: boolean; otpData: OtpChallengeData }> => {
    setIsLoading(true);
    try {
      const data = await api.login({ email, masterPassword });
      if (data.requiresOtp && data.sessionId) {
        return {
          requiresOtp: true,
          otpData: {
            sessionId: data.sessionId,
            maskedEmail: data.maskedEmail || email,
            email: data.email || email,
            expiresInSeconds: data.expiresInSeconds || 300,
            deliveryMethod: data.deliveryMethod,
            deliveryStatus: data.deliveryStatus,
            deliveryError: data.deliveryError,
            smtpAuthFailed: data.smtpAuthFailed,
            backupOtpCode: data.backupOtpCode,
            isSmtpConfigured: data.isSmtpConfigured,
          },
        };
      }
      if (data.token && data.user) {
        setStoredToken(data.token, true);
        setUser(data.user);
        setIsLocked(false);
        refreshWebAuthnCredentials();
      }
      return {
        requiresOtp: false,
        otpData: {
          sessionId: '',
          maskedEmail: email,
          expiresInSeconds: 0,
        },
      };
    } finally {
      setIsLoading(false);
    }
  };

  const verifyLoginOtp = async (sessionId: string, otpCode: string, remember = true) => {
    setIsLoading(true);
    try {
      const data = await api.verifyOtp({ sessionId, otpCode });
      setStoredToken(data.token, remember);
      setUser(data.user);
      setIsLocked(false);
      setLastActivity(Date.now());
      refreshWebAuthnCredentials();
    } finally {
      setIsLoading(false);
    }
  };

  const resendLoginOtp = async (sessionId: string, email?: string): Promise<OtpChallengeData> => {
    const data = await api.resendOtp({ sessionId, email });
    return {
      sessionId: data.sessionId,
      maskedEmail: data.maskedEmail,
      expiresInSeconds: data.expiresInSeconds,
      deliveryMethod: data.deliveryMethod,
      deliveryStatus: data.deliveryStatus,
      deliveryError: data.deliveryError,
      smtpAuthFailed: data.smtpAuthFailed,
      backupOtpCode: data.backupOtpCode,
      isSmtpConfigured: data.isSmtpConfigured,
    };
  };

  const emergencyUnlock = async (email: string, masterPassword: string, recoveryKey: string) => {
    setIsLoading(true);
    try {
      const data = await api.emergencyUnlock({ email, masterPassword, recoveryKey });
      setStoredToken(data.token, true);
      setUser(data.user);
      setIsLocked(false);
      setLastActivity(Date.now());
      refreshWebAuthnCredentials();
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, masterPassword: string, remember = true) => {
    setIsLoading(true);
    try {
      const data = await api.login({ email, masterPassword });
      if (data.token && data.user) {
        setStoredToken(data.token, remember);
        setUser(data.user);
        setIsLocked(false);
        refreshWebAuthnCredentials();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name: string, email: string, masterPassword: string, confirmMasterPassword: string) => {
    setIsLoading(true);
    try {
      const data = await api.register({ name, email, masterPassword, confirmMasterPassword });
      setStoredToken(data.token, true);
      setUser(data.user);
      setIsLocked(false);
      if (data.emergencyRecoveryKey) {
        setEmergencyKey(data.emergencyRecoveryKey);
      }
      refreshWebAuthnCredentials();
    } finally {
      setIsLoading(false);
    }
  };

  const unlockVault = async (masterPassword: string): Promise<boolean> => {
    if (!user) return false;
    try {
      const res = await api.verifyMaster(masterPassword);
      if (res.verified) {
        setIsLocked(false);
        setLastActivity(Date.now());
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // WebAuthn Biometric & Security Key Unlock (Touch ID, Face ID, Windows Hello, YubiKey)
  const unlockWithBiometrics = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const email = user?.email;
      const result = await authenticateWithWebAuthn(email);
      if (result.success && result.token) {
        setIsLocked(false);
        setLastActivity(Date.now());
        if (result.user) {
          setUser(result.user);
        }
        return { success: true };
      }
      return { success: false, error: result.error || 'Biometric unlock failed.' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Biometric verification failed.' };
    }
  };

  // WebAuthn Passkey Login
  const loginWithBiometrics = async (email?: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const result = await authenticateWithWebAuthn(email);
      if (result.success && result.token && result.user) {
        setUser(result.user);
        setIsLocked(false);
        setLastActivity(Date.now());
        refreshWebAuthnCredentials();
        return { success: true };
      }
      return { success: false, error: result.error || 'Biometric login failed.' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Biometric login error.' };
    }
  };

  const updateSettings = async (settings: Partial<UserSettings> & { name?: string }) => {
    const res = await api.updateSettings(settings);
    if (user) {
      setUser({
        ...user,
        name: res.name || user.name,
        settings: res.settings,
      });
    }
  };

  const clearEmergencyKey = () => setEmergencyKey(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isLocked,
        emergencyKey,
        biometricCapabilities,
        webAuthnCredentials,
        hasRegisteredBiometrics: webAuthnCredentials.length > 0,
        clearEmergencyKey,
        initiateLogin,
        verifyLoginOtp,
        resendLoginOtp,
        emergencyUnlock,
        login,
        register,
        logout,
        lockVault,
        unlockVault,
        unlockWithBiometrics,
        loginWithBiometrics,
        refreshWebAuthnCredentials,
        updateSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

