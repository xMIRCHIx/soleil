/**
 * Salted PBKDF2 hashing via Web Crypto API for App PIN Lock & Diary Privacy Lock.
 * Plaintext PINs are never stored or logged.
 */

function bufferToHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function hashPin(pin: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `pbkdf2$${bufferToHex(salt)}$${bufferToHex(derived)}`;
}

export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  try {
    const [scheme, saltHex, hashHex] = storedHash.split('$');
    if (scheme !== 'pbkdf2' || !saltHex || !hashHex) return false;
    const salt = hexToBytes(saltHex);
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100_000, hash: 'SHA-256' },
      keyMaterial,
      256,
    );
    const candidate = bufferToHex(derived);
    if (candidate.length !== hashHex.length) return false;
    // Constant-time comparison
    let diff = 0;
    for (let i = 0; i < candidate.length; i++) {
      diff |= candidate.charCodeAt(i) ^ hashHex.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

export async function isBiometricAvailable(): Promise<boolean> {
  try {
    if (typeof window === 'undefined' || !('PublicKeyCredential' in window)) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function triggerBiometricCheck(): Promise<{ ok: boolean; reason?: string }> {
  try {
    const available = await isBiometricAvailable();
    if (!available) {
      return { ok: false, reason: 'Platform biometric authenticator is not available on this device.' };
    }
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'SOLEIL' },
        user: { id: userId, name: 'soleil-user', displayName: 'SOLEIL Local Unlock' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000,
      },
    });
    return { ok: Boolean(cred) };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Biometric verification was cancelled.',
    };
  }
}
