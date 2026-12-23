/**
 * Browser-Native Zero-Egress AES-256-GCM Cryptographic Vault & SHA-256 Hash-Chained Audit Ledger.
 * Uses standard Web Crypto API (`globalThis.crypto.subtle`) — runs 100% client-side in browsers
 * and in Node.js 22+ with zero external dependencies and zero server egress.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const clean = String(hex || '').trim();
  if (clean.length % 2 !== 0) {
    throw new Error('Invalid hex string length.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Generates an ephemeral 256-bit browser-session master key (hex) kept strictly in RAM.
 */
export function generateMasterKeyHex() {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Computes a standard SHA-256 hex digest using Web Crypto.
 */
export async function sha256Hex(input) {
  const data = typeof input === 'string' ? textEncoder.encode(input) : input;
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

/**
 * Derives an isolated per-document AES-256-GCM CryptoKey via HKDF-SHA256.
 */
async function deriveDocumentKey(masterKeyHex, resourceId, saltBytes) {
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    hexToBytes(masterKeyHex),
    'HKDF',
    false,
    ['deriveKey'],
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: saltBytes,
      info: textEncoder.encode(`qingjiao-oaw-vault:v1:${resourceId}`),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/**
 * Encrypts a reversible token-to-plaintext mapping object with AES-256-GCM + AAD binding.
 * Web Crypto appends the 128-bit GCM authentication tag to the end of ciphertext.
 */
export async function encryptVaultMapping(mappingObj, masterKeyHex, resourceId) {
  const saltBytes = new Uint8Array(16);
  const ivBytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(saltBytes);
  globalThis.crypto.getRandomValues(ivBytes);

  const docKey = await deriveDocumentKey(masterKeyHex, resourceId, saltBytes);
  const aad = textEncoder.encode(`aad:${resourceId}:v1`);
  const plaintext = textEncoder.encode(JSON.stringify(mappingObj || {}));

  const encryptedBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes, additionalData: aad, tagLength: 128 },
    docKey,
    plaintext,
  );
  const encryptedBytes = new Uint8Array(encryptedBuf);
  const fingerprint = (await sha256Hex(encryptedBytes)).slice(0, 16);

  return {
    version: 'QJV-OAW-1',
    algorithm: 'AES-256-GCM',
    kdf: 'HKDF-SHA256',
    resourceId,
    saltHex: bytesToHex(saltBytes),
    ivHex: bytesToHex(ivBytes),
    ciphertextB64: bytesToBase64(encryptedBytes),
    fingerprint,
    tokenCount: Object.keys(mappingObj || {}).length,
    tokenKeys: Object.keys(mappingObj || {}),
    createdAt: new Date().toISOString(),
  };
}

/**
 * Decrypts an AES-256-GCM vault envelope and verifies AAD + 128-bit GCM authentication tag.
 */
export async function decryptVaultMapping(envelope, masterKeyHex, resourceId) {
  if (!envelope || envelope.version !== 'QJV-OAW-1') {
    throw new Error('Invalid or unsupported QingJiao vault envelope version.');
  }
  const saltBytes = hexToBytes(envelope.saltHex);
  const ivBytes = hexToBytes(envelope.ivHex);
  const ciphertextBytes = base64ToBytes(envelope.ciphertextB64);
  const docKey = await deriveDocumentKey(masterKeyHex, resourceId, saltBytes);
  const aad = textEncoder.encode(`aad:${resourceId}:v1`);

  const decryptedBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes, additionalData: aad, tagLength: 128 },
    docKey,
    ciphertextBytes,
  );
  return JSON.parse(textDecoder.decode(decryptedBuf));
}

/**
 * Lossless local re-hydration: replaces {{ENTITY_0001}} placeholders inside an AI response
 * with original values from the decrypted local vault mapping.
 */
export function restoreTextFromMapping(redactedText, vaultMapping) {
  let output = String(redactedText || '');
  const restoredTokens = [];
  const missingTokens = [];

  const tokenMatches = output.match(/\{\{[A-Z0-9_]+_\d{4}\}\}/g) || [];
  const uniqueTokens = [...new Set(tokenMatches)];

  for (const token of uniqueTokens) {
    if (Object.prototype.hasOwnProperty.call(vaultMapping, token)) {
      output = output.split(token).join(vaultMapping[token]);
      restoredTokens.push(token);
    } else {
      missingTokens.push(token);
    }
  }

  return {
    restoredText: output,
    restoredCount: restoredTokens.length,
    restoredTokens,
    missingTokens,
  };
}

/**
 * Computes a deterministic SHA-256 hash-chain link for tamper-evident compliance receipts.
 */
export async function computeAuditHash(prevHash, entryPayload) {
  const canonical = JSON.stringify({
    prevHash: prevHash || 'GENESIS',
    id: entryPayload.id,
    timestamp: entryPayload.timestamp,
    action: entryPayload.action,
    profile: entryPayload.profile || '',
    resourceId: entryPayload.resourceId || '',
    summary: entryPayload.summary || '',
    fingerprint: entryPayload.fingerprint || '',
    findingsCount: Number(entryPayload.findingsCount || 0),
    purgedCount: Number(entryPayload.purgedCount || 0),
  });
  return sha256Hex(canonical);
}

/**
 * Verifies cryptographic integrity of the entire Compliance Audit Ledger (detects 1-byte tampering).
 */
export async function verifyAuditChain(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { valid: true, checkedCount: 0, brokenIndex: -1, headHash: 'GENESIS' };
  }
  let expectedPrev = 'GENESIS';
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if ((entry.prevHash || 'GENESIS') !== expectedPrev) {
      return {
        valid: false,
        checkedCount: i + 1,
        brokenIndex: i,
        reason: `prevHash mismatch at block #${i + 1}`,
        headHash: entry.hash || '',
      };
    }
    const recomputed = await computeAuditHash(expectedPrev, entry);
    if (recomputed !== entry.hash) {
      return {
        valid: false,
        checkedCount: i + 1,
        brokenIndex: i,
        reason: `SHA-256 hash mismatch at block #${i + 1} (${entry.id || 'unknown'})`,
        headHash: entry.hash || '',
      };
    }
    expectedPrev = entry.hash;
  }
  return {
    valid: true,
    checkedCount: entries.length,
    brokenIndex: -1,
    headHash: expectedPrev,
  };
}
