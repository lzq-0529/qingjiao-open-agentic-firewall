/**
 * Pure in-memory state controller for QingJiao Privacy Firewall.
 * Zero DOM coupling — powers both the browser workbench UI (script.js) and Node integration tests.
 *
 * Security invariant:
 * - Raw document plaintext and the session AES-256-GCM master key NEVER leave this local store.
 * - `getSafeState()` exposes ONLY redacted output, masked entity previews, vault ciphertext metadata,
 *   and SHA-256 audit blocks so even a visitor's BYOK LLM never receives unredacted PII/PHI/PCI.
 */

import { COMPLIANCE_PROFILES, DEMO_SAMPLES, OUTPUT_MODES, getProfile } from './profiles.js';
import { redactText } from './detector.js';
import {
  computeAuditHash,
  decryptVaultMapping,
  encryptVaultMapping,
  generateMasterKeyHex,
  restoreTextFromMapping,
  sha256Hex,
  verifyAuditChain,
} from './browserVault.js';

export const CHECKSUM_VALIDATORS = [
  { id: 'luhn', name: 'Payment Card PAN', standard: 'ISO/IEC 7812-1 (Luhn)', regulation: 'PCI DSS v4.0 §3.4.1' },
  { id: 'pci-sad', name: 'CVV / CVC / PIN Purge', standard: 'Non-Vaultable Hard Purge', regulation: 'PCI DSS v4.0 §3.3.1' },
  { id: 'iban', name: 'International IBAN', standard: 'ISO 7064 MOD 97-10', regulation: 'GDPR / GLBA' },
  { id: 'aba', name: 'US ABA Routing', standard: 'Weighted Mod-10 + IIN', regulation: 'GLBA / FRCP 5.2' },
  { id: 'ssn', name: 'US SSN', standard: 'SSA Area/Group/Serial Rules', regulation: 'HIPAA §164.514 / FRCP 5.2' },
  { id: 'nhs', name: 'UK NHS Number', standard: 'Modulus 11 Check Digit', regulation: 'UK GDPR / NHS' },
  { id: 'npi', name: 'US Healthcare NPI', standard: 'Luhn + 80840 Prefix', regulation: 'HIPAA Provider ID' },
  { id: 'vin', name: 'Vehicle VIN', standard: 'ISO 3779 Check Digit', regulation: 'HIPAA Safe Harbor #12' },
  { id: 'de-id', name: 'German Steuer-ID', standard: 'ISO 7064 MOD 11,10', regulation: 'GDPR / DE Tax' },
  { id: 'fr-nir', name: 'French INSEE / NIR', standard: 'MOD 97 + Corsica 2A/2B', regulation: 'GDPR / CNIL' },
  { id: 'es-dni', name: 'Spanish DNI / NIE', standard: 'MOD 23 Letter Check', regulation: 'GDPR / LOPDGDD' },
  { id: 'nl-pt', name: 'Dutch BSN & Portuguese NIF', standard: '11-Proof & MOD 11', regulation: 'EU GDPR National ID' },
];

export const SITE_FACTS = {
  brand: 'QingJiao Privacy Firewall',
  siteUrl: 'https://agentic.qingjiaolab.com/',
  networkUrl: 'https://agentic.qingjiaolab.com/qingjiao_privacy_firewall',
  githubUrl: 'https://github.com/lzq-0529/qingjiao-open-agentic-firewall',
  flagshipUrl: 'https://global.qingjiaolab.com/',
  partnerSite: {
    name: 'Agent Customs',
    pageUrl: 'https://montbaga.github.io/agent-customs/',
    networkUrl: 'https://montbaga.github.io/agent-customs/agent_customs',
    purpose: 'Inspects third-party Open Agentic Websites for manifest conformance, hidden prompt-injection instructions, reachable origins, and drift.',
  },
  supportedCapabilities: [
    'Client-side deterministic detection across 12 mathematical checksums, HIPAA 18 Safe Harbor identifiers, FRCP 5.2 legal identifiers, PCI DSS v4.0 cards/IBAN/ABA, and OWASP LLM02 secrets.',
    'Non-vaultable PCI DSS v4.0 §3.3.1 hard purge for CVV, CVC, and PIN codes (never stored in Vault, never sent to LLMs).',
    'Browser-local Web Crypto AES-256-GCM + HKDF-SHA256 reversible vault for lossless local re-hydration of AI drafts.',
    'Tamper-evident SHA-256 hash-chained compliance audit ledger with 1-byte tamper verification and JSON receipt export.',
    'Cross-origin Open Agentic Web action bridge sharing read-only compliance catalog, stateless payload sanitization, and receipt verification with any peer site.',
    'Cross-origin destination trust checks via Agent Customs (after visitor consent card).',
  ],
  unsupportedCapabilities: [
    'Uploading or storing raw files, PDFs, or audio recordings on any backend server (100% static browser execution only).',
    'Providing formal legal counsel, HIPAA Business Associate Agreements (BAA), or certified QSA PCI audits.',
    'Decrypting or recovering irreversibly purged PCI DSS 3.3.1 CVV/PIN codes or vault keys after session purge/tab reload.',
    'Sending emails, writing to external databases, or billing/payment processing.',
  ],
};

