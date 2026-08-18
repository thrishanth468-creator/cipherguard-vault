import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface UserDoc {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  recoveryKeyHash: string;
  createdAt: string;
  lastLogin?: string;
  settings?: {
    autoLockMinutes: number;
    clipboardClearSeconds: number;
    promptMasterForCopy: boolean;
  };
}

export interface OtpSessionDoc {
  sessionId: string;
  userId: string;
  email: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: number;
  createdAt: number;
  lastSentAt: number;
}

export interface EncryptedVaultDoc {
  id: string;
  userId: string;
  title: string;
  url: string;
  username: string;
  category: 'Social' | 'Banking' | 'Education' | 'Work' | 'Shopping' | 'Entertainment' | 'Other';
  notes?: string;
  isFavorite?: boolean;
  twoFactorEnabled?: boolean;
  tags?: string[];
  // AES-256-GCM Encrypted payload for sensitive fields (password, custom notes)
  encryptedPassword: {
    iv: string;
    authTag: string;
    ciphertext: string;
    salt: string;
  };
  // SHA-256 hash of plaintext password for local reuse detection without decrypting all items
  passwordFingerprint: string;
  createdAt: string;
  updatedAt: string;
  lastPasswordChange: string;
}

export interface AuditLogDoc {
  id: string;
  userId: string;
  action: string;
  details: string;
  ip?: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
}

export interface WebAuthnCredentialDoc {
  id: string; // Base64URL credential ID
  userId: string;
  deviceName: string;
  deviceType?: 'platform' | 'cross-platform' | 'security_key';
  publicKey: string; // Base64URL string
  counter: number;
  transports?: string[];
  createdAt: string;
  lastUsedAt?: string;
  aaguid?: string;
}

export interface WebAuthnChallengeDoc {
  sessionId: string;
  challenge: string;
  userId?: string;
  email?: string;
  expiresAt: number;
  type: 'registration' | 'authentication';
}

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const VAULT_FILE = path.join(DATA_DIR, 'vault.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit.json');
const WEBAUTHN_FILE = path.join(DATA_DIR, 'webauthn_credentials.json');
const WEBAUTHN_CHALLENGES_FILE = path.join(DATA_DIR, 'webauthn_challenges.json');

// Ensure data folder and files exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJSON<T>(filePath: string, defaultVal: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultVal, null, 2), 'utf-8');
      return defaultVal;
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content || '[]') as T;
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
    return defaultVal;
  }
}

function writeJSON<T>(filePath: string, data: T): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error(`Error writing ${filePath}:`, err);
  }
}

