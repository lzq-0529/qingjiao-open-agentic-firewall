import React, { useEffect, useState } from "react";
import "./open-agentic-tab.css";

/**
 * Minimal Open Agentic Web adapter tab mounted alongside the unmodified
 * QingJiao Redact 3-pane workspace (Redact | Chat | Settings | Open Agentic).
 *
 * Hosts Cognizant's official browser runtime (#agent-app), discovery artifacts,
 * cross-origin Action Bridge info, drop-in <qingjiao-shield-badge>, and a zero-key
 * browser-local AES-256-GCM Vault & SHA-256 Audit Ledger verifier.
 */
export function OpenAgenticTab() {
  const [vaultState, setVaultState] = useState(null);
  const [auditState, setAuditState] = useState(null);
  const [statusMsg, setStatusMsg] = useState(
    "Open Agentic Web browser layer active alongside your live QingJiao Redact workspace."
  );
  const [activeCase, setActiveCase] = useState("finance");

  const getApi = () => (typeof window !== "undefined" ? window.__qingjiaoFirewall : null);

  const syncState = async () => {
    const api = getApi();
    if (!api) return;
    try {
      const s = await api.getState();
      const a = await api.inspectAuditChain();
      setVaultState(s);
      setAuditState(a);
    } catch {
      /* ignore before site.js loads */
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      if (getApi()) {
        clearInterval(timer);
        void syncState();
      }
    }, 150);
    return () => clearInterval(timer);
  }, []);

  const handleLoadAndRedact = async (caseId) => {
    const api = getApi();
    if (!api) return;
    setActiveCase(caseId);
    api.loadDemoCase(caseId);
    const res = await api.redactDocument({ profile: caseId === "finance" ? "finance" : caseId, mode: "TOK" });
    if (res?.ok) {
      setStatusMsg(
        `Zero-Egress browser scan (${res.elapsedMs}ms): ${res.totalFindings} entities found, ${res.vaultedTokenCount} vaulted in AES-256-GCM, ${res.purgedCount} permanently purged per PCI DSS 3.3.1.`
      );
    }
    await syncState();
  };

  const handleTamperTest = async () => {
    const api = getApi();
    if (!api) return;
    const res = api.store.simulateOneByteTamper();
    if (!res?.ok) {
      setStatusMsg(res?.reason || "Run a scan first.");
      return;
    }
    const audit = await api.inspectAuditChain();
    setAuditState(audit);
    setStatusMsg(`1-byte tamper injected into ${res.tamperedBlockId} — SHA-256 chain verifier caught it immediately!`);
  };

  const handleVerifyChain = async () => {
    const api = getApi();
    if (!api) return;
    const audit = await api.inspectAuditChain();
    setAuditState(audit);
    setStatusMsg(
      audit.chainValid
        ? `SHA-256 audit ledger intact across ${audit.checkedCount} blocks (Head: ${audit.headHash.slice(0, 16)}…).`
        : `INTEGRITY FAILURE: ${audit.reason}`
    );
  };

  const handleExportReceipt = () => {
    const api = getApi();
    if (!api) return;
    const payload = JSON.stringify(api.store.exportReceiptJson(), null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qingjiao-oaw-receipt-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="oaw-shell">
      <div className="oaw-container">
        <div className="oaw-header-card">
          <div className="oaw-header-top">
            <div>
              <div className="oaw-pills">
                <span className="oaw-pill oaw-pill-green">Open Agentic Web MVP Spec</span>
                <span className="oaw-pill">Web Crypto AES-256-GCM Vault</span>
                <span className="oaw-pill oaw-pill-red">PCI DSS v4.0 §3.3.1 Auto-Purge</span>
                <span className="oaw-pill oaw-pill-blue">Peer Bridge (callerOrigins: *)</span>
              </div>
              <h1>QingJiao Redact — Open Agentic Web Firewall</h1>
              <p className="oaw-lead">
                The full production <strong>QingJiao Redact</strong> workspace (in the <em>Redact</em> tab) exposed as a spec-conformant, peer-callable Open Agentic Website. Raw PII/PHI/PCI stays in browser RAM &amp; AES-256-GCM vault while BYOK agents (Otari, OpenRouter, Gemini, OpenAI) and peer sites work exclusively on sanitized tokens.
              </p>
            </div>
            <div className="oaw-badge-slot">
              <qingjiao-shield-badge target="."></qingjiao-shield-badge>
            </div>
          </div>

          <div className="oaw-discovery-row">
            <a href="/agent-manifest.json" target="_blank" rel="noopener">agent-manifest.json</a>
            <a href="/qingjiao_privacy_firewall.network.json" target="_blank" rel="noopener">.network.json</a>
            <a href="/.well-known/nsdeploy.json" target="_blank" rel="noopener">.well-known/nsdeploy.json</a>
            <a href="/.well-known/agent-card.json" target="_blank" rel="noopener">A2A agent-card.json</a>
            <a href="/bridge/action-bridge.html" target="_blank" rel="noopener">Action Bridge</a>
            <a href="https://montbaga.github.io/agent-customs/" target="_blank" rel="noopener">Linked Peer: Agent Customs ↗</a>
            <a href="https://github.com/lzq-0529/qingjiao-open-agentic-firewall" target="_blank" rel="noopener">MIT Source ↗</a>
          </div>
        </div>

        {/* Official Open Agentic Web Browser Runtime Mount */}
        <section id="assistant" className="oaw-card assistant" aria-labelledby="assistant-heading">
          <div className="oaw-section-head">
            <div>
              <h2 id="assistant-heading">Open Agentic Multi-Agent Assistant (Browser Runtime)</h2>
              <p className="oaw-sub">
                Powered by <code>privacy_firewall_assistant</code> + <code>compliance_auditor</code> + live peer <strong>Agent Customs</strong>. Irreversible AES-256-GCM re-hydration and vault shredding always require explicit human confirmation.
              </p>
            </div>
          </div>
          <p id="assistant-status" className="oaw-status" role="status">
            Connecting Open Agentic Web runtime…
          </p>
          <div id="agent-app">
            <div data-ns-slot="header"></div>
            <div className="assistant-panels">
              <div data-ns-slot="chat"></div>
              <div data-ns-slot="agents"></div>
            </div>
            <div data-ns-slot="settings"></div>
          </div>
        </section>

        {/* Zero-Key Quick Cryptographic Vault & SHA-256 Audit Verifier */}
        <section className="oaw-card" aria-labelledby="vault-verify-heading">
          <div className="oaw-section-head">
            <div>
              <h2 id="vault-verify-heading">Zero-Key Browser Vault &amp; SHA-256 Tamper-Evident Audit Ledger</h2>
              <p className="oaw-sub">{statusMsg}</p>
            </div>
            <div className="oaw-btn-row">
              <button
                type="button"
                className={`oaw-btn ${activeCase === "hipaa" ? "is-active" : ""}`}
                onClick={() => void handleLoadAndRedact("hipaa")}
              >
                Test HIPAA PHI
              </button>
              <button
                type="button"
                className={`oaw-btn ${activeCase === "legal" ? "is-active" : ""}`}
                onClick={() => void handleLoadAndRedact("legal")}
              >
                Test Legal FRCP 5.2
              </button>
              <button
                type="button"
                className={`oaw-btn ${activeCase === "finance" ? "is-active" : ""}`}
                onClick={() => void handleLoadAndRedact("finance")}
              >
                Test PCI 3.3.1 + Secrets
              </button>
              <button type="button" className="oaw-btn" onClick={() => void handleVerifyChain()}>
                Verify SHA-256 Chain
              </button>
              <button type="button" className="oaw-btn" onClick={() => void handleTamperTest()}>
                Simulate 1-Byte Tamper
              </button>
              <button type="button" className="oaw-btn" onClick={handleExportReceipt}>
                Export JSON Receipt
              </button>
            </div>
          </div>

          <div className="oaw-grid-2">
            <div className="oaw-box">
              <div className="oaw-box-head">
                <strong>LLM-Safe Sanitized Output (0 Raw PII Egress)</strong>
                <span className="oaw-mono">
                  {vaultState?.lastRedaction
                    ? `${vaultState.lastRedaction.elapsedMs}ms · Risk ${vaultState.lastRedaction.riskScore}/100 · ${vaultState.lastRedaction.purgedCount} PCI purged`
                    : "Click a test button above"}
                </span>
              </div>
              <pre className="oaw-pre">
                {vaultState?.lastRedaction?.redactedText ||
                  "Click Test HIPAA PHI, Legal FRCP 5.2, or PCI 3.3.1 + Secrets above to seal an AES-256-GCM vault locally in browser RAM."}
              </pre>
            </div>

            <div className="oaw-box">
              <div className="oaw-box-head">
                <strong>SHA-256 Audit Ledger &amp; AES-256-GCM Vault Metadata</strong>
                <span className={`oaw-pill ${auditState && !auditState.chainValid ? "oaw-pill-red" : "oaw-pill-green"}`}>
                  {auditState
                    ? auditState.chainValid
                      ? `VERIFIED · ${auditState.checkedCount} BLOCKS`
                      : `TAMPER DETECTED · BLOCK #${auditState.brokenIndex + 1}`
                    : "GENESIS"}
                </span>
              </div>
              <div className="oaw-kv">
                <span>Vault Fingerprint:</span>
                <code>{vaultState?.vaultStatus?.fingerprint || "—"}</code>
                <span>Vaulted Tokens:</span>
                <code>{vaultState?.vaultStatus?.tokenCount ?? 0} (AES-256-GCM / HKDF-SHA256)</code>
                <span>Shared Bridge Actions:</span>
                <code>get_firewall_state, sanitize_payload, verify_audit_receipt</code>
              </div>
              <div className="oaw-audit-blocks">
                {(auditState?.entries || []).slice(-4).reverse().map((e) => (
                  <div key={e.id} className="oaw-audit-row">
                    <div>
                      <strong>{e.id}</strong> · {e.action}
                    </div>
                    <div className="oaw-mono">sha256:{e.hash}…</div>
                    <div className="oaw-sub">{e.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
