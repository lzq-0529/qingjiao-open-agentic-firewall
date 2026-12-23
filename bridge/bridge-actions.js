/**
 * Shared read-only Open Agentic Web actions exposed to ANY peer website via `./bridge/action-bridge.html`.
 * Runs inside a hidden frame on this site's origin with ZERO DOM dependency and ZERO server egress.
 *
 * Shared public capabilities (`callerOrigins: ["*"]`):
 * 1. `get_firewall_state` — Public compliance profiles, 12 checksum validators, and site facts.
 * 2. `sanitize_payload` — Stateless Zero-Egress PII/PHI/PCI redaction + PCI 3.3.1 CVV/PIN hard purge.
 * 3. `verify_audit_receipt` — Verifies any QingJiao SHA-256 hash-chained compliance audit ledger.
 */

import { COMPLIANCE_PROFILES, OUTPUT_MODES } from '../engine/profiles.js';
import { redactText } from '../engine/detector.js';
import { sha256Hex, verifyAuditChain } from '../engine/browserVault.js';
import { CHECKSUM_VALIDATORS, SITE_FACTS } from '../engine/firewallStore.js';

class BridgeActions {
  static EVERY_SITE = ['*'];

  static registerActions(actions) {
    actions.register(BridgeActions.getFirewallStateAction());
    actions.register(BridgeActions.sanitizePayloadAction());
    actions.register(BridgeActions.verifyAuditReceiptAction());
  }

  static getFirewallStateAction() {
    return {
      name: 'get_firewall_state',
      description: 'Read QingJiao Privacy Firewall public compliance profiles (strict, hipaa, legal, finance, devsecops), 12 mathematical checksum validators, output modes, and site/partner links. Read-only and stateless.',
      effect: 'read',
      availability: 'bridge',
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.getFirewallState,
    };
  }

  static getFirewallState() {
    return {
      ok: true,
      bridgeMode: true,
      site: SITE_FACTS,
      availableProfiles: Object.values(COMPLIANCE_PROFILES).map((p) => ({
        id: p.id,
        label: p.label,
        regulation: p.regulation,
        description: p.description,
      })),
      outputModes: Object.values(OUTPUT_MODES),
      checksumValidatorCount: CHECKSUM_VALIDATORS.length,
      checksumValidators: CHECKSUM_VALIDATORS,
      note: 'Running via cross-origin Action Bridge. For AES-256-GCM session vault re-hydration, open https://agentic.qingjiaolab.com/ directly.',
    };
  }

  static sanitizePayloadAction() {
    return {
      name: 'sanitize_payload',
      description: 'Stateless Zero-Egress compliance redaction for peer agentic websites: detects PII/PHI/PCI/secrets with 12 checksums, irreversibly purges CVV/PIN per PCI DSS 3.3.1, and returns sanitized text, risk score, masked findings, and SHA-256 digest.',
      effect: 'read',
      availability: 'bridge',
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: {
          text: {
            type: 'string',
            minLength: 1,
            maxLength: 12000,
            description: 'Text payload to scan and sanitize before sending to an LLM.',
          },
          profile: {
            type: 'string',
            enum: Object.keys(COMPLIANCE_PROFILES),
            description: 'Compliance profile: strict, hipaa, legal, finance, or devsecops.',
          },
          mode: {
            type: 'string',
            enum: Object.keys(OUTPUT_MODES),
            description: 'Output mode: TOK, PART, or IRR (default: TOK).',
          },
        },
      },
      execute: BridgeActions.sanitizePayload,
    };
  }

  static async sanitizePayload(args) {
    const text = String(args?.text || '');
    const profile = args?.profile || 'strict';
    const mode = args?.mode || 'TOK';
    if (!text.trim()) {
      return { ok: false, reason: 'Provide non-empty text to sanitize.', field: 'text' };
    }
    if (!Object.prototype.hasOwnProperty.call(COMPLIANCE_PROFILES, profile)) {
      return { ok: false, reason: `Unknown profile "${profile}".`, field: 'profile' };
    }
    if (!Object.prototype.hasOwnProperty.call(OUTPUT_MODES, mode)) {
      return { ok: false, reason: `Unknown mode "${mode}".`, field: 'mode' };
    }
    const result = redactText(text, { profile, mode });
    const digest = (await sha256Hex(result.redactedText)).slice(0, 16);
    return {
      ok: true,
      bridgeMode: true,
      profile: result.profile,
      mode: result.mode,
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      totalFindings: result.totalFindings,
      vaultedTokenCount: result.vaultedTokenCount,
      purgedCount: result.purgedCount,
      byCategory: result.byCategory,
      regulations: result.regulations,
      redactedText: result.redactedText,
      findings: result.findings,
      sha256Prefix: digest,
    };
  }

  static verifyAuditReceiptAction() {
    return {
      name: 'verify_audit_receipt',
      description: 'Cryptographically verify a QingJiao SHA-256 hash-chained compliance audit ledger array (detects 1-byte tampering).',
      effect: 'read',
      availability: 'bridge',
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['entries'],
        properties: {
          entries: {
            type: 'array',
            maxItems: 200,
            description: 'Array of QingJiao audit ledger blocks.',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'timestamp', 'action', 'prevHash', 'hash'],
              properties: {
                id: { type: 'string', maxLength: 40 },
                timestamp: { type: 'string', maxLength: 40 },
                action: { type: 'string', maxLength: 60 },
                profile: { type: 'string', maxLength: 40 },
                resourceId: { type: 'string', maxLength: 80 },
                summary: { type: 'string', maxLength: 400 },
                fingerprint: { type: 'string', maxLength: 64 },
                findingsCount: { type: 'integer', minimum: 0 },
                purgedCount: { type: 'integer', minimum: 0 },
                prevHash: { type: 'string', maxLength: 64 },
                hash: { type: 'string', maxLength: 64 },
              },
            },
          },
        },
      },
      execute: async (args) => {
        const verification = await verifyAuditChain(Array.isArray(args?.entries) ? args.entries : []);
        return {
          ok: true,
          bridgeMode: true,
          chainValid: verification.valid,
          checkedCount: verification.checkedCount,
          brokenIndex: verification.brokenIndex,
          reason: verification.reason || null,
          headHash: verification.headHash,
        };
      },
    };
  }
}

export const registerActions = BridgeActions.registerActions;
