import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  CreditCard,
  Download,
  FileJson,
  FileText,
  Fingerprint,
  Globe,
  Link2,
  Lock,
  Network,
  Scale,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import "./open-agentic-tab.css";

const TEST_CASES = [
  { id: "hipaa", label: "HIPAA Oncology", tag: "PHI", Icon: FileText },
  { id: "legal", label: "Legal FRCP 5.2", tag: "Legal", Icon: Scale },
  { id: "finance", label: "PCI 3.3.1 + Keys", tag: "PCI", Icon: CreditCard },
];

/**
 * Quiet, icon-first Open Agentic Web workspace tab matching QingJiao Redact's
 * native visual system (soft white cards, minimal chrome, lucide icons, zero prose).
 */
export function OpenAgenticTab() {
  const [view, setView] = useState("assistant"); // "assistant" | "vault"
  const [vaultState, setVaultState] = useState(null);
  const [auditState, setAuditState] = useState(null);
  const [activeCase, setActiveCase] = useState("hipaa");
  const [copied, setCopied] = useState(false);

  const getApi = () => (typeof window !== "undefined" ? window.__qingjiaoFirewall : null);

  const syncState = async () => {
    const api = getApi();
    if (!api) return;
    try {
      const [s, a] = await Promise.all([api.getState(), api.inspectAuditChain()]);
      setVaultState(s);
      setAuditState(a);
    } catch {
      /* ignore before site.js mounts */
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

  const handleRunCase = async (caseId) => {
    const api = getApi();
    if (!api) return;
    setActiveCase(caseId);
    api.loadDemoCase(caseId);
    await api.redactDocument({ profile: caseId === "finance" ? "finance" : caseId, mode: "TOK" });
    await syncState();
    setView("vault");
  };

  const handleVerify = async () => {
    const api = getApi();
    if (!api) return;
    setAuditState(await api.inspectAuditChain());
    setView("vault");
  };

  const handleTamper = async () => {
    const api = getApi();
    if (!api) return;
    api.store.simulateOneByteTamper();
    setAuditState(await api.inspectAuditChain());
    setView("vault");
  };

  const handlePurge = async () => {
    const api = getApi();
    if (!api) return;
    const s = await api.getState();
    await api.purgeSessionVault({ expectedVersion: s.version });
    await syncState();
  };

  const handleExport = () => {
    const api = getApi();
    if (!api) return;
    const payload = JSON.stringify(api.store.exportReceiptJson(), null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qingjiao-audit-receipt-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    const text = vaultState?.lastRedaction?.redactedText;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore clipboard error */
    }
  };

  const chainOk = !auditState || auditState.chainValid;
  const blockCount = auditState?.checkedCount ?? 0;
  const vaultedCount = vaultState?.vaultStatus?.tokenCount ?? 0;
  const purgedCount = vaultState?.lastRedaction?.purgedCount ?? 0;
  const fp = vaultState?.vaultStatus?.fingerprint || "—";

  return (
    <div className="oaw-workspace">
      {/* Left Quiet Sidebar (matches Files sidebar in Redact) */}
      <aside className="oaw-rail">
        <div className="oaw-rail-section">
          <div className="oaw-rail-title">Samples</div>
          <div className="oaw-list">
            {TEST_CASES.map(({ id, label, tag, Icon }) => (
              <button
                key={id}
                type="button"
                className={`oaw-item ${activeCase === id ? "is-selected" : ""}`}
                onClick={() => void handleRunCase(id)}
              >
                <Icon size={15} />
                <span className="oaw-item-label">{label}</span>
                <span className="oaw-tag">{tag}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="oaw-rail-section">
          <div className="oaw-rail-head">
            <span className="oaw-rail-title">Vault &amp; Audit</span>
            <div className="oaw-icon-group">
              <button type="button" className="oaw-icon-btn" title="Verify SHA-256 chain" onClick={() => void handleVerify()}>
                <CheckCircle2 size={14} />
              </button>
              <button type="button" className="oaw-icon-btn" title="Simulate 1-byte tamper" onClick={() => void handleTamper()}>
                <AlertTriangle size={14} />
              </button>
              <button type="button" className="oaw-icon-btn" title="Export JSON receipt" onClick={handleExport}>
                <Download size={14} />
              </button>
              <button type="button" className="oaw-icon-btn" title="Shred session vault" onClick={() => void handlePurge()}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div className="oaw-stat-list">
            <div className="oaw-stat-row">
              <Lock size={14} />
              <span>AES-256-GCM</span>
              <code className="oaw-stat-val">{vaultedCount} tokens</code>
            </div>
            <div className="oaw-stat-row">
              <ShieldCheck size={14} />
              <span>PCI 3.3.1</span>
              <code className="oaw-stat-val">{purgedCount} purged</code>
            </div>
            <div className="oaw-stat-row">
              <Fingerprint size={14} />
              <span>SHA-256</span>
              <span className={`oaw-dot-pill ${chainOk ? "is-ok" : "is-bad"}`}>
                {chainOk ? `${blockCount} verified` : "Tampered"}
              </span>
            </div>
            <div className="oaw-stat-row">
              <Globe size={14} />
              <span>Peer</span>
              <a
                className="oaw-peer-link"
                href="https://montbaga.github.io/agent-customs/"
                target="_blank"
                rel="noopener"
              >
                Agent Customs ↗
              </a>
            </div>
          </div>
        </div>

        <div className="oaw-rail-footer">
          <a className="oaw-icon-btn" href="/agent-manifest.json" target="_blank" rel="noopener" title="agent-manifest.json">
            <FileJson size={15} />
          </a>
          <a className="oaw-icon-btn" href="/qingjiao_privacy_firewall.network.json" target="_blank" rel="noopener" title="Network spec (.network.json)">
            <Network size={15} />
          </a>
          <a className="oaw-icon-btn" href="/bridge/action-bridge.html" target="_blank" rel="noopener" title="Cross-origin Action Bridge">
            <Link2 size={15} />
          </a>
          <a className="oaw-icon-btn" href="https://github.com/lzq-0529/qingjiao-open-agentic-firewall" target="_blank" rel="noopener" title="MIT Source on GitHub">
            <Code2 size={15} />
          </a>
          <span className="oaw-fp" title="Vault SHA-256 fingerprint">{fp}</span>
        </div>
      </aside>

      {/* Right Main Surface (matches center document pane in Redact) */}
      <section className="oaw-main">
        <div className="oaw-toolbar">
          <div className="oaw-seg" role="tablist" aria-label="Open Agentic view">
            <button
              type="button"
              role="tab"
              aria-selected={view === "assistant"}
              className={view === "assistant" ? "is-active" : ""}
              onClick={() => setView("assistant")}
            >
              <Bot size={14} />
              <span>Assistant</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "vault"}
              className={view === "vault" ? "is-active" : ""}
              onClick={() => setView("vault")}
            >
              <Lock size={14} />
              <span>Vault</span>
            </button>
          </div>

          <div className="oaw-toolbar-right">
            <span className="oaw-quiet-pill" title="Cross-origin bridge ready (callerOrigins: *)">
              <i className="oaw-live-dot" />
              Bridge · 8 actions
            </span>
            {view === "vault" && vaultState?.lastRedaction && (
              <button type="button" className="oaw-icon-btn" title="Copy sanitized output" onClick={() => void handleCopy()}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Keep #agent-app mounted at all times so site.js runtime stays connected */}
        <div className={`oaw-pane ${view === "assistant" ? "is-visible" : "is-hidden"}`}>
          <p id="assistant-status" className="sr-only" role="status">
            Connecting…
          </p>
          <div id="agent-app">
            <div data-ns-slot="header"></div>
            <div className="assistant-panels">
              <div data-ns-slot="chat"></div>
              <div data-ns-slot="agents"></div>
            </div>
            <div data-ns-slot="settings"></div>
          </div>
        </div>

        <div className={`oaw-pane oaw-vault-pane ${view === "vault" ? "is-visible" : "is-hidden"}`}>
          <div className="oaw-vault-col">
            <div className="oaw-col-head">
              <span>Sanitized Output</span>
              <span className="oaw-mono">
                {vaultState?.lastRedaction
                  ? `${vaultState.lastRedaction.elapsedMs}ms · Risk ${vaultState.lastRedaction.riskScore}/100`
                  : "—"}
              </span>
            </div>
            <pre className="oaw-pre">
              {vaultState?.lastRedaction?.redactedText || "Select a sample on the left."}
            </pre>
          </div>

          <div className="oaw-vault-col">
            <div className="oaw-col-head">
              <span>Audit Chain</span>
              <span className={`oaw-dot-pill ${chainOk ? "is-ok" : "is-bad"}`}>
                {chainOk ? `Verified · ${blockCount}` : `Tampered · #${(auditState?.brokenIndex ?? 0) + 1}`}
              </span>
            </div>
            <div className="oaw-audit-list">
              {(auditState?.entries || []).slice(-6).reverse().map((e) => (
                <div key={e.id} className="oaw-audit-item">
                  <div className="oaw-audit-top">
                    <strong>{e.id}</strong>
                    <span>{e.action}</span>
                    <code>{e.hash.slice(0, 10)}</code>
                  </div>
                  <div className="oaw-audit-sub">{e.summary}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
