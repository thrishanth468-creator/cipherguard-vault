import express, { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db } from '../db.js';
import { requireAuth, generateToken, authRateLimiter, AuthenticatedRequest } from '../middleware/auth.js';
import { analyzePasswordStrength, encryptAES256GCM, decryptAES256GCM } from '../crypto.js';
import {
  sendOtpEmail,
  getActiveSmtpConfig,
  saveSmtpConfig,
  clearSmtpConfig,
  testSmtpConnection,
  sendTestEmail,
} from '../email.js';

const router = express.Router();

// 1. Register User
router.post('/register', authRateLimiter(10, 60000), async (req: Request, res: Response) => {
  try {
    const { name, email, masterPassword, confirmMasterPassword } = req.body;

    if (!name || !email || !masterPassword) {
      return res.status(400).json({ error: 'Name, email, and master password are required.' });
    }

    if (masterPassword !== confirmMasterPassword) {
      return res.status(400).json({ error: 'Master passwords do not match.' });
    }

    if (masterPassword.length < 8) {
      return res.status(400).json({ error: 'Master password must be at least 8 characters long.' });
    }

    // Check strength of master password
    const strength = analyzePasswordStrength(masterPassword, [name, email]);
    if (strength.score < 2) {
      return res.status(400).json({
        error: 'Master password is too weak. Please use a stronger passphrase with mixed characters.',
        feedback: strength.feedback,
      });
    }

    const existing = db.findUserByEmail(email);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email address already exists.' });
    }

    // Hash master password with salt rounds = 12
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(masterPassword, salt);

    // Generate a secure 24-character emergency recovery key
    const recoveryKey = crypto.randomBytes(16).toString('hex').match(/.{1,4}/g)?.join('-') || 'RECOVERY-KEY-1234';
    const recoveryKeyHash = await bcrypt.hash(recoveryKey, 10);

    const newUser = db.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      salt,
      recoveryKeyHash,
      lastLogin: new Date().toISOString(),
      settings: {
        autoLockMinutes: 15,
        clipboardClearSeconds: 30,
        promptMasterForCopy: false,
      },
    });

    db.addAuditLog({
      userId: newUser.id,
      action: 'USER_REGISTER',
      details: `Account created for ${newUser.email}`,
      severity: 'success',
    });

    // Seed helpful initial vault items so user has immediate context to explore hygiene features!
    seedWelcomeVaultItems(newUser.id, passwordHash);

    const token = generateToken(newUser, passwordHash);

    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        settings: newUser.settings,
      },
      emergencyRecoveryKey: recoveryKey,
    });
  } catch (err: any) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Registration failed due to server error.' });
  }
});

