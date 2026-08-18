import crypto from 'crypto';
import zxcvbn from 'zxcvbn';

// Server pepper configured via env or fallback
const PEPPER = process.env.VAULT_ENCRYPTION_PEPPER || 'cipherguard_vault_aes256_master_key_pepper_2026';

export interface EncryptedPayload {
  iv: string;        // 12 bytes hex (96-bit recommended for GCM)
  authTag: string;   // 16 bytes hex (128-bit authentication tag)
  ciphertext: string;// encrypted data in hex
  salt: string;      // 16 bytes hex salt for PBKDF2
}

export interface PasswordStrengthReport {
  score: number; // 0 to 4 (0: Very Weak, 1: Weak, 2: Fair, 3: Good, 4: Strong)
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

/**
 * Derives a 256-bit encryption key using PBKDF2 with SHA-256 and 100,000 iterations.
 */
function deriveKey(userKeyOrPasswordHash: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(
    userKeyOrPasswordHash + PEPPER,
    salt,
    100000,
    32,
    'sha256'
  );
}

/**
 * Encrypts a plaintext string using AES-256-GCM with authenticated tags.
 */
export function encryptAES256GCM(plaintext: string, userKeyOrPasswordHash: string): EncryptedPayload {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12); // Standard 96-bit IV for GCM
  const key = deriveKey(userKeyOrPasswordHash, salt);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return {
    iv: iv.toString('hex'),
    authTag,
    ciphertext: encrypted,
    salt: salt.toString('hex'),
  };
}

/**
 * Decrypts an AES-256-GCM encrypted payload and verifies authentication tag integrity.
 */
export function decryptAES256GCM(payload: EncryptedPayload, userKeyOrPasswordHash: string): string {
  const salt = Buffer.from(payload.salt, 'hex');
  const iv = Buffer.from(payload.iv, 'hex');
  const authTag = Buffer.from(payload.authTag, 'hex');
  const key = deriveKey(userKeyOrPasswordHash, salt);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(payload.ciphertext, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/**
 * Computes a deterministic SHA-256 fingerprint of a password with server pepper
 * for zero-exposure duplicate/reuse detection across the user's vault items.
 */
export function computePasswordFingerprint(password: string): string {
  return crypto.createHmac('sha256', PEPPER).update(password).digest('hex');
}

/**
 * Calculate information entropy in bits: log2(poolSize^length) = length * log2(poolSize)
 */
export function calculateEntropy(password: string): number {
  if (!password) return 0;
  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 33;

  if (poolSize === 0) return 0;
  return Math.round(password.length * Math.log2(poolSize) * 10) / 10;
}

/**
 * Evaluates password strength using zxcvbn dictionary and heuristic analysis.
 */
export function analyzePasswordStrength(password: string, userInputs: string[] = []): PasswordStrengthReport {
  if (!password) {
    return {
      score: 0,
      guessesLog10: 0,
      crackTimeDisplay: 'Instant',
      crackTimeSeconds: 0,
      feedback: {
        warning: 'Password is empty',
        suggestions: ['Enter a password to analyze'],
      },
      metrics: {
        length: 0,
        hasUppercase: false,
        hasLowercase: false,
        hasNumbers: false,
        hasSymbols: false,
        entropyBits: 0,
        characterVarietyScore: 0,
        patternsDetected: [],
      },
    };
  }

  const result = zxcvbn(password, userInputs);

  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSymbols = /[^a-zA-Z0-9]/.test(password);

  let varietyCount = 0;
  if (hasUppercase) varietyCount++;
  if (hasLowercase) varietyCount++;
  if (hasNumbers) varietyCount++;
  if (hasSymbols) varietyCount++;

  const patternsDetected: string[] = [];
  if (/(.)\1{2,}/.test(password)) patternsDetected.push('Repeated characters');
  if (/123|234|345|456|567|678|789|abc|bcd|cde|def|qwe|asd/i.test(password)) {
    patternsDetected.push('Sequential pattern');
  }
  if (result.sequence.some(seq => seq.pattern === 'dictionary')) {
    patternsDetected.push('Dictionary word or name');
  }
  if (result.sequence.some(seq => seq.pattern === 'spatial')) {
    patternsDetected.push('Keyboard walking pattern');
  }
  if (result.sequence.some(seq => seq.pattern === 'date')) {
    patternsDetected.push('Date or year pattern');
  }

  const crackTimeDisplay = (result.crack_times_display.offline_slow_hashing_1e4_per_second as string) || 'Less than a second';
  const crackTimeSeconds = (result.crack_times_seconds.offline_slow_hashing_1e4_per_second as number) || 0;

  return {
    score: result.score,
    guessesLog10: Math.round(result.guesses_log10 * 10) / 10,
    crackTimeDisplay,
    crackTimeSeconds,
    feedback: {
      warning: result.feedback.warning || '',
      suggestions: result.feedback.suggestions.length > 0
        ? result.feedback.suggestions
        : (result.score >= 3 ? ['Excellent password hygiene'] : ['Use 16+ characters with mixed case, numbers, and symbols']),
    },
    metrics: {
      length: password.length,
      hasUppercase,
      hasLowercase,
      hasNumbers,
      hasSymbols,
      entropyBits: calculateEntropy(password),
      characterVarietyScore: varietyCount,
      patternsDetected,
    },
  };
}

/**
 * Checks if a password has been exposed in data breaches using the
 * Have I Been Pwned (HIBP) k-Anonymity API (v3).
 *
 * Security Guarantee:
 * - The password is SHA-1 hashed locally.
 * - Only the first 5 hexadecimal characters (prefix) are sent to the HIBP API.
 * - The remaining 35 characters (suffix) are matched locally against the returned candidate list.
 * - The actual password or full hash is NEVER sent over the network.
 */
export async function checkPasswordBreach(password: string): Promise<{ breached: boolean; count: number }> {
  if (!password || password.length === 0) {
    return { breached: false, count: 0 };
  }

  try {
    const sha1Hash = crypto.createHash('sha1').update(password).digest('hex').toUpperCase();
    const prefix = sha1Hash.substring(0, 5);
    const suffix = sha1Hash.substring(5);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s timeout

    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: {
        'User-Agent': 'CipherGuard-Password-Hygiene-Scanner',
        'Add-Padding': 'true', // Prevents response length side-channel attacks
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      // If HIBP is temporarily unreachable, fallback gracefully without failing vault operations
      return { breached: false, count: 0 };
    }

    const text = await response.text();
    const lines = text.split('\n');

    for (const line of lines) {
      const [lineSuffix, countStr] = line.trim().split(':');
      if (lineSuffix && lineSuffix.toUpperCase() === suffix) {
        const count = parseInt(countStr || '0', 10);
        return { breached: true, count };
      }
    }

    return { breached: false, count: 0 };
  } catch (err) {
    // Network or timeout failure - non-fatal
    return { breached: false, count: 0 };
  }
}
