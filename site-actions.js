/**
 * Registers QingJiao Privacy Firewall's page-local operations with the Open Agentic Web runtime.
 * `agent-manifest.json` loads this module through `actions.module`.
 * Every action delegates directly to `App.page`, sharing the exact state and rules as page buttons.
 */

import { App } from './script.js';

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getFirewallStateAction());
    actions.register(SiteActions.loadDemoCaseAction());
    actions.register(SiteActions.redactDocumentAction());
    actions.register(SiteActions.sanitizePayloadAction());
    actions.register(SiteActions.inspectAuditChainAction());
    actions.register(SiteActions.verifyAuditReceiptAction());
    actions.register(SiteActions.rehydrateResponseAction());
    actions.register(SiteActions.purgeSessionVaultAction());
  }

  static getFirewallStateAction() {
    return {
      name: 'get_firewall_state',
      description: 'Read compliance profiles (strict, hipaa, legal, finance, devsecops), output modes, 12 checksum validators, active workbench version, sanitized last redaction, encrypted vault metadata (never raw PII), audit summary, and partner links. Call before answering about capabilities or workbench state.',
      effect: 'read',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static loadDemoCaseAction() {
    return {
      name: 'load_demo_case',
      description: 'Load one of the 3 synthetic regulated demo cases (hipaa, legal, finance) into local browser memory without returning raw PII to the model. Follow with website_redact_document to produce a safe sanitized copy.',
      effect: 'write',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['caseId'],
        properties: {
          caseId: {
            type: 'string',
            enum: App.page.demoCaseIds(),
            description: 'Synthetic case identifier: hipaa, legal, or finance.',
          },
        },
      },
      execute: (args) => App.page.loadDemoCase(args.caseId),
    };
  }

  static redactDocumentAction() {
    return {
      name: 'redact_document',
      description: 'Run the local Zero-Egress privacy engine on the document currently loaded in the browser workbench (or optional text), seal reversible tokens in the Web Crypto AES-256-GCM vault, purge CVV/PIN per PCI DSS 3.3.1, append a SHA-256 audit block, and return ONLY sanitized text, risk score, and masked findings.',
      effect: 'write',
      slyData: {
        writes: ['vault_fingerprint', 'latest_audit_id', 'vaulted_tokens'],
      },
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          profile: {
            type: 'string',
            enum: App.page.profileIds(),
            description: 'Compliance profile: strict, hipaa, legal, finance, or devsecops.',
          },
          mode: {
            type: 'string',
            enum: App.page.modeIds(),
            description: 'Output mode: TOK (reversible placeholders), PART (last-4 partial mask), or IRR (irreversible purge).',
          },
          text: {
            type: 'string',
            maxLength: 12000,
            description: 'Optional text to load and redact locally. Omit to redact the text already loaded in the browser workbench.',
          },
        },
      },
      execute: (args) => App.page.redactDocument(args),
    };
  }

  static sanitizePayloadAction() {
    return {
      name: 'sanitize_payload',
      description: 'Stateless read-only pre-LLM redaction check on a supplied snippet without changing the workbench or vault. Returns sanitized text, PCI 3.3.1 purge counts, risk score, and SHA-256 digest.',
      effect: 'read',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: {
          text: {
            type: 'string',
            minLength: 1,
            maxLength: 12000,
            description: 'Text snippet to scan and sanitize statelessly.',
          },
          profile: {
            type: 'string',
            enum: App.page.profileIds(),
            description: 'Compliance profile (default: strict).',
          },
          mode: {
            type: 'string',
            enum: App.page.modeIds(),
            description: 'Output mode: TOK, PART, or IRR (default: TOK).',
          },
        },
      },
      execute: (args) => App.page.sanitizePayloadStateless(args),
    };
  }

  static inspectAuditChainAction() {
    return {
      name: 'inspect_audit_chain',
      description: 'Read and cryptographically verify every SHA-256 hash-chained compliance block recorded in this browser tab, detecting any 1-byte tampering.',
      effect: 'read',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.inspectAuditChain(),
    };
  }

  static verifyAuditReceiptAction() {
    return {
      name: 'verify_audit_receipt',
      description: 'Verify the SHA-256 cryptographic hash chain of an exported QingJiao compliance audit ledger array.',
      effect: 'read',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['entries'],
        properties: {
          entries: {
            type: 'array',
            maxItems: 200,
            description: 'Array of audit ledger blocks exported from QingJiao Privacy Firewall.',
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
      execute: (args) => App.page.verifyAuditReceipt(args),
    };
  }

  static rehydrateResponseAction() {
    return {
      name: 'rehydrate_response',
      description: 'Decrypt the local AES-256-GCM vault to restore {{TOKEN}} placeholders in an AI draft inside the local browser panel ONLY (restored plaintext is never returned to the model). First call website_get_firewall_state in the same turn to obtain expectedVersion. The browser asks the visitor to confirm.',
      effect: 'irreversible',
      slyData: {
        reads: ['vault_fingerprint'],
        writes: ['vault_fingerprint', 'latest_audit_id'],
      },
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['aiResponseText', 'expectedVersion'],
        properties: {
          aiResponseText: {
            type: 'string',
            minLength: 1,
            maxLength: 12000,
            description: 'AI-generated text containing {{ENTITY_0001}} placeholders from the active vault.',
          },
          expectedVersion: {
            type: 'integer',
            minimum: 0,
            description: 'Latest workbench version from website_get_firewall_state or website_redact_document in this turn.',
          },
        },
      },
      execute: (args) => App.page.rehydrateResponse(args),
    };
  }

  static purgeSessionVaultAction() {
    return {
      name: 'purge_session_vault',
      description: 'Cryptographically shred the ephemeral browser AES-256-GCM master key and vault ciphertext so prior {{TOKENS}} can never be restored. First call website_get_firewall_state in the same turn for expectedVersion. The browser asks the visitor to confirm.',
      effect: 'irreversible',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['expectedVersion'],
        properties: {
          expectedVersion: {
            type: 'integer',
            minimum: 0,
            description: 'Latest workbench version from website_get_firewall_state in this turn.',
          },
        },
      },
      execute: (args) => App.page.purgeSessionVault(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
