/**
 * QingJiao Privacy Firewall page module.
 * Exports `App` (`App.page`) so both visible page controls and Open Agentic Web
 * `site-actions.js` call the exact same zero-egress business logic and share one state.
 */

import { COMPLIANCE_PROFILES, DEMO_SAMPLES, OUTPUT_MODES } from './engine/profiles.js';
import { redactText } from './engine/detector.js';
import { sha256Hex, verifyAuditChain } from './engine/browserVault.js';
import { FirewallStore, SAMPLE_AI_DRAFTS } from './engine/firewallStore.js';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderHighlightedNodes(container, text) {
  if (!container || typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return;
  }
  const str = String(text || '');
  const parts = str.split(/(\{\{[A-Z0-9_]+_\d{4}\}\}|\[(?:PURGED|REDACTED)_[A-Z0-9_.]+\])/g);
  const nodes = [];
  for (const part of parts) {
    if (!part) continue;
    if (/^\{\{[A-Z0-9_]+_\d{4}\}\}$/.test(part)) {
      const span = document.createElement('span');
      span.className = 'tok-chip';
      span.textContent = part;
      nodes.push(span);
    } else if (/^\[(?:PURGED|REDACTED)_[A-Z0-9_.]+\]$/.test(part)) {
      const span = document.createElement('span');
      span.className = 'purge-chip';
      span.textContent = part;
      nodes.push(span);
    } else if (typeof document.createTextNode === 'function') {
      nodes.push(document.createTextNode(part));
    } else {
      const span = document.createElement('span');
      span.textContent = part;
      nodes.push(span);
    }
  }
  if (typeof container.replaceChildren === 'function') {
    container.replaceChildren(...nodes);
  } else {
    container.textContent = str;
  }
}

class FirewallPage {
  constructor() {
    this.store = new FirewallStore();
    if (typeof window !== 'undefined') {
      this.store.subscribe(() => {
        this.render();
      });
      this.bindDom();
      this.render();
      void this.redactDocument({ profile: 'hipaa', mode: 'TOK' });
    }
  }

  profileIds() {
    return Object.keys(COMPLIANCE_PROFILES);
  }

  modeIds() {
    return Object.keys(OUTPUT_MODES);
  }

  demoCaseIds() {
    return Object.keys(DEMO_SAMPLES);
  }

  async getState() {
    return this.store.getSafeState();
  }

  loadDemoCase(caseId) {
    const res = this.store.loadDemoCase(caseId);
    if (res.ok) {
      this.setStatus(`Loaded synthetic case: ${res.title} (${res.charCount} chars in local RAM). Click Redact to sanitize.`);
    }
    return res;
  }

  async redactDocument(args = {}) {
    const res = await this.store.redactCurrentDocument(args);
    if (res.ok) {
      this.setStatus(
        `Zero-Egress scan complete in ${res.elapsedMs}ms: ${res.totalFindings} entities detected, ${res.vaultedTokenCount} vaulted in AES-256-GCM, ${res.purgedCount} irreversibly purged (PCI 3.3.1 / IRR).`,
      );
    } else {
      this.setStatus(res.reason, true);
    }
    return res;
  }