export const SAMPLE_AI_DRAFTS = {
  hipaa: `Prior-Authorization Clinical Triage Brief (LLM-Generated on Sanitized Input):
1. Patient {{PATIENT_NAME_0001}} ({{MEDICAL_RECORD_NO_0001}}, Health Plan {{HEALTH_PLAN_ID_0001}}) requires urgent oncology prior-authorization review for Grade 2 neutropenia post-Cycle 3.
2. Attending clinician {{PERSON_NAME_0001}} (NPI {{US_NPI_0001}}) should verify infusion hardware logs for {{DEVICE_SERIAL_0001}} prior to Cycle 4.
3. Contact outreach for scheduling updates should be routed to {{PHONE_NUMBER_0001}} / {{EMAIL_ADDRESS_0001}}.`,
  legal: `Executive Litigation Summary (LLM-Generated on Sanitized Input):
1. Regarding {{CASE_DOCKET_NO_0001}}, claimant {{PERSON_NAME_0001}} corroborated the clinical discrepancy referenced under {{MEDICAL_RECORD_NO_0001}}.
2. Key witness {{PERSON_NAME_0002}} can be scheduled for deposition via {{EMAIL_ADDRESS_0001}} or {{PHONE_NUMBER_0001}}.
3. Escrow settlement disbursement of {{MONETARY_SETTLEMENT_0001}} (Account {{BANK_ACCOUNT_0001}} / IBAN {{IBAN_0001}}) remains pending final protective order review under FRCP 5.2.`,
  finance: `Payment Incident Remediation Plan (LLM-Generated on Sanitized Input):
1. Chargeback escalation for customer {{PERSON_NAME_0001}} ({{EMAIL_ADDRESS_0001}}) involving masked card {{PAYMENT_CARD_0001}} and payout rail {{IBAN_0001}} (SWIFT {{SWIFT_BIC_0001}}).
2. Immediately rotate exposed credentials: AWS {{AWS_ACCESS_KEY_0001}}, API token {{API_SECRET_TOKEN_0001}}, and database connection {{DATABASE_URI_0001}}.
3. Compliance verification: sensitive authentication data [PURGED_CARD_CVV_PCI_3.3.1] and [PURGED_CARD_PIN_PCI_3.3.1] were permanently stripped prior to AI triage per PCI DSS v4.0 §3.3.1.`,
};

