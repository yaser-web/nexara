const ALGO = 'AES-GCM';
const KEY_LENGTH = 256;

async function deriveKey(conversationId: string): Promise<CryptoKey> {
  const secret = process.env.ENCRYPTION_SECRET || 'nexara-default-secret-change-in-prod';
  const raw = `${secret}:${conversationId}`;
  const enc = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(raw),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode('nexara-salt-v1'),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: ALGO, length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMessage(
  plaintext: string,
  conversationId: string
): Promise<{ ciphertext: string; iv: string }> {
  const key = await deriveKey(conversationId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();

  const encrypted = await crypto.subtle.encrypt(
    { name: ALGO, iv },
    key,
    enc.encode(plaintext)
  );

  return {
    ciphertext: Buffer.from(encrypted).toString('base64'),
    iv: Buffer.from(iv).toString('base64'),
  };
}

export async function decryptMessage(
  ciphertext: string,
  iv: string,
  conversationId: string
): Promise<string> {
  const key = await deriveKey(conversationId);
  const dec = new TextDecoder();

  const decrypted = await crypto.subtle.decrypt(
    { name: ALGO, iv: Buffer.from(iv, 'base64') },
    key,
    Buffer.from(ciphertext, 'base64')
  );

  return dec.decode(decrypted);
}

export function buildConversationId(userIdA: string, userIdB?: string): string {
  if (!userIdB) return 'group_all';
  const sorted = [userIdA, userIdB].sort();
  return `dm_${sorted[0]}_${sorted[1]}`;
}
