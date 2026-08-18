import zxcvbn from 'zxcvbn';
import { PasswordStrengthReport } from '../types';

export interface GeneratorConfig {
  length: number;
  useUppercase: boolean;
  useLowercase: boolean;
  useNumbers: boolean;
  useSymbols: boolean;
  avoidAmbiguous: boolean; // avoid 0, O, o, 1, l, I
}

const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const NUMBER_CHARS = '0123456789';
const SYMBOL_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?';
const AMBIGUOUS_REGEX = /[0Oo1lI|`'"]/;

export function generateRandomPassword(config: GeneratorConfig): string {
  let charset = '';
  if (config.useUppercase) charset += UPPERCASE_CHARS;
  if (config.useLowercase) charset += LOWERCASE_CHARS;
  if (config.useNumbers) charset += NUMBER_CHARS;
  if (config.useSymbols) charset += SYMBOL_CHARS;

  if (!charset) {
    charset = LOWERCASE_CHARS + NUMBER_CHARS;
  }

  if (config.avoidAmbiguous) {
    charset = charset.split('').filter(c => !AMBIGUOUS_REGEX.test(c)).join('');
  }

  const length = Math.max(4, Math.min(128, config.length || 16));
  const array = new Uint32Array(length);
  window.crypto.getRandomValues(array);

  let result = '';
  for (let i = 0; i < length; i++) {
    result += charset[array[i] % charset.length];
  }

  return result;
}

export function evaluatePasswordClient(password: string): PasswordStrengthReport {
  if (!password) {
    return {
      score: 0,
      guessesLog10: 0,
      crackTimeDisplay: 'Instant',
      crackTimeSeconds: 0,
      feedback: {
        warning: 'Password cannot be blank',
        suggestions: ['Enter at least 12 characters with varied characters'],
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

  const result = zxcvbn(password);
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSymbols = /[^a-zA-Z0-9]/.test(password);

  let variety = 0;
  if (hasUppercase) variety++;
  if (hasLowercase) variety++;
  if (hasNumbers) variety++;
  if (hasSymbols) variety++;

  let poolSize = 0;
  if (hasLowercase) poolSize += 26;
  if (hasUppercase) poolSize += 26;
  if (hasNumbers) poolSize += 10;
  if (hasSymbols) poolSize += 33;

  const entropyBits = poolSize > 0 ? Math.round(password.length * Math.log2(poolSize) * 10) / 10 : 0;

  const patternsDetected: string[] = [];
  if (/(.)\1{2,}/.test(password)) patternsDetected.push('Repeated characters');
  if (/123|234|345|456|567|678|789|abc|bcd|cde|def|qwe|asd/i.test(password)) {
    patternsDetected.push('Sequential pattern');
  }

  return {
    score: result.score,
    guessesLog10: Math.round(result.guesses_log10 * 10) / 10,
    crackTimeDisplay: (result.crack_times_display.offline_slow_hashing_1e4_per_second as string) || 'Less than a second',
    crackTimeSeconds: (result.crack_times_seconds.offline_slow_hashing_1e4_per_second as number) || 0,
    feedback: {
      warning: result.feedback.warning || '',
      suggestions: result.feedback.suggestions.length > 0
        ? result.feedback.suggestions
        : (result.score >= 3 ? ['Strong and resilient password'] : ['Mix symbols, numbers and uppercase letters']),
    },
    metrics: {
      length: password.length,
      hasUppercase,
      hasLowercase,
      hasNumbers,
      hasSymbols,
      entropyBits,
      characterVarietyScore: variety,
      patternsDetected,
    },
  };
}

/**
 * Copies sensitive text to clipboard and schedules a self-destruct clear
 */
let clipboardTimeoutId: any = null;
export async function copySecureToClipboard(
  text: string,
  clearAfterSeconds = 30,
  onCleared?: () => void
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);

    if (clipboardTimeoutId) {
      clearTimeout(clipboardTimeoutId);
    }

    if (clearAfterSeconds > 0) {
      clipboardTimeoutId = setTimeout(async () => {
        try {
          // Attempt to wipe clipboard if it still holds our text or replace with empty space
          const currentText = await navigator.clipboard.readText().catch(() => null);
          if (currentText === text) {
            await navigator.clipboard.writeText('');
          }
        } catch {
          // Clipboard read/write may be blocked in some browser settings
        }
        if (onCleared) onCleared();
      }, clearAfterSeconds * 1000);
    }

    return true;
  } catch (err) {
    console.error('Failed to copy to clipboard:', err);
    return false;
  }
}