  /**
   * Stateless read-only redaction helper (also shared across origins via bridge-actions.js).
   */
  async sanitizePayloadStateless(args = {}) {
    const text = String(args.text || '');
    const profile = args.profile || 'strict';
    const mode = args.mode || 'TOK';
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
      stateless: true,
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

  async inspectAuditChain() {
    const audit = await this.store.inspectAuditChain();
    this.renderChainStatus(audit);
    return audit;
  }

  async verifyAuditReceipt(args = {}) {
    const entries = Array.isArray(args.entries) ? args.entries : [];
    const result = await verifyAuditChain(entries);
    return {
      ok: true,
      chainValid: result.valid,
      checkedCount: result.checkedCount,
      brokenIndex: result.brokenIndex,
      reason: result.reason || null,
      headHash: result.headHash,
    };
  }

  checkRehydration(args = {}) {
    return this.store.checkRehydration(args);
  }

  async rehydrateResponse(args = {}) {
    const res = await this.store.rehydrateLocally(args);
    if (res.ok) {
      this.setStatus(
        `Locally re-hydrated ${res.restoredCount} tokens using Web Crypto AES-256-GCM (vault ${res.vaultFingerprint}). Restored plaintext stays in this browser panel only.`,
      );
    } else {
      this.setStatus(res.reason, true);
    }
    return res;
  }

  checkPurgeVault(args = {}) {
    return this.store.checkPurgeVault(args);
  }

  async purgeSessionVault(args = {}) {
    const res = await this.store.purgeSessionVault(args);
    if (res.ok) {
      this.setStatus(
        `Session vault shredded (${res.shreddedTokens} tokens destroyed). Fresh ephemeral AES-256-GCM master key generated.`,
      );
    } else {
      this.setStatus(res.reason, true);
    }
    return res;
  }

  setStatus(message, isWarn = false) {
    if (typeof window === 'undefined') return;
    const el = document.querySelector('#workbench-status');
    if (!el) return;
    el.textContent = message;
    if (el.classList && typeof el.classList.toggle === 'function') {
      el.classList.toggle('status-warn', Boolean(isWarn));
    }
  }

  bindDom() {
    if (typeof document === 'undefined') return;

    for (const caseId of ['hipaa', 'legal', 'finance']) {
      const btn = document.querySelector(`#demo-${caseId}`);
      if (btn && typeof btn.addEventListener === 'function') {
        btn.addEventListener('click', () => {
          this.loadDemoCase(caseId);
        });
      }
    }

    const profileSel = document.querySelector('#profile-select');
    if (profileSel && typeof profileSel.addEventListener === 'function') {
      profileSel.addEventListener('change', () => {
        this.store.setProfile(profileSel.value);
      });
    }

    const modeSel = document.querySelector('#mode-select');
    if (modeSel && typeof modeSel.addEventListener === 'function') {
      modeSel.addEventListener('change', () => {
        this.store.setOutputMode(modeSel.value);
      });
    }

    const rawInput = document.querySelector('#raw-input');
    if (rawInput && typeof rawInput.addEventListener === 'function') {
      rawInput.addEventListener('input', () => {
        this.store.setRawInput(rawInput.value);
      });
    }

    const redactBtn = document.querySelector('#btn-redact');
    if (redactBtn && typeof redactBtn.addEventListener === 'function') {
      redactBtn.addEventListener('click', () => {
        void this.redactDocument({
          profile: this.store.activeProfile,
          mode: this.store.activeMode,
        });
      });
    }

    const copyBtn = document.querySelector('#btn-copy-sanitized');
    if (copyBtn && typeof copyBtn.addEventListener === 'function') {
      copyBtn.addEventListener('click', async () => {
        if (!this.store.lastRedaction) return;
        try {
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            await navigator.clipboard.writeText(this.store.lastRedaction.redactedText);
            this.setStatus('Sanitized LLM-safe text copied to clipboard.');
          }
        } catch {
          this.setStatus('Clipboard write blocked by browser; select text manually.');
        }
      });
    }

    const loadDraftBtn = document.querySelector('#btn-load-ai-draft');
    if (loadDraftBtn && typeof loadDraftBtn.addEventListener === 'function') {
      loadDraftBtn.addEventListener('click', () => {
        const key = DEMO_SAMPLES[this.store.activeDemoId] ? this.store.activeDemoId : 'hipaa';
        this.store.aiDraftInput = SAMPLE_AI_DRAFTS[key];
        const box = document.querySelector('#ai-draft-input');
        if (box) box.value = this.store.aiDraftInput;
        this.setStatus(`Loaded simulated LLM triage draft containing {{TOKENS}} for "${key}".`);
      });
    }

    const aiDraftBox = document.querySelector('#ai-draft-input');
    if (aiDraftBox && typeof aiDraftBox.addEventListener === 'function') {
      aiDraftBox.addEventListener('input', () => {
        this.store.aiDraftInput = aiDraftBox.value;
      });
    }

    const rehydrateBtn = document.querySelector('#btn-rehydrate');
    if (rehydrateBtn && typeof rehydrateBtn.addEventListener === 'function') {
      rehydrateBtn.addEventListener('click', () => {
        const box = document.querySelector('#ai-draft-input');
        const draft = box ? box.value : this.store.aiDraftInput;
        void this.rehydrateResponse({
          aiResponseText: draft,
          expectedVersion: this.store.version,
        });
      });
    }

    const purgeBtn = document.querySelector('#btn-purge-vault');
    if (purgeBtn && typeof purgeBtn.addEventListener === 'function') {
      purgeBtn.addEventListener('click', () => {
        void this.purgeSessionVault({ expectedVersion: this.store.version });
      });
    }

    const verifyBtn = document.querySelector('#btn-verify-chain');
    if (verifyBtn && typeof verifyBtn.addEventListener === 'function') {
      verifyBtn.addEventListener('click', () => {
        void this.inspectAuditChain();
      });
    }

    const tamperBtn = document.querySelector('#btn-tamper-chain');
    if (tamperBtn && typeof tamperBtn.addEventListener === 'function') {
      tamperBtn.addEventListener('click', async () => {
        const res = this.store.simulateOneByteTamper();
        if (!res.ok) {
          this.setStatus(res.reason, true);
          return;
        }
        await this.inspectAuditChain();
        this.setStatus(`Injected 1-byte tamper into ${res.tamperedBlockId} — SHA-256 chain verifier caught it immediately!`, true);
      });
    }

    const exportBtn = document.querySelector('#btn-export-receipt');
    if (exportBtn && typeof exportBtn.addEventListener === 'function') {
      exportBtn.addEventListener('click', () => {
        if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
          return;
        }
        const payload = JSON.stringify(this.store.exportReceiptJson(), null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `qingjiao-compliance-receipt-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }
  }

  renderChainStatus(audit) {
    if (typeof window === 'undefined') return;
    const badge = document.querySelector('#chain-badge');
    const status = document.querySelector('#chain-status');
    if (badge) {
      if (audit.checkedCount === 0) {
        badge.textContent = 'GENESIS · 0 BLOCKS';
        badge.className = 'risk-pill risk-clean';
      } else if (audit.chainValid) {
        badge.textContent = `VERIFIED · ${audit.checkedCount} BLOCKS`;
        badge.className = 'risk-pill risk-clean';
      } else {
        badge.textContent = `TAMPER DETECTED · BLOCK #${audit.brokenIndex + 1}`;
        badge.className = 'risk-pill risk-critical';
      }
    }
    if (status) {
      if (audit.checkedCount === 0) {
        status.textContent = 'No blocks recorded yet.';
      } else if (audit.chainValid) {
        status.textContent = `SHA-256 chain intact across ${audit.checkedCount} blocks · Head: ${audit.headHash.slice(0, 20)}…`;
      } else {
        status.textContent = `INTEGRITY FAILURE: ${audit.reason}`;
      }
    }
  }

  render() {
    if (typeof document === 'undefined') return;

    const rawInput = document.querySelector('#raw-input');
    if (rawInput && rawInput.value !== this.store.rawInput) {
      rawInput.value = this.store.rawInput;
    }

    const charCount = document.querySelector('#raw-char-count');
    if (charCount) {
      charCount.textContent = `${this.store.rawInput.length} chars`;
    }

    const profileSel = document.querySelector('#profile-select');
    if (profileSel) profileSel.value = this.store.activeProfile;

    const modeSel = document.querySelector('#mode-select');
    if (modeSel) modeSel.value = this.store.activeMode;

    for (const caseId of ['hipaa', 'legal', 'finance']) {
      const btn = document.querySelector(`#demo-${caseId}`);
      if (btn && btn.classList && typeof btn.classList.toggle === 'function') {
        btn.classList.toggle('active', this.store.activeDemoId === caseId);
      }
    }

    const aiDraftBox = document.querySelector('#ai-draft-input');
    if (aiDraftBox && this.store.aiDraftInput && aiDraftBox.value !== this.store.aiDraftInput) {
      aiDraftBox.value = this.store.aiDraftInput;
    }

    const outBox = document.querySelector('#sanitized-output');
    const latencyBadge = document.querySelector('#latency-badge');
    const riskBadge = document.querySelector('#risk-badge');
    const countsSummary = document.querySelector('#counts-summary');
    const tbody = document.querySelector('#findings-tbody');

    if (this.store.lastRedaction) {
      const r = this.store.lastRedaction;
      renderHighlightedNodes(outBox, r.redactedText);
      if (latencyBadge) latencyBadge.textContent = `${r.elapsedMs} ms · 0 bytes egressed`;
      if (riskBadge) {
        riskBadge.textContent = `RISK ${r.riskScore}/100 · ${r.riskLevel}`;
        riskBadge.className = `risk-pill risk-${r.riskLevel.toLowerCase()}`;
      }
      if (countsSummary) {
        countsSummary.textContent = `${r.totalFindings} findings · ${r.vaultedTokenCount} vaulted · ${r.purgedCount} purged`;
      }
      if (tbody && typeof document.createElement === 'function') {
        const rows = [];
        for (const f of r.findings) {
          const tr = document.createElement('tr');
          const cells = [
            f.token,
            f.type,
            f.maskedPreview,
            f.severity,
            f.regulation,
          ];
          for (const txt of cells) {
            const td = document.createElement('td');
            td.textContent = txt;
            tr.append(td);
          }
          rows.push(tr);
        }
        if (typeof tbody.replaceChildren === 'function') {
          if (rows.length) {
            tbody.replaceChildren(...rows);
          } else {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 5;
            td.className = 'muted-cell';
            td.textContent = 'No sensitive entities detected under this profile.';
            tr.append(td);
            tbody.replaceChildren(tr);
          }
        }
      }
    }

    const vStatus = document.querySelector('#vault-status-val');
    const vFp = document.querySelector('#vault-fp-val');
    const vTok = document.querySelector('#vault-tokens-val');
    const vPurged = document.querySelector('#vault-purged-val');
    if (this.store.vaultEnvelope && this.store.vaultEnvelope.ciphertextB64) {
      if (vStatus) vStatus.textContent = 'Sealed in Browser RAM (AES-256-GCM Ciphertext Only)';
      if (vFp) vFp.textContent = this.store.vaultEnvelope.fingerprint;
      if (vTok) vTok.textContent = String(this.store.vaultEnvelope.tokenCount);
    } else {
      if (vStatus) vStatus.textContent = 'Empty / Shredded';
      if (vFp) vFp.textContent = '—';
      if (vTok) vTok.textContent = '0';
    }
    if (vPurged) {
      const purged = this.store.lastRedaction ? this.store.lastRedaction.purgedCount : 0;
      vPurged.textContent = `${purged} (permanently destroyed, never vaulted)`;
    }

    const reOut = document.querySelector('#rehydrated-output');
    const reMeta = document.querySelector('#rehydrate-meta');
    if (this.store.lastRehydration) {
      if (reOut) reOut.textContent = this.store.lastRehydration.restoredText;
      if (reMeta) {
        reMeta.textContent = `Restored ${this.store.lastRehydration.restoredCount} tokens locally (vault ${this.store.lastRehydration.vaultFingerprint})`;
      }
    } else {
      if (reOut) reOut.textContent = 'Restored output will appear here only after local decryption.';
      if (reMeta) reMeta.textContent = 'Not re-hydrated yet';
    }

    const auditList = document.querySelector('#audit-list');
    if (auditList && typeof document.createElement === 'function' && typeof auditList.replaceChildren === 'function') {
      if (this.store.auditLedger.length === 0) {
        const div = document.createElement('div');
        div.className = 'muted-cell';
        div.textContent = 'Every local redaction, re-hydration, and vault shred appends an immutable SHA-256 chained block.';
        auditList.replaceChildren(div);
      } else {
        const nodes = [];
        for (const entry of [...this.store.auditLedger].reverse()) {
          const card = document.createElement('div');
          card.className = this.store.tamperSimulated && entry === this.store.auditLedger[this.store.auditLedger.length - 1]
            ? 'audit-item audit-broken'
            : 'audit-item';
          const head = document.createElement('div');
          head.className = 'audit-head';
          const left = document.createElement('span');
          left.textContent = `${entry.id} · ${entry.action}`;
          const right = document.createElement('span');
          right.className = 'mono-meta';
          right.textContent = `sha256:${entry.hash.slice(0, 12)}…`;
          head.append(left, right);
          const body = document.createElement('div');
          body.textContent = entry.summary;
          card.append(head, body);
          nodes.push(card);
        }
        auditList.replaceChildren(...nodes);
      }
    }

    void this.store.inspectAuditChain().then((audit) => {
      this.renderChainStatus(audit);
    });
  }
}

export class App {
  static page = new FirewallPage();
}

if (typeof window !== 'undefined') {
  window.__qingjiaoFirewall = App.page;
}

export { escapeHtml };
