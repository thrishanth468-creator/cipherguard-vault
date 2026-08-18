import express, { Request, Response } from 'express';
import crypto from 'crypto';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { db, WebAuthnCredentialDoc } from '../db.js';
import { requireAuth, generateToken, authRateLimiter, AuthenticatedRequest } from '../middleware/auth.js';

const router = express.Router();

function toUint8Array(input: string | Uint8Array | Buffer): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (typeof input === 'string') {
    return new Uint8Array(Buffer.from(input, 'base64url'));
  }
  return new Uint8Array(input);
}

function toBase64URL(input: Uint8Array | Buffer | string): string {
  if (typeof input === 'string') return input;
  return Buffer.from(input).toString('base64url');
}

function stringToUint8Array(str: string): Uint8Array {
  return new Uint8Array(Buffer.from(str, 'utf-8'));
}

function getRpId(req: Request): string {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  return String(host).split(':')[0];
}

function getOrigin(req: Request): string {
  const origin = req.headers.origin;
  if (origin) return String(origin);
  const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

// 1. Generate Registration Options (User must be logged in to register a biometric device)
router.post('/register/options', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const existingCreds = db.getWebAuthnCredentials(user.id);
    const rpID = getRpId(req);

    const options = await generateRegistrationOptions({
      rpName: 'CipherGuard Vault',
      rpID,
      userID: stringToUint8Array(user.id),
      userName: user.email,
      userDisplayName: user.name,
      attestationType: 'none',
      excludeCredentials: existingCreds.map(cred => ({
        id: cred.id,
        transports: cred.transports as any,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });

    const sessionId = crypto.randomUUID();
    db.saveWebAuthnChallenge(sessionId, options.challenge, 'registration', user.id, user.email);

    return res.json({
      sessionId,
      options,
    });
  } catch (err: any) {
    console.error('WebAuthn registration options error:', err);
    return res.status(500).json({ error: 'Failed to generate WebAuthn registration options.' });
  }
});

// 2. Verify Registration Response & Save Credential
router.post('/register/verify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { sessionId, registrationResponse, deviceLabel, deviceType } = req.body;

    if (!sessionId || !registrationResponse) {
      return res.status(400).json({ error: 'Session ID and registration response are required.' });
    }

    const challengeDoc = db.getWebAuthnChallenge(sessionId);
    if (!challengeDoc || challengeDoc.userId !== user.id) {
      return res.status(400).json({ error: 'Registration session expired or invalid. Please try again.' });
    }

    const rpID = getRpId(req);
    const expectedOrigin = getOrigin(req);

    const verification = await verifyRegistrationResponse({
      response: registrationResponse,
      expectedChallenge: challengeDoc.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ error: 'Biometric registration verification failed.' });
    }

    const regInfo = verification.registrationInfo as any;
    
    // Support SimpleWebAuthn v10 and v9 property structures
    const credentialId = regInfo.credential?.id || regInfo.credentialID || (regInfo.credential?.id ? toBase64URL(regInfo.credential.id) : registrationResponse.id);
    const credentialPublicKey = regInfo.credential?.publicKey
      ? (typeof regInfo.credential.publicKey === 'string' ? regInfo.credential.publicKey : toBase64URL(regInfo.credential.publicKey))
      : (regInfo.credentialPublicKey ? toBase64URL(regInfo.credentialPublicKey) : '');
    const counter = typeof regInfo.credential?.counter === 'number' ? regInfo.credential.counter : (regInfo.counter || 0);
    const aaguid = regInfo.aaguid || regInfo.credentialDeviceType || '';

    const newCredential: WebAuthnCredentialDoc = {
      id: credentialId,
      userId: user.id,
      deviceName: deviceLabel?.trim() || 'System Biometric Authenticator',
      deviceType: deviceType || (registrationResponse.authenticatorAttachment === 'platform' ? 'platform' : 'security_key'),
      publicKey: credentialPublicKey,
      counter,
      transports: registrationResponse.response?.transports || ['internal'],
      createdAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString(),
      aaguid,
    };

    db.saveWebAuthnCredential(newCredential);
    db.removeWebAuthnChallenge(sessionId);

    db.addAuditLog({
      userId: user.id,
      action: 'WEBAUTHN_AUTHENTICATOR_REGISTERED',
      details: `Biometric / Security Key registered: "${newCredential.deviceName}" (${newCredential.deviceType})`,
      severity: 'success',
    });

    return res.status(201).json({
      message: 'Biometric authenticator successfully registered!',
      credential: {
        id: newCredential.id,
        deviceName: newCredential.deviceName,
        deviceType: newCredential.deviceType,
        createdAt: newCredential.createdAt,
        lastUsedAt: newCredential.lastUsedAt,
      },
    });
  } catch (err: any) {
    console.error('WebAuthn verify registration error:', err);
    return res.status(500).json({ error: err.message || 'Failed to verify WebAuthn registration.' });
  }
});

