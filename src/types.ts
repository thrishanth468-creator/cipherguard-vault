export type CategoryType =
  | 'Social'
  | 'Banking'
  | 'Education'
  | 'Work'
  | 'Shopping'
  | 'Entertainment'
  | 'Other';

export interface UserSettings {
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  promptMasterForCopy: boolean;
  biometricUnlockEnabled?: boolean;
}

export interface WebAuthnCredentialItem {
  id: string;
  deviceName: string;
  deviceType: 'platform' | 'cross-platform' | 'security_key';
  transports?: string[];
  createdAt: string;
  lastUsedAt?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  settings?: UserSettings;
  createdAt?: string;
  lastLogin?: string;
}

export interface PasswordStrengthReport {
  score: number; // 0 to 4
  guessesLog10: number;
  crackTimeDisplay: string;
  crackTimeSeconds: number;
  feedback: {
    warning: string;
    suggestions: string[];
  };
  metrics: {
    length: number;
    hasUppercase: boolean;
    hasLowercase: boolean;
    hasNumbers: boolean;
    hasSymbols: boolean;
    entropyBits: number;
    characterVarietyScore: number;
    patternsDetected: string[];
  };
}

export interface DecryptedVaultItem {
  id: string;
  title: string;
  url: string;
  username: string;
  password: string;
  category: CategoryType;
  notes?: string;
  isFavorite?: boolean;
  twoFactorEnabled?: boolean;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  lastPasswordChange: string;
  // Computed Security Hygiene Attributes
  strength: PasswordStrengthReport;
  reuseCount: number;
  reusePeers: string[];
  isWeak: boolean;
  isOld: boolean; // > 90 days
  ageDays: number;
  isBreached?: boolean;
  breachCount?: number;
  vulnerabilityScore: number;
}

export interface VaultHygieneSummary {
  total: number;
  overallScore: number; // 0-100
  grade: string; // A+, A, B, C, D, F
  weakCount: number;
  reusedCount: number;
  breachedCount: number;
  oldCount: number;
  strongCount: number;
  healthyCount: number;
}

export interface AuditLogItem {
  id: string;
  userId: string;
  action: string;
  details: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
}

export type ViewTab = 'vault' | 'dashboard' | 'audit' | 'generator' | 'logs' | 'settings';

export type HygieneFilter = 'all' | 'at-risk' | 'reused' | 'weak' | 'breached' | 'old' | 'no-2fa' | 'favorites';
