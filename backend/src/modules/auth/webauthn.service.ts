import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { Errors } from '../../common/errors/app-error';
import { env } from '../../config/env';

interface StoredChallenge {
  challenge: string;
  expiresAt: number;
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const challengeStore = new Map<string, StoredChallenge>();

function setChallenge(key: string, challenge: string): void {
  const now = Date.now();
  // Prune expired entries opportunistically
  for (const [k, v] of challengeStore.entries()) {
    if (v.expiresAt < now) challengeStore.delete(k);
  }
  challengeStore.set(key, { challenge, expiresAt: now + CHALLENGE_TTL_MS });
}

function consumeChallenge(key: string): string {
  const entry = challengeStore.get(key);
  challengeStore.delete(key);
  if (!entry || entry.expiresAt < Date.now()) {
    throw Errors.badRequest('Biometric verification challenge has expired. Please try again.');
  }
  return entry.challenge;
}

function resolveRpIdAndOrigins(originHeader?: string): { rpID: string; expectedOrigins: string[] } {
  const configuredOrigins = env.WEBAUTHN_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const expectedOrigins = new Set(configuredOrigins);
  let rpID = env.WEBAUTHN_RP_ID;

  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (
        env.NODE_ENV === 'development' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        rpID = parsed.hostname;
        expectedOrigins.add(parsed.origin);
      }
    } catch {
      // keep defaults
    }
  }

  return { rpID, expectedOrigins: Array.from(expectedOrigins) };
}

export async function buildRegistrationOptions(
  user: { id: string; email: string; fullName: string },
  existingCredentialIds: string[],
  originHeader?: string,
) {
  const { rpID } = resolveRpIdAndOrigins(originHeader);

  const options = await generateRegistrationOptions({
    rpName: env.WEBAUTHN_RP_NAME,
    rpID,
    userName: user.email,
    userDisplayName: user.fullName,
    attestationType: 'none',
    excludeCredentials: existingCredentialIds.map((id) => ({ id })),
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      userVerification: 'required',
      residentKey: 'preferred',
    },
  });

  setChallenge(`reg:${user.id}`, options.challenge);
  return options;
}

export async function verifyPasskeyRegistrationResponse(
  userId: string,
  response: RegistrationResponseJSON,
  originHeader?: string,
) {
  const expectedChallenge = consumeChallenge(`reg:${userId}`);
  const { rpID, expectedOrigins } = resolveRpIdAndOrigins(originHeader);

  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: expectedOrigins,
    expectedRPID: rpID,
    requireUserVerification: true,
  });

  if (!verification.verified || !verification.registrationInfo) {
    throw Errors.badRequest('Biometric passkey registration could not be verified.');
  }

  const { credential } = verification.registrationInfo;
  return {
    credentialId: credential.id,
    publicKeyBase64Url: Buffer.from(credential.publicKey).toString('base64url'),
    counter: credential.counter,
  };
}

export async function buildAuthenticationOptions(
  challengeKey: string,
  allowedCredentialIds: string[],
  originHeader?: string,
) {
  const { rpID } = resolveRpIdAndOrigins(originHeader);

  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: 'required',
    allowCredentials: allowedCredentialIds.map((id) => ({ id })),
  });

  setChallenge(challengeKey, options.challenge);
  return options;
}

export async function verifyPasskeyAuthenticationResponse(
  challengeKey: string,
  credentialRecord: { credentialId: string; publicKey: string; counter: number },
  response: AuthenticationResponseJSON,
  originHeader?: string,
) {
  const expectedChallenge = consumeChallenge(challengeKey);
  const { rpID, expectedOrigins } = resolveRpIdAndOrigins(originHeader);

  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: expectedOrigins,
    expectedRPID: rpID,
    requireUserVerification: true,
    credential: {
      id: credentialRecord.credentialId,
      publicKey: new Uint8Array(Buffer.from(credentialRecord.publicKey, 'base64url')),
      counter: credentialRecord.counter,
    },
  });

  if (!verification.verified) {
    throw Errors.unauthorized('Biometric passkey signature verification failed.');
  }

  return {
    verified: true,
    newCounter: verification.authenticationInfo.newCounter,
  };
}
