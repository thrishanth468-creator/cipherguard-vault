import {
  startRegistration,
  startAuthentication,
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
} from '@simplewebauthn/browser';
import { api, setStoredToken } from './api';
import { UserProfile, WebAuthnCredentialItem } from '../types';

export interface BiometricCapability {
  supported: boolean;
  platformAvailable: boolean;
}

/**
 * Checks whether the current browser and platform support WebAuthn and biometrics
 */
export async function checkBiometricCapabilities(): Promise<BiometricCapability> {
  const supported = browserSupportsWebAuthn();
  let platformAvailable = false;
  if (supported) {
    try {
      platformAvailable = await platformAuthenticatorIsAvailable();
    } catch {
      platformAvailable = false;
    }
  }
  return {
    supported,
    platformAvailable,
  };
}

/**
 * Registers a new biometric or security key authenticator with WebAuthn
 */
export async function registerWebAuthnDevice(
  deviceLabel?: string,
  deviceType?: 'platform' | 'cross-platform' | 'security_key'
): Promise<{ success: boolean; credential?: WebAuthnCredentialItem; error?: string }> {
  try {
    if (!browserSupportsWebAuthn()) {
      return { success: false, error: 'WebAuthn is not supported on this browser or platform.' };
    }

    // 1. Get options from server
    const { sessionId, options } = await api.getWebAuthnRegisterOptions();

    // 2. Prompt user via browser WebAuthn API (Face ID, Touch ID, Windows Hello, Security Key)
    const registrationResponse = await startRegistration({ optionsJSON: options });

    // 3. Verify on server
    const result = await api.verifyWebAuthnRegistration({
      sessionId,
      registrationResponse,
      deviceLabel: deviceLabel || 'Biometric Authenticator',
      deviceType,
    });

    return {
      success: true,
      credential: result.credential,
    };
  } catch (err: any) {
    console.error('Registration failed:', err);
    let errorMessage = err.message || 'WebAuthn registration failed';
    if (err.name === 'NotAllowedError') {
      errorMessage = 'Biometric registration was cancelled or timed out.';
    } else if (err.name === 'InvalidStateError') {
      errorMessage = 'This biometric authenticator or security key is already registered on your account.';
    }
    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Performs WebAuthn authentication (Touch ID, Face ID, Windows Hello, Security Key)
 * to unlock vault or sign in.
 */
export async function authenticateWithWebAuthn(email?: string): Promise<{
  success: boolean;
  token?: string;
  user?: UserProfile;
  error?: string;
}> {
  try {
    if (!browserSupportsWebAuthn()) {
      return { success: false, error: 'WebAuthn is not supported on this browser.' };
    }

    // 1. Request authentication options
    const { sessionId, options } = await api.getWebAuthnAuthOptions(email);

    // 2. Trigger browser passkey/biometric prompt
    const authenticationResponse = await startAuthentication({ optionsJSON: options });

    // 3. Verify assertion on server and receive decryption token
    const result = await api.verifyWebAuthnAuthentication({
      sessionId,
      authenticationResponse,
    });

    // 4. Save token to storage
    setStoredToken(result.token, true);

    return {
      success: true,
      token: result.token,
      user: result.user,
    };
  } catch (err: any) {
    console.error('WebAuthn authentication failed:', err);
    let errorMessage = err.message || 'Biometric authentication failed';
    if (err.name === 'NotAllowedError') {
      errorMessage = 'Biometric verification was cancelled or timed out.';
    }
    return {
      success: false,
      error: errorMessage,
    };
  }
}
