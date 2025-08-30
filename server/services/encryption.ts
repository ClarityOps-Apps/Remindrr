import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.PII_ENC_KEY || 'default-encryption-key-change-in-production-32-chars';
const ALGORITHM = 'aes-256-gcm';

export function encrypt(text: string): Buffer {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipher(ALGORITHM, ENCRYPTION_KEY);
  cipher.setAutoPadding(true);
  
  let encrypted = cipher.update(text, 'utf8');
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  
  const authTag = cipher.getAuthTag();
  
  // Combine iv, authTag, and encrypted data
  return Buffer.concat([iv, authTag, encrypted]);
}

export function decrypt(encryptedBuffer: Buffer): string {
  const iv = encryptedBuffer.subarray(0, 16);
  const authTag = encryptedBuffer.subarray(16, 32);
  const encrypted = encryptedBuffer.subarray(32);
  
  const decipher = crypto.createDecipher(ALGORITHM, ENCRYPTION_KEY);
  decipher.setAuthTag(authTag);
  
  let decrypted = decipher.update(encrypted);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  
  return decrypted.toString('utf8');
}