export class FirewallStore {
  constructor() {
    this.version = 0;
    this.masterKeyHex = generateMasterKeyHex();
    this.activeProfile = 'strict';
    this.activeMode = 'TOK';
    this.activeDemoId = 'hipaa';
    this.rawInput = DEMO_SAMPLES.hipaa.text;
    this.lastRedaction = null;
    this.vaultEnvelope = null;
    this.aiDraftInput = '';
    this.lastRehydration = null;
    this.auditLedger = [];
    this.tamperSimulated = false;
    this.seq = 0;
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) {
      fn(this);
    }
  }

  bumpVersion() {
    this.version += 1;
    return this.version;
  }

  async appendAudit(action, details) {
    this.seq += 1;
    const prevHash = this.auditLedger.length
      ? this.auditLedger[this.auditLedger.length - 1].hash
      : 'GENESIS';
    const entry = {
      id: `QJA-${String(this.seq).padStart(4, '0')}`,
      timestamp: new Date().toISOString(),
      action,
      profile: details.profile || this.activeProfile,
      resourceId: details.resourceId || `doc-${this.seq}`,
      summary: details.summary || '',
      fingerprint: details.fingerprint || '',
      findingsCount: Number(details.findingsCount || 0),
      purgedCount: Number(details.purgedCount || 0),
      prevHash,
    };
    entry.hash = await computeAuditHash(prevHash, entry);
    this.auditLedger.push(entry);
    this.tamperSimulated = false;
    return entry;
  }

  getComplianceCatalog() {
    return {
      ok: true,
      brand: SITE_FACTS.brand,
      siteUrl: SITE_FACTS.siteUrl,
      networkUrl: SITE_FACTS.networkUrl,
      profiles: Object.values(COMPLIANCE_PROFILES).map((p) => ({
        id: p.id,
        label: p.label,
        shortLabel: p.shortLabel,
        regulation: p.regulation,
        description: p.description,
        categories: p.categories,
      })),
      outputModes: Object.values(OUTPUT_MODES),
      checksumValidators: CHECKSUM_VALIDATORS,
      demoCases: Object.values(DEMO_SAMPLES).map((d) => ({
        id: d.id,
        title: d.title,
        profile: d.profile,
      })),
    };
  }

  setProfile(profileId) {
    if (!Object.prototype.hasOwnProperty.call(COMPLIANCE_PROFILES, profileId)) {
      return {
        ok: false,
        reason: `Unknown compliance profile "${profileId}". Valid profiles: ${Object.keys(COMPLIANCE_PROFILES).join(', ')}.`,
        field: 'profile',
      };
    }
    this.activeProfile = profileId;
    this.bumpVersion();
    this.emit();
    return { ok: true, profile: profileId, profileLabel: COMPLIANCE_PROFILES[profileId].label, version: this.version };
  }

  setOutputMode(modeId) {
    if (!Object.prototype.hasOwnProperty.call(OUTPUT_MODES, modeId)) {
      return {
        ok: false,
        reason: `Unknown output mode "${modeId}". Valid modes: TOK, PART, IRR.`,
        field: 'mode',
      };
    }
    this.activeMode = modeId;
    this.bumpVersion();
    this.emit();
    return { ok: true, mode: modeId, modeLabel: OUTPUT_MODES[modeId].label, version: this.version };
  }

  setRawInput(text) {
    this.rawInput = String(text || '');
    this.activeDemoId = 'custom';
    this.bumpVersion();
    this.emit();
  }

  loadDemoCase(caseId) {
    if (!Object.prototype.hasOwnProperty.call(DEMO_SAMPLES, caseId)) {
      return {
        ok: false,
        reason: `Unknown demo case "${caseId}". Valid demo cases: hipaa, legal, finance.`,
        field: 'caseId',
      };
    }
    const sample = DEMO_SAMPLES[caseId];
    this.activeDemoId = caseId;
    this.activeProfile = sample.profile;
    this.rawInput = sample.text;
    this.aiDraftInput = SAMPLE_AI_DRAFTS[caseId] || '';
    this.lastRehydration = null;
    this.bumpVersion();
    this.emit();
    return {
      ok: true,
      caseId,
      title: sample.title,
      profile: sample.profile,
      charCount: sample.text.length,
      note: 'Synthetic regulated case loaded locally in browser memory. Raw PII is NOT returned to the model; call website_redact_document to produce a safe redacted copy.',
      version: this.version,
    };
  }

  /**
   * Redacts either the current browser input buffer (preferred, zero-egress) or an explicit
   * user-supplied text string, seals reversible tokens into Web Crypto AES-256-GCM, and logs
   * a SHA-256 hash-chained audit block.
   */
  async redactCurrentDocument(options = {}) {
    const profileId = options.profile || this.activeProfile;
    const modeId = options.mode || this.activeMode;

    if (!Object.prototype.hasOwnProperty.call(COMPLIANCE_PROFILES, profileId)) {
      return {
        ok: false,
        reason: `Unknown compliance profile "${profileId}". Valid profiles: ${Object.keys(COMPLIANCE_PROFILES).join(', ')}.`,
        field: 'profile',
      };
    }
    if (!Object.prototype.hasOwnProperty.call(OUTPUT_MODES, modeId)) {
      return {
        ok: false,
        reason: `Unknown output mode "${modeId}". Valid modes: TOK, PART, IRR.`,
        field: 'mode',
      };
    }

    const sourceText = typeof options.text === 'string' && options.text.trim().length > 0
      ? options.text
      : this.rawInput;

    if (!sourceText || !sourceText.trim()) {
      return {
        ok: false,
        reason: 'No document text is loaded in the workbench. Load a demo case or paste text first.',
        field: 'text',
      };
    }

    if (typeof options.text === 'string' && options.text.trim().length > 0) {
      this.rawInput = options.text;
    }
    this.activeProfile = profileId;
    this.activeMode = modeId;

    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const result = redactText(sourceText, { profile: profileId, mode: modeId });
    const elapsedMs = Number((((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)).toFixed(2));
    const resourceId = `browser-doc-${this.version + 1}`;

    let envelope = null;
    if (result.vaultedTokenCount > 0 && modeId === 'TOK') {
      envelope = await encryptVaultMapping(result.vaultMapping, this.masterKeyHex, resourceId);
    } else {
      const digest = (await sha256Hex(result.redactedText)).slice(0, 16);
      envelope = {
        version: 'QJV-OAW-1',
        algorithm: 'AES-256-GCM',
        kdf: 'HKDF-SHA256',
        resourceId,
        saltHex: '',
        ivHex: '',
        ciphertextB64: '',
        fingerprint: digest,
        tokenCount: 0,
        tokenKeys: [],
        createdAt: new Date().toISOString(),
      };
    }

    // Never keep plaintext vaultMapping on the store object!
    this.vaultEnvelope = envelope;
    this.lastRedaction = {
      resourceId,
      profile: result.profile,
      profileLabel: getProfile(result.profile).label,
      mode: result.mode,
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      totalFindings: result.totalFindings,
      appliedCount: result.appliedCount,
      vaultedTokenCount: result.vaultedTokenCount,
      purgedCount: result.purgedCount,
      redactedText: result.redactedText,
      byCategory: result.byCategory,
      byType: result.byType,
      regulations: result.regulations,
      findings: result.findings,
      elapsedMs,
      fingerprint: envelope.fingerprint,
    };
    this.lastRehydration = null;

    const auditEntry = await this.appendAudit('REDACT_AND_SEAL_VAULT', {
      profile: result.profile,
      resourceId,
      summary: `Redacted ${result.appliedCount} entities (${result.vaultedTokenCount} vaulted in AES-256-GCM, ${result.purgedCount} purged per PCI 3.3.1 / IRR) in ${elapsedMs}ms.`,
      fingerprint: envelope.fingerprint,
      findingsCount: result.appliedCount,
      purgedCount: result.purgedCount,
    });

    this.bumpVersion();
    this.emit();

    return {
      ok: true,
      version: this.version,
      resourceId,
      profile: result.profile,
      profileLabel: this.lastRedaction.profileLabel,
      mode: result.mode,
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      totalFindings: result.totalFindings,
      vaultedTokenCount: result.vaultedTokenCount,
      purgedCount: result.purgedCount,
      elapsedMs,
      byCategory: result.byCategory,
      byType: result.byType,
      regulations: result.regulations,
      redactedText: result.redactedText,
      findings: result.findings,
      auditBlockId: auditEntry.id,
      auditHashPrefix: auditEntry.hash.slice(0, 16),
      sly_data: {
        vault_fingerprint: envelope.fingerprint,
        latest_audit_id: auditEntry.id,
        vaulted_tokens: result.vaultedTokenCount,
      },
    };
  }

  /**
   * Read-only pre-check for irreversible local re-hydration (called by both confirmation dialog and execution).
   */
  checkRehydration(args = {}) {
    if (!this.vaultEnvelope || !this.vaultEnvelope.ciphertextB64 || this.vaultEnvelope.tokenCount === 0) {
      return {
        ok: false,
        reason: 'No encrypted reversible AES-256-GCM vault is active. Run Redact in Reversible Token (TOK) mode first.',
      };
    }
    if (typeof args.expectedVersion === 'number' && args.expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `Workbench state changed (expected version ${args.expectedVersion}, current ${this.version}). Read the latest firewall state first.`,
      };
    }
    const draft = String(args.aiResponseText || this.aiDraftInput || '').trim();
    if (!draft) {
      return {
        ok: false,
        reason: 'Provide an AI response containing {{ENTITY_0001}} placeholders to re-hydrate locally.',
      };
    }
    const tokens = [...new Set(draft.match(/\{\{[A-Z0-9_]+_\d{4}\}\}/g) || [])];
    if (tokens.length === 0) {
      return {
        ok: false,
        reason: 'The provided draft contains zero {{TOKEN}} placeholders to restore.',
      };
    }
    const matched = tokens.filter((t) => this.vaultEnvelope.tokenKeys.includes(t));
    if (matched.length === 0) {
      return {
        ok: false,
        reason: `None of the placeholders (${tokens.join(', ')}) exist in the active vault (${this.vaultEnvelope.fingerprint}).`,
      };
    }
    return {
      ok: true,
      draft,
      matchedTokens: matched,
      missingTokens: tokens.filter((t) => !this.vaultEnvelope.tokenKeys.includes(t)),
      vaultFingerprint: this.vaultEnvelope.fingerprint,
      resourceId: this.vaultEnvelope.resourceId,
      algorithm: `${this.vaultEnvelope.algorithm} / ${this.vaultEnvelope.kdf}`,
    };
  }

  /**
   * Decrypts the browser-local AES-256-GCM vault and renders re-hydrated text locally in the page.
   * CRITICAL PRIVACY GUARANTEE: The returned tool receipt NEVER contains the restored plaintext,
   * so restored PII/PHI is displayed ONLY to the human visitor in the browser DOM and never sent to the LLM!
   */
  async rehydrateLocally(args = {}) {
    const check = this.checkRehydration(args);
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }
    const mapping = await decryptVaultMapping(
      this.vaultEnvelope,
      this.masterKeyHex,
      this.vaultEnvelope.resourceId,
    );
    const restored = restoreTextFromMapping(check.draft, mapping);
    this.aiDraftInput = check.draft;
    this.lastRehydration = {
      restoredText: restored.restoredText,
      restoredCount: restored.restoredCount,
      restoredTokens: restored.restoredTokens,
      missingTokens: restored.missingTokens,
      vaultFingerprint: this.vaultEnvelope.fingerprint,
      rehydratedAt: new Date().toISOString(),
    };

    const auditEntry = await this.appendAudit('LOCAL_REHYDRATE_CONFIRMED', {
      profile: this.activeProfile,
      resourceId: this.vaultEnvelope.resourceId,
      summary: `Human-confirmed AES-256-GCM local re-hydration of ${restored.restoredCount} tokens in browser panel (0 plaintext bytes returned to LLM).`,
      fingerprint: this.vaultEnvelope.fingerprint,
      findingsCount: restored.restoredCount,
      purgedCount: 0,
    });

    this.bumpVersion();
    this.emit();

    return {
      ok: true,
      version: this.version,
      restoredCount: restored.restoredCount,
      restoredTokens: restored.restoredTokens,
      missingTokens: restored.missingTokens,
      vaultFingerprint: this.vaultEnvelope.fingerprint,
      auditBlockId: auditEntry.id,
      privacyGuarantee: 'Restored plaintext is visible exclusively in the local browser Re-Hydration Panel and was withheld from the model response.',
      sly_data: {
        vault_fingerprint: this.vaultEnvelope.fingerprint,
        latest_audit_id: auditEntry.id,
      },
    };
  }

  /**
   * Read-only pre-check for irreversible session vault cryptographic shredding.
   */
  checkPurgeVault(args = {}) {
    if (typeof args.expectedVersion === 'number' && args.expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `Workbench state changed (expected version ${args.expectedVersion}, current ${this.version}). Read the latest firewall state first.`,
      };
    }
    const tokenCount = this.vaultEnvelope ? this.vaultEnvelope.tokenCount : 0;
    const fingerprint = this.vaultEnvelope ? this.vaultEnvelope.fingerprint : 'none';
    return {
      ok: true,
      tokenCount,
      fingerprint,
      hasLocalRehydration: Boolean(this.lastRehydration),
    };
  }

  /**
   * Cryptographically shreds the browser session AES-256-GCM master key, vault ciphertext,
   * and any locally re-hydrated output. Irreversible!
   */
  async purgeSessionVault(args = {}) {
    const check = this.checkPurgeVault(args);
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }
    const prevFingerprint = check.fingerprint;
    const prevTokens = check.tokenCount;

    this.masterKeyHex = generateMasterKeyHex();
    this.vaultEnvelope = null;
    this.lastRehydration = null;
    this.aiDraftInput = '';

    const auditEntry = await this.appendAudit('CRYPTOGRAPHIC_VAULT_SHRED', {
      profile: this.activeProfile,
      resourceId: 'session-vault',
      summary: `Irreversibly shredded AES-256-GCM session key and ${prevTokens} vaulted tokens (rotated fresh ephemeral master key).`,
      fingerprint: prevFingerprint,
      findingsCount: 0,
      purgedCount: prevTokens,
    });

    this.bumpVersion();
    this.emit();

    return {
      ok: true,
      version: this.version,
      shreddedTokens: prevTokens,
      previousFingerprint: prevFingerprint,
      auditBlockId: auditEntry.id,
      note: 'Session master key rotated and encrypted vault destroyed. Previous {{TOKENS}} can no longer be restored.',
    };
  }

  async inspectAuditChain() {
    const verification = await verifyAuditChain(this.auditLedger);
    return {
      ok: true,
      version: this.version,
      chainValid: verification.valid,
      checkedCount: verification.checkedCount,
      brokenIndex: verification.brokenIndex,
      reason: verification.reason || null,
      headHash: verification.headHash,
      tamperSimulated: this.tamperSimulated,
      entries: this.auditLedger.map((e) => ({
        id: e.id,
        timestamp: e.timestamp,
        action: e.action,
        profile: e.profile,
        resourceId: e.resourceId,
        summary: e.summary,
        findingsCount: e.findingsCount,
        purgedCount: e.purgedCount,
        fingerprint: e.fingerprint,
        prevHash: e.prevHash.slice(0, 12),
        hash: e.hash.slice(0, 16),
      })),
    };
  }

  simulateOneByteTamper() {
    if (!this.auditLedger.length) {
      return { ok: false, reason: 'Run at least one redaction first to generate an audit block.' };
    }
    const target = this.auditLedger[this.auditLedger.length - 1];
    target.summary = `${target.summary} [TAMPERED]`;
    this.tamperSimulated = true;
    this.bumpVersion();
    this.emit();
    return { ok: true, tamperedBlockId: target.id };
  }

  exportReceiptJson() {
    return {
      schema: 'qingjiao-oaw-compliance-receipt/v1',
      site: SITE_FACTS.siteUrl,
      network: SITE_FACTS.networkUrl,
      exportedAt: new Date().toISOString(),
      activeProfile: this.activeProfile,
      vaultMetadata: this.vaultEnvelope
        ? {
            version: this.vaultEnvelope.version,
            algorithm: this.vaultEnvelope.algorithm,
            kdf: this.vaultEnvelope.kdf,
            fingerprint: this.vaultEnvelope.fingerprint,
            tokenCount: this.vaultEnvelope.tokenCount,
          }
        : null,
      auditLedger: this.auditLedger,
    };
  }

  /**
   * Safe read snapshot exposed to website_get_firewall_state.
   * NEVER includes `rawInput`, `masterKeyHex`, or `lastRehydration.restoredText`!
   */
  async getSafeState() {
    const audit = await this.inspectAuditChain();
    return {
      version: this.version,
      site: SITE_FACTS,
      activeProfile: this.activeProfile,
      activeProfileDetails: getProfile(this.activeProfile),
      activeMode: this.activeMode,
      activeDemoId: this.activeDemoId,
      rawInputCharCount: this.rawInput.length,
      availableProfiles: Object.values(COMPLIANCE_PROFILES).map((p) => ({
        id: p.id,
        label: p.label,
        regulation: p.regulation,
      })),
      availableDemoCases: Object.values(DEMO_SAMPLES).map((d) => ({
        id: d.id,
        title: d.title,
        profile: d.profile,
      })),
      checksumValidatorCount: CHECKSUM_VALIDATORS.length,
      lastRedaction: this.lastRedaction,
      vaultStatus: this.vaultEnvelope
        ? {
            active: Boolean(this.vaultEnvelope.ciphertextB64),
            algorithm: this.vaultEnvelope.algorithm,
            kdf: this.vaultEnvelope.kdf,
            fingerprint: this.vaultEnvelope.fingerprint,
            tokenCount: this.vaultEnvelope.tokenCount,
            tokenKeys: this.vaultEnvelope.tokenKeys,
          }
        : { active: false, tokenCount: 0, tokenKeys: [] },
      hasRehydratedLocalView: Boolean(this.lastRehydration),
      auditSummary: {
        chainValid: audit.chainValid,
        blockCount: audit.checkedCount,
        headHash: audit.headHash.slice(0, 16),
      },
    };
  }
}
