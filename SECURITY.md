# Security & Cryptographic Architecture

## Core Security Invariants
1. **PCI DSS v4.0 §3.3.1 Hard Boundary:** Card verification values (`CVV`/`CVC`) and `PIN` codes are replaced with irreversible markers (`[PURGED_CARD_CVV_PCI_3.3.1]`, `[PURGED_CARD_PIN_PCI_3.3.1]`) and are **never** stored in the reversible vault.
2. **Authenticated Encryption (Web Crypto API):** Reversible placeholders (`{{PERSON_NAME_0001}}`, `{{IBAN_0001}}`, etc.) are encrypted per document using `AES-256-GCM` with keys derived via `HKDF-SHA256` and authenticated AAD binding (`documentId` + `profile`).
3. **Human-in-the-Loop Irreversible Gates:** Both `rehydrate_response` and `purge_session_vault` are declared `irreversible` in `site-actions.js` and enforce native confirmation dialogs (`site.js`). Decrypted plaintext is rendered exclusively in the browser DOM (`0 bytes` echoed to the LLM tool response).
4. **Tamper-Evident SHA-256 Ledger:** Each firewall action hashes `(prevHash || seq || action || timestamp || summary)` using Web Crypto `SHA-256`. Modifying even 1 byte breaks chain verification immediately (`tests/agentified.test.mjs` test #5).
5. **Strict Sandbox Isolation:** `/runtime/sandbox-worker.js` is served with `Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'` via Cloudflare Edge Worker.

## Automated Security Verification
Run `node --test "tests/*.test.mjs"` to verify all 8 cryptographic, PCI 3.3.1 purge, human confirmation, tamper detection, and cross-origin bridge invariants locally.