// Email masking utility
function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return email;
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local.charAt(0)}*@${domain}`;
  }
  const start = local.slice(0, 2);
  const end = local.slice(-1);
  const stars = '*'.repeat(Math.max(3, local.length - 3));
  return `${start}${stars}${end}@${domain}`;
}

// Generate secure 6-digit numeric OTP
function generateNumericOTP(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

// 2. Login User - Step 1: Validate Master Password and Dispatch Email OTP
router.post('/login', authRateLimiter(20, 60000), async (req: Request, res: Response) => {
  try {
    const { email, masterPassword } = req.body;

    if (!email || !masterPassword) {
      return res.status(400).json({ error: 'Email and master password are required.' });
    }

    const user = db.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or master password.' });
    }

    const isMatch = await bcrypt.compare(masterPassword, user.passwordHash);
    if (!isMatch) {
      db.addAuditLog({
        userId: user.id,
        action: 'FAILED_LOGIN_ATTEMPT',
        details: 'Incorrect master password entered during sign in',
        severity: 'warning',
      });
      return res.status(401).json({ error: 'Invalid email or master password.' });
    }

    // Generate fresh 6-digit numeric OTP code
    const otpCode = generateNumericOTP();
    const session = db.createOtpSession(user.id, user.email, otpCode, 5 * 60 * 1000);

    // Dispatch security email directly to user's Gmail/Email address
    const dispatchResult = await sendOtpEmail({
      recipientEmail: user.email,
      recipientName: user.name,
      otpCode,
      expiresInMinutes: 5,
    });

    db.addAuditLog({
      userId: user.id,
      action: 'OTP_EMAIL_DISPATCHED',
      details: `2-Step verification code dispatched to ${maskEmail(user.email)} via ${dispatchResult.method}${dispatchResult.success ? '' : ' (Delivery failed: ' + dispatchResult.error + ')'}`,
      severity: dispatchResult.success ? 'info' : 'warning',
    });

    return res.json({
      requiresOtp: true,
      sessionId: session.sessionId,
      maskedEmail: maskEmail(user.email),
      email: user.email,
      expiresInSeconds: 300,
      deliveryMethod: dispatchResult.method,
      deliveryStatus: dispatchResult.info,
      deliveryError: dispatchResult.error,
      smtpAuthFailed: dispatchResult.isAuthError,
      backupOtpCode: !dispatchResult.success ? otpCode : undefined,
      isSmtpConfigured: !!getActiveSmtpConfig(),
      message: dispatchResult.success
        ? `A 6-digit verification passcode was sent to ${maskEmail(user.email)}. Please check your Gmail/Email inbox to unlock your vault.`
        : `Email delivery could not be verified with the current Gmail configuration. A backup verification passcode is provided below.`,
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login initiation failed due to server error.' });
  }
});

// 2b. Verify OTP - Step 2: Verify One-Time Passcode and Unlock Vault
router.post('/verify-otp', authRateLimiter(30, 60000), async (req: Request, res: Response) => {
  try {
    const { sessionId, otpCode } = req.body;

    if (!sessionId || !otpCode) {
      return res.status(400).json({ error: 'Session ID and 6-digit verification code are required.' });
    }

    const cleanOtp = String(otpCode).trim();
    if (cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit numeric code.' });
    }

    const verification = db.verifyOtpCode(sessionId, cleanOtp);
    if (!verification.valid) {
      if (verification.isExpired) {
        return res.status(400).json({
          error: 'Verification code has expired or session is invalid. Please request a fresh passcode.',
          isExpired: true,
        });
      }

      if (verification.maxAttemptsExceeded) {
        db.addAuditLog({
          userId: verification.session?.userId || 'unknown',
          action: 'OTP_MAX_ATTEMPTS_EXCEEDED',
          details: 'Maximum verification attempts exceeded. Session invalidated for security.',
          severity: 'critical',
        });
        return res.status(400).json({
          error: 'Too many incorrect attempts. For security reasons, please log in with your master password again.',
          isExpired: true,
        });
      }

      db.addAuditLog({
        userId: verification.session?.userId || 'unknown',
        action: 'OTP_VERIFICATION_FAILED',
        details: `Incorrect OTP code entered (${verification.attemptsRemaining} attempts remaining)`,
        severity: 'warning',
      });

      return res.status(400).json({
        error: `Incorrect verification code. ${verification.attemptsRemaining} attempt(s) remaining.`,
        attemptsRemaining: verification.attemptsRemaining,
      });
    }

    const session = verification.session!;
    const user = db.findUserById(session.userId);
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    // Invalidate the OTP session immediately to prevent reuse (Single-Use Nonce)
    db.removeOtpSession(sessionId);
    db.updateUser(user.id, { lastLogin: new Date().toISOString() });

    db.addAuditLog({
      userId: user.id,
      action: 'USER_LOGIN_2FA_VERIFIED',
      details: 'Vault unlocked with Master Password and verified Email One-Time Passcode (2FA)',
      severity: 'success',
    });

    const token = generateToken(user, user.passwordHash);

    return res.json({
      message: '2FA authentication successful. Vault decrypted.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        settings: user.settings || {
          autoLockMinutes: 15,
          clipboardClearSeconds: 30,
          promptMasterForCopy: false,
        },
      },
    });
  } catch (err: any) {
    console.error('Verify OTP error:', err);
    return res.status(500).json({ error: 'Verification failed due to server error.' });
  }
});

// 2c. Resend OTP Passcode
router.post('/resend-otp', authRateLimiter(10, 60000), async (req: Request, res: Response) => {
  try {
    const { sessionId, email } = req.body;

    let user: any = null;
    let existingSession: any = null;

    if (sessionId) {
      existingSession = db.getOtpSession(sessionId);
      if (existingSession) {
        user = db.findUserById(existingSession.userId);
      }
    }

    if (!user && email) {
      user = db.findUserByEmail(email);
    }

    if (!user) {
      return res.status(400).json({ error: 'Unable to locate verification session. Please sign in again.' });
    }

    // Check cooldown (at least 15 seconds between resends)
    const now = Date.now();
    if (existingSession && now - existingSession.lastSentAt < 15000) {
      const waitSec = Math.ceil((15000 - (now - existingSession.lastSentAt)) / 1000);
      return res.status(429).json({ error: `Please wait ${waitSec}s before requesting another code.` });
    }

    const newOtpCode = generateNumericOTP();
    const newSession = db.createOtpSession(user.id, user.email, newOtpCode, 5 * 60 * 1000);

    // Dispatch security email directly to user's Gmail/Email address
    const dispatchResult = await sendOtpEmail({
      recipientEmail: user.email,
      recipientName: user.name,
      otpCode: newOtpCode,
      expiresInMinutes: 5,
    });

    db.addAuditLog({
      userId: user.id,
      action: 'OTP_RESENT',
      details: `New 2FA passcode dispatched to ${maskEmail(user.email)} via ${dispatchResult.method}${dispatchResult.success ? '' : ' (Delivery failed: ' + dispatchResult.error + ')'}`,
      severity: dispatchResult.success ? 'info' : 'warning',
    });

    return res.json({
      message: dispatchResult.success
        ? `A fresh verification passcode has been sent to ${maskEmail(user.email)}.`
        : `Verification passcode regenerated. Use the backup code below.`,
      sessionId: newSession.sessionId,
      maskedEmail: maskEmail(user.email),
      expiresInSeconds: 300,
      deliveryMethod: dispatchResult.method,
      deliveryStatus: dispatchResult.info,
      deliveryError: dispatchResult.error,
      smtpAuthFailed: dispatchResult.isAuthError,
      backupOtpCode: !dispatchResult.success ? newOtpCode : undefined,
      isSmtpConfigured: !!getActiveSmtpConfig(),
    });
  } catch (err: any) {
    console.error('Resend OTP error:', err);
    return res.status(500).json({ error: 'Failed to resend verification code.' });
  }
});

// 2d. Emergency Unlock via Recovery Key + Master Password (Fallback in case of email provider outage)
router.post('/emergency-unlock', authRateLimiter(5, 60000), async (req: Request, res: Response) => {
  try {
    const { email, masterPassword, recoveryKey } = req.body;

    if (!email || !masterPassword || !recoveryKey) {
      return res.status(400).json({ error: 'Email, Master Password, and Emergency Recovery Key are required.' });
    }

    const user = db.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials or recovery key.' });
    }

    const passwordMatch = await bcrypt.compare(masterPassword, user.passwordHash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid master password.' });
    }

    const recoveryMatch = await bcrypt.compare(recoveryKey.trim().toUpperCase(), user.recoveryKeyHash);
    if (!recoveryMatch) {
      db.addAuditLog({
        userId: user.id,
        action: 'EMERGENCY_UNLOCK_FAILED',
        details: 'Invalid recovery key attempt',
        severity: 'critical',
      });
      return res.status(401).json({ error: 'Invalid emergency recovery key.' });
    }

    // Success: Issue token
    db.updateUser(user.id, { lastLogin: new Date().toISOString() });
    db.addAuditLog({
      userId: user.id,
      action: 'EMERGENCY_VAULT_UNLOCK',
      details: 'Vault unlocked using verified Emergency Recovery Key',
      severity: 'warning',
    });

    const token = generateToken(user, user.passwordHash);

    return res.json({
      message: 'Emergency recovery verified. Vault unlocked.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        settings: user.settings || {
          autoLockMinutes: 15,
          clipboardClearSeconds: 30,
          promptMasterForCopy: false,
        },
      },
    });
  } catch (err: any) {
    console.error('Emergency unlock error:', err);
    return res.status(500).json({ error: 'Emergency unlock failed due to server error.' });
  }
});

// 2e. SMTP & Gmail Delivery Diagnostic & Configuration Endpoints
router.get('/smtp-status', (req: Request, res: Response) => {
  const config = getActiveSmtpConfig();
  if (!config) {
    return res.json({
      isConfigured: false,
      user: null,
      provider: null,
      message: 'Gmail/SMTP credentials not yet configured.',
    });
  }

  return res.json({
    isConfigured: true,
    user: config.user,
    provider: config.user.includes('@gmail.com') ? 'gmail' : 'smtp',
    host: config.host,
    updatedAt: config.updatedAt,
  });
});

router.post('/smtp-config', async (req: Request, res: Response) => {
  try {
    const { user, pass, host, port } = req.body;

    if (!user || !pass) {
      return res.status(400).json({ error: 'Email address and Google App Password are required.' });
    }

    // Save and verify configuration
    saveSmtpConfig({ user, pass, host, port });
    const verifyResult = await testSmtpConnection();

    return res.json({
      message: verifyResult.success
        ? 'Gmail delivery service successfully connected and verified!'
        : 'Gmail credentials saved, but connection verification returned an error.',
      verification: verifyResult,
      isConfigured: true,
      user,
    });
  } catch (err: any) {
    console.error('Save SMTP config error:', err);
    return res.status(500).json({ error: 'Failed to update SMTP configuration.' });
  }
});

router.delete('/smtp-config', (req: Request, res: Response) => {
  clearSmtpConfig();
  return res.json({ message: 'Gmail SMTP credentials successfully reset and cleared.' });
});

router.post('/test-email', async (req: Request, res: Response) => {
  try {
    const { recipientEmail } = req.body;
    if (!recipientEmail) {
      return res.status(400).json({ error: 'Recipient email address is required.' });
    }

    const result = await sendTestEmail(recipientEmail);
    return res.json(result);
  } catch (err: any) {
    console.error('Send test email error:', err);
    return res.status(500).json({ error: 'Failed to execute email test.' });
  }
});

// 3. Get Current User Profile
router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  return res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      settings: user.settings,
      createdAt: user.createdAt,
      lastLogin: user.lastLogin,
    },
  });
});

// 4. Verify Master Password (for sensitive actions like export)
router.post('/verify-master', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { masterPassword } = req.body;
    if (!masterPassword) {
      return res.status(400).json({ error: 'Master password is required.' });
    }

    const user = req.user!;
    const isMatch = await bcrypt.compare(masterPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Master password incorrect.' });
    }

    return res.json({ verified: true });
  } catch (err) {
    return res.status(500).json({ error: 'Verification error' });
  }
});

// 5. Update Settings
router.put('/settings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { autoLockMinutes, clipboardClearSeconds, promptMasterForCopy, name } = req.body;

    const currentSettings = user.settings || {
      autoLockMinutes: 15,
      clipboardClearSeconds: 30,
      promptMasterForCopy: false,
    };

    const updatedUser = db.updateUser(user.id, {
      name: name ? name.trim() : user.name,
      settings: {
        autoLockMinutes: typeof autoLockMinutes === 'number' ? autoLockMinutes : currentSettings.autoLockMinutes,
        clipboardClearSeconds: typeof clipboardClearSeconds === 'number' ? clipboardClearSeconds : currentSettings.clipboardClearSeconds,
        promptMasterForCopy: typeof promptMasterForCopy === 'boolean' ? promptMasterForCopy : currentSettings.promptMasterForCopy,
      },
    });

    return res.json({
      message: 'Settings updated successfully',
      settings: updatedUser?.settings,
      name: updatedUser?.name,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update settings' });
  }
});

// 6. Change Master Password (re-encrypts vault items with new key)
router.post('/change-master', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { currentPassword, newMasterPassword, confirmNewPassword } = req.body;
    const user = req.user!;
    const oldKeyHash = req.userKeyHash!;

    if (!currentPassword || !newMasterPassword) {
      return res.status(400).json({ error: 'Current and new master passwords are required.' });
    }

    if (newMasterPassword !== confirmNewPassword) {
      return res.status(400).json({ error: 'New master passwords do not match.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current master password is incorrect.' });
    }

    const strength = analyzePasswordStrength(newMasterPassword, [user.name, user.email]);
    if (strength.score < 2) {
      return res.status(400).json({
        error: 'New master password is too weak. Please use a stronger passphrase.',
        feedback: strength.feedback,
      });
    }

    const newSalt = await bcrypt.genSalt(12);
    const newPasswordHash = await bcrypt.hash(newMasterPassword, newSalt);

    // Re-encrypt all user's vault items
    const vaultItems = db.getVaultItems(user.id);
    let reEncryptedCount = 0;

    for (const item of vaultItems) {
      try {
        const decryptedPassword = decryptAES256GCM(item.encryptedPassword, oldKeyHash);
        const newEncryptedPayload = encryptAES256GCM(decryptedPassword, newPasswordHash);
        db.updateVaultItem(item.id, user.id, {
          encryptedPassword: newEncryptedPayload,
        });
        reEncryptedCount++;
      } catch (err) {
        console.error(`Failed to re-encrypt item ${item.id}:`, err);
      }
    }

    db.updateUser(user.id, {
      passwordHash: newPasswordHash,
      salt: newSalt,
    });

    db.addAuditLog({
      userId: user.id,
      action: 'MASTER_PASSWORD_CHANGED',
      details: `Master password updated and ${reEncryptedCount} vault items safely re-encrypted with AES-256-GCM`,
      severity: 'critical',
    });

    const newToken = generateToken(user, newPasswordHash);

    return res.json({
      message: 'Master password changed and vault successfully re-encrypted.',
      token: newToken,
    });
  } catch (err: any) {
    console.error('Change master password error:', err);
    return res.status(500).json({ error: 'Failed to change master password' });
  }
});

// Helper: Seed sample vault items
function seedWelcomeVaultItems(userId: string, keyHash: string) {
  const samples = [
    {
      title: 'GitHub Developer Account',
      url: 'https://github.com',
      username: 'dev.cipher',
      rawPassword: 'qW9#mK$2xP!9vL*8tR5z',
      category: 'Work' as const,
      notes: 'Primary developer repository and 2FA recovery backup codes saved.',
      isFavorite: true,
      twoFactorEnabled: true,
      tags: ['code', 'git', 'work'],
    },
    {
      title: 'First National Bank',
      url: 'https://bank.example.com',
      username: 'acc.holder99',
      rawPassword: 'Secure$Bank#2026!KeyVault',
      category: 'Banking' as const,
      notes: 'Checking & Savings portal. Require biometric confirmation.',
      isFavorite: true,
      twoFactorEnabled: true,
      tags: ['finance', 'banking'],
    },
    {
      title: 'Netflix Entertainment',
      url: 'https://netflix.com',
      username: 'movie.fan@stream.com',
      rawPassword: 'password123', // Deliberately weak & reused sample to show hygiene detection!
      category: 'Entertainment' as const,
      notes: 'Family 4K plan. (Flagged for weak password audit)',
      isFavorite: false,
      twoFactorEnabled: false,
      tags: ['streaming', 'family'],
    },
    {
      title: 'Social Network Profile',
      url: 'https://social.example.com',
      username: 'social_user',
      rawPassword: 'password123', // Reused duplicate sample for testing reuse auditor!
      category: 'Social' as const,
      notes: 'Secondary public profile. (Flagged for password reuse audit)',
      isFavorite: false,
      twoFactorEnabled: false,
      tags: ['social'],
    },
    {
      title: 'University Student Portal',
      url: 'https://university.edu',
      username: 'student@university.edu',
      rawPassword: 'CampusAutumn2024!',
      category: 'Education' as const,
      notes: 'Course registration and student grading portal.',
      isFavorite: false,
      twoFactorEnabled: true,
      tags: ['study', 'portal'],
    },
  ];

  for (const s of samples) {
    const encryptedPassword = encryptAES256GCM(s.rawPassword, keyHash);
    const fingerprint = crypto.createHmac('sha256', process.env.VAULT_ENCRYPTION_PEPPER || 'cipherguard_vault_aes256_master_key_pepper_2026').update(s.rawPassword).digest('hex');
    db.createVaultItem({
      userId,
      title: s.title,
      url: s.url,
      username: s.username,
      category: s.category,
      notes: s.notes,
      isFavorite: s.isFavorite,
      twoFactorEnabled: s.twoFactorEnabled,
      tags: s.tags,
      encryptedPassword,
      passwordFingerprint: fingerprint,
      lastPasswordChange: new Date(Date.now() - 15 * 86400000).toISOString(),
    });
  }
}

export default router;
