import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Mail,
  User,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Clock,
  ExternalLink,
  Send,
  LifeBuoy,
  ChevronDown,
  ChevronUp,
  Fingerprint,
  Cpu,
  Key,
} from 'lucide-react';
import { useAuth, OtpChallengeData } from '../context/AuthContext';
import { evaluatePasswordClient } from '../lib/crypto-utils';
import { api } from '../lib/api';

export const AuthModal: React.FC = () => {
  const {
    isAuthenticated,
    isLocked,
    initiateLogin,
    verifyLoginOtp,
    resendLoginOtp,
    emergencyUnlock,
    register,
    unlockVault,
    unlockWithBiometrics,
    loginWithBiometrics,
    biometricCapabilities,
    webAuthnCredentials,
    hasRegisteredBiometrics,
    logout,
    user,
    emergencyKey,
    clearEmergencyKey,
  } = useAuth();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginStep, setLoginStep] = useState<'credentials' | 'otp'>('credentials');

  // Form states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP Challenge State
  const [otpChallenge, setOtpChallenge] = useState<OtpChallengeData | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpTimerSeconds, setOtpTimerSeconds] = useState<number>(300);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [resendSuccessMessage, setResendSuccessMessage] = useState<string>('');

  // Emergency Recovery Unlock
  const [showEmergencyUnlock, setShowEmergencyUnlock] = useState(false);
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [emergencyMasterPass, setEmergencyMasterPass] = useState('');

  // Quick Gmail Assistant in 2FA screen
  const [showGmailAssistant, setShowGmailAssistant] = useState(false);
  const [gmailUser, setGmailUser] = useState('');
  const [gmailAppPass, setGmailAppPass] = useState('');
  const [gmailConfigSaving, setGmailConfigSaving] = useState(false);
  const [gmailConfigMessage, setGmailConfigMessage] = useState<string | null>(null);

  // Lock screen unlock state
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isBiometricUnlocking, setIsBiometricUnlocking] = useState(false);
  const [biometricStatusMsg, setBiometricStatusMsg] = useState('');

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Input refs for 6-digit OTP fields
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Strength check for registration master password
  const masterStrength = evaluatePasswordClient(masterPassword);

  // Countdown timer for OTP expiration
  useEffect(() => {
    if (loginStep !== 'otp' || !otpChallenge) return;

    const timer = setInterval(() => {
      setOtpTimerSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loginStep, otpChallenge]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const cd = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(cd);
  }, [resendCooldown]);

  // Auto-focus first OTP input when transitioning to OTP step
  useEffect(() => {
    if (loginStep === 'otp') {
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 100);
    }
  }, [loginStep]);

  // 1. If vault is locked (due to timeout or manual lock)
  if (isAuthenticated && isLocked) {
    const handleBiometricUnlock = async () => {
      setUnlockError('');
      setBiometricStatusMsg('Touch your sensor or insert your Security Key...');
      setIsBiometricUnlocking(true);
      try {
        const result = await unlockWithBiometrics();
        if (!result.success) {
          setUnlockError(result.error || 'Biometric verification failed.');
        } else {
          setUnlockPassword('');
        }
      } catch (err: any) {
        setUnlockError(err.message || 'Biometric verification failed.');
      } finally {
        setIsBiometricUnlocking(false);
        setBiometricStatusMsg('');
      }
    };

    const handleUnlockSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setUnlockError('');
      setIsUnlocking(true);
      try {
        const success = await unlockVault(unlockPassword);
        if (!success) {
          setUnlockError('Incorrect master password. Access denied.');
        } else {
          setUnlockPassword('');
        }
      } catch (err: any) {
        setUnlockError(err.message || 'Unlock failed');
      } finally {
        setIsUnlocking(false);
      }
    };

    const hasBiometrics = hasRegisteredBiometrics || biometricCapabilities.supported;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-md">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-8 shadow-2xl space-y-6 text-center animate-in fade-in zoom-in-95">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/10">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-bold text-white">Vault Encrypted & Locked</h2>
            <p className="text-xs text-slate-400">
              Welcome back, <strong className="text-slate-200">{user?.name}</strong>. Authenticate to decrypt your AES-256 vault.
            </p>
          </div>

          {unlockError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-300">
              {unlockError}
            </div>
          )}

          {/* WebAuthn Biometric / Security Key Unlock Action */}
          {hasBiometrics && (
            <div className="space-y-3 p-4 rounded-2xl bg-slate-950/80 border border-cyan-500/20">
              <div className="flex items-center justify-center space-x-2 text-cyan-400">
                <Fingerprint className={`w-5 h-5 ${isBiometricUnlocking ? 'animate-pulse text-cyan-300' : ''}`} />
                <span className="text-xs font-bold uppercase tracking-wider">Fast Biometric Unlock</span>
              </div>

              <p className="text-[11px] text-slate-400">
                Unlock instantly using Touch ID, Face ID, Windows Hello, or FIDO2 Security Key.
              </p>

              <button
                id="biometric-unlock-vault-btn"
                type="button"
                onClick={handleBiometricUnlock}
                disabled={isBiometricUnlocking || isUnlocking}
                className="w-full py-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 font-bold text-xs shadow-md cursor-pointer transition active:scale-95 flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Fingerprint className={`w-4 h-4 ${isBiometricUnlocking ? 'animate-spin' : ''}`} />
                <span>
                  {isBiometricUnlocking
                    ? (biometricStatusMsg || 'Verifying Biometrics...')
                    : 'Unlock with Touch ID / Face ID / Passkey'}
                </span>
              </button>
            </div>
          )}

          {hasBiometrics && (
            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-800 w-full"></div>
              <span className="bg-slate-900 px-3 text-[10px] text-slate-500 uppercase tracking-widest font-mono shrink-0">
                Or Master Password
              </span>
              <div className="border-t border-slate-800 w-full"></div>
            </div>
          )}

          <form onSubmit={handleUnlockSubmit} className="space-y-4 text-left">
            <div className="relative">
              <input
                id="unlock-master-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter Master Password"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-4 pr-10 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                autoFocus={!hasRegisteredBiometrics}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              id="unlock-vault-btn"
              type="submit"
              disabled={isUnlocking || !unlockPassword || isBiometricUnlocking}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50 transition active:scale-95 text-center"
            >
              {isUnlocking ? 'Decrypting Vault with AES-256...' : 'Unlock with Master Password'}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-800/80">
            <button
              onClick={logout}
              className="text-xs text-slate-400 hover:text-rose-400 cursor-pointer transition"
            >
              Sign in with another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Emergency Recovery Key notification modal right after registration
  if (emergencyKey) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-md">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg p-8 shadow-2xl space-y-6 animate-in fade-in zoom-in-95">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/10">
            <KeyRound className="w-7 h-7" />
          </div>

          <div className="text-center space-y-1.5">
            <h2 className="text-xl font-extrabold text-white">Save Your Emergency Recovery Key</h2>
            <p className="text-xs text-slate-400">
              Because CipherGuard uses zero-knowledge AES-256 encryption, we cannot reset your master password. Store this emergency recovery key in a safe, offline location.
            </p>
          </div>

          <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2 text-center">
            <span className="text-[11px] text-slate-400 uppercase tracking-widest font-mono">Master Recovery Passcode</span>
            <div className="font-mono text-base sm:text-lg font-bold text-amber-300 tracking-wider select-all py-1">
              {emergencyKey}
            </div>
          </div>

          <button
            onClick={clearEmergencyKey}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-500/20 cursor-pointer transition active:scale-95"
          >
            I Have Safely Saved My Recovery Key
          </button>
        </div>
      </div>
    );
  }

  // 2. If already logged in & unlocked, do not render modal
  if (isAuthenticated) return null;

  // Handle Step 1 Submit (Email + Master Password)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (authMode === 'register') {
      if (masterPassword !== confirmMasterPassword) {
        setErrorMessage('Master passwords do not match');
        return;
      }
      if (masterPassword.length < 8) {
        setErrorMessage('Master password must be at least 8 characters long');
        return;
      }
      if (masterStrength.score < 2) {
        setErrorMessage('Master password is too weak. Please use mixed uppercase, lowercase, numbers, and symbols.');
        return;
      }

      setIsSubmitting(true);
      try {
        await register(name, email, masterPassword, confirmMasterPassword);
      } catch (err: any) {
        setErrorMessage(err.message || 'Registration failed. Please check your details.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login Flow -> Trigger 2-Step OTP
    setIsSubmitting(true);
    try {
      const res = await initiateLogin(email, masterPassword);
      if (res.requiresOtp && res.otpData) {
        setOtpChallenge(res.otpData);
        setOtpDigits(['', '', '', '', '', '']);
        setOtpTimerSeconds(res.otpData.expiresInSeconds || 300);
        setResendCooldown(15);
        setLoginStep('otp');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid email or master password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle OTP digit input changes with auto-advance and paste support
  const handleOtpDigitChange = (index: number, val: string) => {
    setErrorMessage('');
    const clean = val.replace(/\D/g, '');

    // If pasted full string (e.g. 6 digits)
    if (clean.length > 1) {
      const sliced = clean.slice(0, 6).split('');
      const newDigits = [...otpDigits];
      sliced.forEach((d, i) => {
        if (i < 6) newDigits[i] = d;
      });
      setOtpDigits(newDigits);
      const nextIndex = Math.min(sliced.length, 5);
      otpInputRefs.current[nextIndex]?.focus();
      return;
    }

    const newDigits = [...otpDigits];
    newDigits[index] = clean.slice(-1);
    setOtpDigits(newDigits);

    // Auto-advance to next input
    if (clean && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  // Handle Backspace and arrow navigation in OTP inputs
  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  // Handle Step 2: OTP Verification Submit
  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const fullOtp = otpDigits.join('').trim();

    if (fullOtp.length !== 6) {
      setErrorMessage('Please enter the full 6-digit verification code.');
      return;
    }

    if (!otpChallenge?.sessionId) {
      setErrorMessage('Verification session expired. Please sign in again.');
      setLoginStep('credentials');
      return;
    }

    setIsSubmitting(true);
    try {
      await verifyLoginOtp(otpChallenge.sessionId, fullOtp, true);
    } catch (err: any) {
      setErrorMessage(err.message || 'Incorrect verification code. Please try again.');
      // If session expired, allow restart
      if (err.message?.toLowerCase().includes('expired') || err.message?.toLowerCase().includes('too many')) {
        setTimeout(() => {
          setLoginStep('credentials');
        }, 2000);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Resending OTP
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !otpChallenge) return;
    setErrorMessage('');
    setResendSuccessMessage('');
    setIsSubmitting(true);
    try {
      const updated = await resendLoginOtp(otpChallenge.sessionId, email);
      setOtpChallenge(updated);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimerSeconds(updated.expiresInSeconds || 300);
      setResendCooldown(20);
      setResendSuccessMessage('A fresh verification code has been dispatched directly to your Gmail inbox.');
      setTimeout(() => setResendSuccessMessage(''), 4000);
      otpInputRefs.current[0]?.focus();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to resend code. Please try logging in again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Saving Gmail App Password directly in 2FA screen
  const handleSaveGmailInOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailUser || !gmailAppPass) return;
    setGmailConfigSaving(true);
    setGmailConfigMessage(null);
    try {
      const res = await api.saveSmtpConfig({
        user: gmailUser,
        pass: gmailAppPass,
      });
      if (res.verification.success) {
        setGmailConfigMessage('✅ Gmail SMTP connected! Re-dispatching fresh OTP to your inbox now...');
        setGmailAppPass('');
        setTimeout(async () => {
          await handleResendOtp();
          setShowGmailAssistant(false);
        }, 1200);
      } else {
        setGmailConfigMessage(`⚠️ Connection error: ${res.verification.errorDetails || res.verification.message}`);
      }
    } catch (err: any) {
      setGmailConfigMessage(`❌ Error: ${err.message}`);
    } finally {
      setGmailConfigSaving(false);
    }
  };

  // Handle Emergency Recovery Key Unlock
  const handleEmergencyUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      await emergencyUnlock(email, emergencyMasterPass || masterPassword, recoveryKeyInput);
    } catch (err: any) {
      setErrorMessage(err.message || 'Emergency unlock failed. Please verify your recovery key.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    setEmail('demo.user@cipherguard.io');
    setMasterPassword('MasterVault#2026!Secure');
    setAuthMode('login');
    setLoginStep('credentials');
    setShowEmergencyUnlock(false);
  };

  // Format timer MM:SS
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl space-y-6 animate-in fade-in zoom-in-95 my-8">
        
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400/30">
            {showEmergencyUnlock ? (
              <LifeBuoy className="w-6 h-6 text-white" />
            ) : loginStep === 'otp' ? (
              <Mail className="w-6 h-6 text-white" />
            ) : (
              <ShieldCheck className="w-7 h-7 text-white" />
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            {showEmergencyUnlock
              ? 'Emergency Recovery Unlock'
              : loginStep === 'otp'
              ? 'Gmail 2FA Verification'
              : 'CipherGuard Vault'}
          </h1>
          <p className="text-xs text-slate-400">
            {showEmergencyUnlock
              ? 'Unlock vault with your Master Password and Emergency Recovery Key'
              : loginStep === 'otp'
              ? 'Multi-Factor One-Time Passcode Sent to Your Email'
              : 'Zero-Knowledge, AES-256-GCM Encrypted Password Security Platform'}
          </p>
        </div>

        {/* Tab switcher: Login / Register (Only shown in Step 1) */}
        {!showEmergencyUnlock && loginStep === 'credentials' && (
          <div className="grid grid-cols-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              id="auth-tab-login"
              onClick={() => {
                setAuthMode('login');
                setErrorMessage('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                authMode === 'login'
                  ? 'bg-cyan-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              id="auth-tab-register"
              onClick={() => {
                setAuthMode('register');
                setErrorMessage('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                authMode === 'register'
                  ? 'bg-cyan-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Vault
            </button>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start space-x-2 animate-in fade-in">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Resend Success Alert */}
        {resendSuccessMessage && (
          <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-start space-x-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{resendSuccessMessage}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* EMERGENCY RECOVERY KEY UNLOCK FORM                                        */}
        {/* ========================================================================= */}
        {showEmergencyUnlock ? (
          <form onSubmit={handleEmergencyUnlockSubmit} className="space-y-4 animate-in fade-in">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 space-y-1">
              <span className="font-bold flex items-center space-x-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Zero-Lockout Emergency Protocol</span>
              </span>
              <p className="text-slate-400">
                If your email inbox is temporarily inaccessible, enter your master password along with the 32-character Emergency Recovery Key generated at signup.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Vault Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Master Password</label>
              <input
                type="password"
                required
                value={emergencyMasterPass || masterPassword}
                onChange={(e) => setEmergencyMasterPass(e.target.value)}
                placeholder="••••••••••••••••"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Emergency Recovery Key</label>
              <input
                type="text"
                required
                placeholder="CG-XXXX-XXXX-XXXX-XXXX-XXXX"
                value={recoveryKeyInput}
                onChange={(e) => setRecoveryKeyInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-cyan-300 focus:outline-none focus:border-cyan-500 font-mono uppercase"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !recoveryKeyInput}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold text-xs shadow-lg cursor-pointer disabled:opacity-50 transition"
            >
              {isSubmitting ? 'Verifying Emergency Key...' : 'Unlock Vault via Recovery Key'}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowEmergencyUnlock(false);
                  setErrorMessage('');
                }}
                className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                ← Back to standard login
              </button>
            </div>
          </form>
        ) : loginStep === 'otp' && otpChallenge ? (
          /* ========================================================================= */
          /* STEP 2: EMAIL OTP VERIFICATION SCREEN                                     */
          /* ========================================================================= */
          <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Email Dispatch Notice */}
            <div className="text-center space-y-3 bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
              <div className="w-10 h-10 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto">
                <Send className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-slate-400 block font-medium">Verification Code Sent To:</span>
                <div className="text-sm font-bold text-cyan-300 font-mono tracking-wide">
                  {otpChallenge.maskedEmail}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed px-1">
                We've sent a 6-digit security passcode to your Gmail inbox. Passcodes are valid for 5 minutes and single-use only.
              </p>

              {/* Direct Gmail Inbox shortcut link */}
              <div className="pt-1 flex justify-center gap-2">
                <a
                  href="https://mail.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Open Gmail Inbox</span>
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>

                <button
                  type="button"
                  onClick={() => setShowGmailAssistant(!showGmailAssistant)}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer"
                >
                  <span>Gmail Settings</span>
                  {showGmailAssistant ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </div>
            </div>

            {/* Quick Gmail Connection Assistant Drawer */}
            {showGmailAssistant && (
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3 text-xs animate-in fade-in text-left">
                <div className="font-semibold text-slate-200 flex items-center justify-between">
                  <span>Connect Gmail App Password:</span>
                  <a
                    href="https://myaccount.google.com/apppasswords"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-cyan-400 hover:underline inline-flex items-center space-x-1"
                  >
                    <span>Get App Password</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 space-y-1">
                  <p className="font-semibold">⚠️ Important Google Security Requirement:</p>
                  <p className="text-slate-400">
                    Google requires a <strong>16-character App Password</strong> (e.g. <span className="font-mono text-cyan-300">abcd efgh ijkl mnop</span>), <em>not</em> your regular Gmail login password.
                  </p>
                </div>

                {gmailConfigMessage && (
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-cyan-300">
                    {gmailConfigMessage}
                  </div>
                )}

                <form onSubmit={handleSaveGmailInOtp} className="space-y-2">
                  <input
                    type="email"
                    required
                    placeholder="thrishanth468@gmail.com"
                    value={gmailUser}
                    onChange={(e) => setGmailUser(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
                  />
                  <input
                    type="password"
                    required
                    placeholder="16-Character App Password (xxxx xxxx xxxx xxxx)"
                    value={gmailAppPass}
                    onChange={(e) => setGmailAppPass(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={gmailConfigSaving || !gmailUser || !gmailAppPass}
                      className="flex-1 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
                    >
                      {gmailConfigSaving ? 'Connecting & Verifying...' : 'Save & Re-dispatch'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.clearSmtpConfig();
                          setGmailConfigMessage('Stored Gmail credentials cleared.');
                          setGmailAppPass('');
                        } catch (e: any) {
                          setGmailConfigMessage(e.message);
                        }
                      }}
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Instant Backup Passcode Alert (when SMTP delivery encountered an issue) */}
            {otpChallenge.backupOtpCode && (
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-2 text-xs text-left animate-in fade-in">
                <div className="flex items-center justify-between text-amber-300 font-semibold">
                  <div className="flex items-center space-x-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{otpChallenge.smtpAuthFailed ? 'Google App Password Rejected (535)' : 'Instant Session Passcode'}</span>
                  </div>
                  <span className="text-[10px] bg-amber-500/20 px-2 py-0.5 rounded-full text-amber-300 font-mono">Zero Lockout</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {otpChallenge.smtpAuthFailed
                    ? 'Google rejected the configured App Password. Your instant single-use unlock passcode is ready:'
                    : 'Your instant single-use session verification passcode is ready:'}
                </p>
                <div className="flex items-center justify-between bg-slate-950 p-2.5 rounded-xl border border-amber-500/30">
                  <span className="font-mono text-base font-black text-amber-300 tracking-widest pl-1">{otpChallenge.backupOtpCode}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (otpChallenge.backupOtpCode) {
                        const chars = otpChallenge.backupOtpCode.split('');
                        setOtpDigits(chars);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition cursor-pointer active:scale-95"
                  >
                    Auto-Fill Code
                  </button>
                </div>
              </div>
            )}

            {/* 6-Digit OTP Input Form */}
            <form onSubmit={handleVerifyOtpSubmit} className="space-y-5">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <label className="font-semibold text-slate-300">Enter 6-Digit Security Code</label>
                  <div className={`flex items-center space-x-1 font-mono text-[11px] ${otpTimerSeconds < 60 ? 'text-rose-400 animate-pulse' : 'text-slate-400'}`}>
                    <Clock className="w-3 h-3" />
                    <span>Expires in {formatTimer(otpTimerSeconds)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => (otpInputRefs.current[idx] = el)}
                      id={`otp-input-digit-${idx}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      className={`w-full h-12 text-center text-lg font-bold font-mono rounded-xl bg-slate-950 border transition focus:outline-none ${
                        digit
                          ? 'border-cyan-500 text-cyan-300 bg-cyan-950/20 shadow-sm shadow-cyan-500/20'
                          : 'border-slate-800 text-white focus:border-cyan-500'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Submit Button */}
              <button
                id="verify-otp-btn"
                type="submit"
                disabled={isSubmitting || otpDigits.join('').length !== 6 || otpTimerSeconds === 0}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50 transition active:scale-95 flex items-center justify-center space-x-2"
              >
                {isSubmitting ? (
                  <span>Verifying Passcode & Decrypting...</span>
                ) : (
                  <>
                    <span>Verify Code & Unlock Vault</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Footer controls: Resend & Back */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLoginStep('credentials');
                    setErrorMessage('');
                  }}
                  className="text-slate-400 hover:text-slate-200 cursor-pointer flex items-center space-x-1 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Change Password</span>
                </button>

                <button
                  type="button"
                  id="resend-otp-btn"
                  disabled={isSubmitting || resendCooldown > 0}
                  onClick={handleResendOtp}
                  className="text-cyan-400 hover:text-cyan-300 disabled:text-slate-600 cursor-pointer disabled:cursor-not-allowed font-medium flex items-center space-x-1 transition"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
                  <span>
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Email OTP'}
                  </span>
                </button>
              </div>

              {/* Emergency Unlock Link */}
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEmergencyUnlock(true);
                    setErrorMessage('');
                  }}
                  className="text-[11px] text-slate-400 hover:text-cyan-300 underline cursor-pointer transition"
                >
                  Having email trouble? Unlock with Emergency Recovery Key
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* ========================================================================= */
          /* STEP 1: CREDENTIALS SCREEN (Email + Master Password)                      */
          /* ========================================================================= */
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-name-input"
                    type="text"
                    required
                    placeholder="Jane Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email-input"
                  type="email"
                  required
                  placeholder="user@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-300">Master Password</label>
                {authMode === 'register' && (
                  <span className="text-[10px] text-cyan-400">Never stored in plaintext</span>
                )}
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-master-password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••••••••••"
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Registration confirm password & strength gauge */}
            {authMode === 'register' && (
              <>
                {masterPassword && (
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-[11px] space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Master Password Strength:</span>
                      <span className="font-bold text-slate-200">
                        {masterStrength.score >= 3 ? 'Strong Passphrase' : 'Needs More Complexity'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden flex gap-0.5">
                      {[0, 1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`flex-1 h-full rounded-sm ${
                            masterStrength.score >= step
                              ? masterStrength.score >= 3
                                ? 'bg-emerald-500'
                                : 'bg-amber-500'
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                    {masterStrength.feedback.suggestions[0] && (
                      <p className="text-slate-500">{masterStrength.feedback.suggestions[0]}</p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Confirm Master Password</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="register-confirm-password-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••••••••••"
                      value={confirmMasterPassword}
                      onChange={(e) => setConfirmMasterPassword(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              id="auth-submit-btn"
              type="submit"
              disabled={isSubmitting || !email || !masterPassword}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50 transition active:scale-95 mt-2 flex items-center justify-center space-x-2"
            >
              {isSubmitting ? (
                <span>Validating Master Credentials...</span>
              ) : authMode === 'login' ? (
                <>
                  <span>Continue to 2-Step Email Verification</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <span>Create AES-256 Encrypted Vault</span>
              )}
            </button>

            {/* Passkey / Biometric Fast Sign-In */}
            {authMode === 'login' && biometricCapabilities.supported && (
              <div className="pt-2">
                <button
                  type="button"
                  id="biometric-login-btn"
                  disabled={isSubmitting || isBiometricUnlocking}
                  onClick={async () => {
                    setErrorMessage('');
                    setIsBiometricUnlocking(true);
                    try {
                      const res = await loginWithBiometrics(email.trim() || undefined);
                      if (!res.success) {
                        setErrorMessage(res.error || 'Biometric login failed. Please sign in with master password.');
                      }
                    } catch (err: any) {
                      setErrorMessage(err.message || 'Biometric login failed.');
                    } finally {
                      setIsBiometricUnlocking(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 font-semibold text-xs transition cursor-pointer flex items-center justify-center space-x-2 shadow-sm disabled:opacity-50"
                >
                  <Fingerprint className={`w-4 h-4 text-cyan-400 ${isBiometricUnlocking ? 'animate-pulse' : ''}`} />
                  <span>
                    {isBiometricUnlocking
                      ? 'Authenticating with Biometrics...'
                      : 'Sign in with Passkey / Biometrics'}
                  </span>
                </button>
              </div>
            )}
          </form>
        )}

        {/* Quick demo autofill helper (shown on credentials screen) */}
        {!showEmergencyUnlock && loginStep === 'credentials' && (
          <div className="pt-3 border-t border-slate-800/80 text-center space-y-2">
            <button
              type="button"
              id="quick-demo-login-btn"
              onClick={fillDemoAccount}
              className="text-[11px] text-cyan-400 hover:underline cursor-pointer flex items-center justify-center space-x-1 mx-auto"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Click here to auto-fill demo credentials</span>
            </button>
            <p className="text-[10px] text-slate-500">
              Zero-Knowledge AES-256-GCM + Out-of-Band Email OTP 2FA Protection
            </p>
          </div>
        )}
      </div>
    </div>
  );
};