// 3. Generate Authentication Options (For Login or Vault Unlock)
router.post('/authenticate/options', authRateLimiter(30, 60000), async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    let allowCredentials: any[] | undefined = undefined;
    let targetUserId: string | undefined = undefined;

    if (email) {
      const user = db.findUserByEmail(email);
      if (user) {
        targetUserId = user.id;
        const userCreds = db.getWebAuthnCredentials(user.id);
        if (userCreds.length > 0) {
          allowCredentials = userCreds.map(c => ({
            id: c.id,
            transports: c.transports as any,
          }));
        }
      }
    }

    const rpID = getRpId(req);
    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials,
      userVerification: 'preferred',
    });

    const sessionId = crypto.randomUUID();
    db.saveWebAuthnChallenge(sessionId, options.challenge, 'authentication', targetUserId, email);

    return res.json({
      sessionId,
      options,
    });
  } catch (err: any) {
    console.error('WebAuthn authentication options error:', err);
    return res.status(500).json({ error: 'Failed to generate WebAuthn authentication challenge.' });
  }
});

// 4. Verify Authentication Assertion (Unlocks Vault & Returns Access Token)
router.post('/authenticate/verify', authRateLimiter(20, 60000), async (req: Request, res: Response) => {
  try {
    const { sessionId, authenticationResponse } = req.body;

    if (!sessionId || !authenticationResponse) {
      return res.status(400).json({ error: 'Session ID and authentication response are required.' });
    }

    const challengeDoc = db.getWebAuthnChallenge(sessionId);
    if (!challengeDoc) {
      return res.status(400).json({ error: 'Authentication challenge expired or invalid. Please try again.' });
    }

    const credentialId = authenticationResponse.id;
    const credential = db.findWebAuthnCredentialById(credentialId);
    if (!credential) {
      return res.status(401).json({ error: 'Unknown security key or biometric credential.' });
    }

    const user = db.findUserById(credential.userId);
    if (!user) {
      return res.status(401).json({ error: 'Associated user account not found.' });
    }

    const rpID = getRpId(req);
    const expectedOrigin = getOrigin(req);

    // Convert stored public key to Uint8Array
    const publicKeyUint8 = toUint8Array(credential.publicKey);

    const verification = await verifyAuthenticationResponse({
      response: authenticationResponse,
      expectedChallenge: challengeDoc.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      credential: {
        id: credential.id,
        publicKey: publicKeyUint8,
        counter: credential.counter,
        transports: credential.transports as any,
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      db.addAuditLog({
        userId: user.id,
        action: 'WEBAUTHN_AUTH_FAILED',
        details: `Failed biometric unlock assertion for device: ${credential.deviceName}`,
        severity: 'warning',
      });
      return res.status(401).json({ error: 'Biometric verification failed.' });
    }

    // Update credential counter and lastUsedAt
    const newCounter = verification.authenticationInfo?.newCounter ?? credential.counter;
    db.updateWebAuthnCredential(credential.id, {
      counter: newCounter,
      lastUsedAt: new Date().toISOString(),
    });

    db.removeWebAuthnChallenge(sessionId);
    db.updateUser(user.id, { lastLogin: new Date().toISOString() });

    db.addAuditLog({
      userId: user.id,
      action: 'VAULT_UNLOCKED_BIOMETRICS',
      details: `Vault unlocked with biometric / security key: "${credential.deviceName}"`,
      severity: 'success',
    });

    // Generate authenticated token with user password hash to allow instant AES-256 vault decryption
    const token = generateToken(user, user.passwordHash);

    return res.json({
      message: 'Biometric authentication successful. Vault unlocked.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        settings: user.settings,
      },
      credential: {
        id: credential.id,
        deviceName: credential.deviceName,
      },
    });
  } catch (err: any) {
    console.error('WebAuthn verify auth error:', err);
    return res.status(500).json({ error: err.message || 'Biometric authentication verification error.' });
  }
});

// 5. List Registered WebAuthn Authenticators for Current User
router.get('/credentials', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const creds = db.getWebAuthnCredentials(user.id);
  return res.json({
    credentials: creds.map(c => ({
      id: c.id,
      deviceName: c.deviceName,
      deviceType: c.deviceType || 'platform',
      transports: c.transports,
      createdAt: c.createdAt,
      lastUsedAt: c.lastUsedAt,
    })),
  });
});

// 6. Rename Credential
router.put('/credentials/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { id } = req.params;
  const { deviceName } = req.body;

  if (!deviceName || !deviceName.trim()) {
    return res.status(400).json({ error: 'Device name is required.' });
  }

  const credential = db.findWebAuthnCredentialById(id);
  if (!credential || credential.userId !== user.id) {
    return res.status(404).json({ error: 'Credential not found.' });
  }

  db.updateWebAuthnCredential(id, { deviceName: deviceName.trim() });

  db.addAuditLog({
    userId: user.id,
    action: 'WEBAUTHN_CREDENTIAL_RENAMED',
    details: `Renamed biometric authenticator to "${deviceName.trim()}"`,
    severity: 'info',
  });

  return res.json({ message: 'Device name updated successfully.' });
});

// 7. Delete/Revoke Credential
router.delete('/credentials/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { id } = req.params;

  const credential = db.findWebAuthnCredentialById(id);
  if (!credential || credential.userId !== user.id) {
    return res.status(404).json({ error: 'Credential not found.' });
  }

  const deleted = db.deleteWebAuthnCredential(id, user.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Credential could not be removed.' });
  }

  db.addAuditLog({
    userId: user.id,
    action: 'WEBAUTHN_CREDENTIAL_REVOKED',
    details: `Revoked biometric authenticator: "${credential.deviceName}"`,
    severity: 'warning',
  });

  return res.json({ message: 'Biometric authenticator successfully revoked.' });
});

export default router;