export const db = {
  // Users
  getUsers: (): UserDoc[] => readJSON<UserDoc[]>(USERS_FILE, []),
  findUserByEmail: (email: string): UserDoc | undefined => {
    const users = db.getUsers();
    return users.find(u => u.email.toLowerCase() === email.toLowerCase().trim());
  },
  findUserById: (id: string): UserDoc | undefined => {
    const users = db.getUsers();
    return users.find(u => u.id === id);
  },
  createUser: (userData: Omit<UserDoc, 'id' | 'createdAt'>): UserDoc => {
    const users = db.getUsers();
    const newUser: UserDoc = {
      ...userData,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    writeJSON(USERS_FILE, users);
    return newUser;
  },
  updateUser: (id: string, updates: Partial<UserDoc>): UserDoc | null => {
    const users = db.getUsers();
    const index = users.findIndex(u => u.id === id);
    if (index === -1) return null;
    users[index] = { ...users[index], ...updates };
    writeJSON(USERS_FILE, users);
    return users[index];
  },

  // Vault Items
  getVaultItems: (userId: string): EncryptedVaultDoc[] => {
    const all = readJSON<EncryptedVaultDoc[]>(VAULT_FILE, []);
    return all.filter(item => item.userId === userId);
  },
  getVaultItemById: (id: string, userId: string): EncryptedVaultDoc | undefined => {
    const items = db.getVaultItems(userId);
    return items.find(item => item.id === id);
  },
  createVaultItem: (itemData: Omit<EncryptedVaultDoc, 'id' | 'createdAt' | 'updatedAt'>): EncryptedVaultDoc => {
    const all = readJSON<EncryptedVaultDoc[]>(VAULT_FILE, []);
    const now = new Date().toISOString();
    const newItem: EncryptedVaultDoc = {
      ...itemData,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      lastPasswordChange: itemData.lastPasswordChange || now,
    };
    all.push(newItem);
    writeJSON(VAULT_FILE, all);
    return newItem;
  },
  updateVaultItem: (id: string, userId: string, updates: Partial<EncryptedVaultDoc>): EncryptedVaultDoc | null => {
    const all = readJSON<EncryptedVaultDoc[]>(VAULT_FILE, []);
    const index = all.findIndex(item => item.id === id && item.userId === userId);
    if (index === -1) return null;
    all[index] = {
      ...all[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    writeJSON(VAULT_FILE, all);
    return all[index];
  },
  deleteVaultItem: (id: string, userId: string): boolean => {
    const all = readJSON<EncryptedVaultDoc[]>(VAULT_FILE, []);
    const initialLength = all.length;
    const filtered = all.filter(item => !(item.id === id && item.userId === userId));
    if (filtered.length !== initialLength) {
      writeJSON(VAULT_FILE, filtered);
      return true;
    }
    return false;
  },
  bulkInsertVaultItems: (userId: string, items: Array<Omit<EncryptedVaultDoc, 'id' | 'createdAt' | 'updatedAt'>>): EncryptedVaultDoc[] => {
    const all = readJSON<EncryptedVaultDoc[]>(VAULT_FILE, []);
    const now = new Date().toISOString();
    const created: EncryptedVaultDoc[] = items.map(item => ({
      ...item,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      lastPasswordChange: item.lastPasswordChange || now,
    }));
    all.push(...created);
    writeJSON(VAULT_FILE, all);
    return created;
  },

  // Audit Logs
  getAuditLogs: (userId: string): AuditLogDoc[] => {
    const logs = readJSON<AuditLogDoc[]>(AUDIT_FILE, []);
    return logs
      .filter(l => l.userId === userId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },
  addAuditLog: (log: Omit<AuditLogDoc, 'id' | 'timestamp'>): AuditLogDoc => {
    const logs = readJSON<AuditLogDoc[]>(AUDIT_FILE, []);
    const newLog: AuditLogDoc = {
      ...log,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    };
    logs.unshift(newLog);
    // Keep max 500 logs per user
    writeJSON(AUDIT_FILE, logs.slice(0, 1000));
    return newLog;
  },

  // OTP Verification Sessions
  createOtpSession: (userId: string, email: string, otpCode: string, expiresInMs = 5 * 60 * 1000): OtpSessionDoc => {
    const sessionId = crypto.randomUUID();
    const now = Date.now();
    const otpSessions = readJSON<OtpSessionDoc[]>(path.join(DATA_DIR, 'otp_sessions.json'), []);
    
    // Clean up expired or older sessions for the same user
    const filtered = otpSessions.filter(s => s.userId !== userId && s.expiresAt > now);
    
    const pepper = process.env.VAULT_ENCRYPTION_PEPPER || 'cipherguard_otp_security_pepper_2026';
    const otpHash = crypto.createHmac('sha256', pepper).update(otpCode).digest('hex');

    const newSession: OtpSessionDoc = {
      sessionId,
      userId,
      email,
      otpHash,
      attempts: 0,
      maxAttempts: 5,
      expiresAt: now + expiresInMs,
      createdAt: now,
      lastSentAt: now,
    };
    
    filtered.push(newSession);
    writeJSON(path.join(DATA_DIR, 'otp_sessions.json'), filtered);
    return newSession;
  },

  verifyOtpCode: (sessionId: string, inputOtp: string): {
    valid: boolean;
    session?: OtpSessionDoc;
    isExpired?: boolean;
    maxAttemptsExceeded?: boolean;
    attemptsRemaining?: number;
  } => {
    const session = db.getOtpSession(sessionId);
    if (!session) {
      return { valid: false, isExpired: true };
    }

    if (session.attempts >= (session.maxAttempts || 5)) {
      db.removeOtpSession(sessionId);
      return { valid: false, maxAttemptsExceeded: true };
    }

    const pepper = process.env.VAULT_ENCRYPTION_PEPPER || 'cipherguard_otp_security_pepper_2026';
    const inputHash = crypto.createHmac('sha256', pepper).update(inputOtp.trim()).digest('hex');

    const isMatch = crypto.timingSafeEqual(
      Buffer.from(inputHash, 'utf-8'),
      Buffer.from(session.otpHash, 'utf-8')
    );

    if (!isMatch) {
      const newAttempts = session.attempts + 1;
      db.updateOtpSession(sessionId, { attempts: newAttempts });
      return {
        valid: false,
        session,
        attemptsRemaining: Math.max(0, (session.maxAttempts || 5) - newAttempts),
      };
    }

    return { valid: true, session };
  },

  getOtpSession: (sessionId: string): OtpSessionDoc | undefined => {
    const otpSessions = readJSON<OtpSessionDoc[]>(path.join(DATA_DIR, 'otp_sessions.json'), []);
    const session = otpSessions.find(s => s.sessionId === sessionId);
    if (!session || session.expiresAt < Date.now()) {
      return undefined;
    }
    return session;
  },

  updateOtpSession: (sessionId: string, updates: Partial<OtpSessionDoc>): OtpSessionDoc | null => {
    const otpSessions = readJSON<OtpSessionDoc[]>(path.join(DATA_DIR, 'otp_sessions.json'), []);
    const index = otpSessions.findIndex(s => s.sessionId === sessionId);
    if (index === -1) return null;
    otpSessions[index] = { ...otpSessions[index], ...updates };
    writeJSON(path.join(DATA_DIR, 'otp_sessions.json'), otpSessions);
    return otpSessions[index];
  },

  removeOtpSession: (sessionId: string): void => {
    const otpSessions = readJSON<OtpSessionDoc[]>(path.join(DATA_DIR, 'otp_sessions.json'), []);
    const filtered = otpSessions.filter(s => s.sessionId !== sessionId);
    writeJSON(path.join(DATA_DIR, 'otp_sessions.json'), filtered);
  },

  // WebAuthn Biometrics & Security Keys
  getWebAuthnCredentials: (userId: string): WebAuthnCredentialDoc[] => {
    const all = readJSON<WebAuthnCredentialDoc[]>(WEBAUTHN_FILE, []);
    return all.filter(cred => cred.userId === userId);
  },

  findWebAuthnCredentialById: (credentialId: string): WebAuthnCredentialDoc | undefined => {
    const all = readJSON<WebAuthnCredentialDoc[]>(WEBAUTHN_FILE, []);
    return all.find(cred => cred.id === credentialId);
  },

  saveWebAuthnCredential: (credential: WebAuthnCredentialDoc): WebAuthnCredentialDoc => {
    const all = readJSON<WebAuthnCredentialDoc[]>(WEBAUTHN_FILE, []);
    const index = all.findIndex(c => c.id === credential.id);
    if (index >= 0) {
      all[index] = credential;
    } else {
      all.push(credential);
    }
    writeJSON(WEBAUTHN_FILE, all);
    return credential;
  },

  updateWebAuthnCredential: (credentialId: string, updates: Partial<WebAuthnCredentialDoc>): boolean => {
    const all = readJSON<WebAuthnCredentialDoc[]>(WEBAUTHN_FILE, []);
    const index = all.findIndex(c => c.id === credentialId);
    if (index === -1) return false;
    all[index] = { ...all[index], ...updates };
    writeJSON(WEBAUTHN_FILE, all);
    return true;
  },

  deleteWebAuthnCredential: (credentialId: string, userId: string): boolean => {
    const all = readJSON<WebAuthnCredentialDoc[]>(WEBAUTHN_FILE, []);
    const initialLen = all.length;
    const filtered = all.filter(c => !(c.id === credentialId && c.userId === userId));
    if (filtered.length !== initialLen) {
      writeJSON(WEBAUTHN_FILE, filtered);
      return true;
    }
    return false;
  },

  // WebAuthn Challenges
  saveWebAuthnChallenge: (sessionId: string, challenge: string, type: 'registration' | 'authentication', userId?: string, email?: string): void => {
    const all = readJSON<WebAuthnChallengeDoc[]>(WEBAUTHN_CHALLENGES_FILE, []);
    const now = Date.now();
    const filtered = all.filter(c => c.expiresAt > now && c.sessionId !== sessionId);
    filtered.push({
      sessionId,
      challenge,
      userId,
      email,
      type,
      expiresAt: now + 5 * 60 * 1000, // 5 min TTL
    });
    writeJSON(WEBAUTHN_CHALLENGES_FILE, filtered);
  },

  getWebAuthnChallenge: (sessionId: string): WebAuthnChallengeDoc | undefined => {
    const all = readJSON<WebAuthnChallengeDoc[]>(WEBAUTHN_CHALLENGES_FILE, []);
    const found = all.find(c => c.sessionId === sessionId);
    if (!found || found.expiresAt < Date.now()) {
      return undefined;
    }
    return found;
  },

  removeWebAuthnChallenge: (sessionId: string): void => {
    const all = readJSON<WebAuthnChallengeDoc[]>(WEBAUTHN_CHALLENGES_FILE, []);
    const filtered = all.filter(c => c.sessionId !== sessionId);
    writeJSON(WEBAUTHN_CHALLENGES_FILE, filtered);
  },
};
