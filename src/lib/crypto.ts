import { TransferFileItem } from '../types/transfer';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptFilesPayload(
  files: TransferFileItem[],
  password: string
): Promise<{ saltBase64: string; encryptedBase64: string }> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);

  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(files));
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext
  );

  const cipherBytes = new Uint8Array(cipherBuffer);
  const combined = new Uint8Array(iv.byteLength + cipherBytes.byteLength);
  combined.set(iv, 0);
  combined.set(cipherBytes, iv.byteLength);

  return {
    saltBase64: toBase64(salt),
    encryptedBase64: toBase64(combined),
  };
}

export async function decryptFilesPayload(
  encryptedBase64: string,
  saltBase64: string,
  password: string
): Promise<TransferFileItem[]> {
  try {
    const salt = fromBase64(saltBase64);
    const combined = fromBase64(encryptedBase64);
    const iv = combined.slice(0, 12);
    const cipherBytes = combined.slice(12);

    const key = await deriveAesKey(password, salt);
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipherBytes as BufferSource
    );

    const decoder = new TextDecoder();
    const parsed = JSON.parse(decoder.decode(decryptedBuffer));
    if (!Array.isArray(parsed)) {
      throw new Error('Malformed decrypted payload');
    }
    return parsed as TransferFileItem[];
  } catch {
    throw new Error('Incorrect access passcode. Please verify and try again.');
  }
}

export function generateStrongPasscode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = window.crypto.getRandomValues(new Uint8Array(8));
  let segment1 = '';
  let segment2 = '';
  for (let i = 0; i < 4; i++) {
    segment1 += chars[bytes[i] % chars.length];
    segment2 += chars[bytes[i + 4] % chars.length];
  }
  return `EMP-${segment1}-${segment2}`;
}

export function generateSecureId(prefix: string): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(9));
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}_${suffix}`;
}
