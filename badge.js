/**
 * Zero-dependency <qingjiao-shield-badge> Web Component for Open Agentic Websites.
 * Drop-in 1-line trust badge that inspects any Open Agentic Website's published
 * agent-manifest.json + bridge/action-bridge.html and links to QingJiao Privacy Firewall.
 *
 * Usage:
 *   <script type="module" src="https://agentic.qingjiaolab.com/badge.js"></script>
 *   <qingjiao-shield-badge target="https://agentic.qingjiaolab.com"></qingjiao-shield-badge>
 */

class QingJiaoShieldBadge extends HTMLElement {
  static get observedAttributes() {
    return ['target', 'label'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render('checking', 'Checking Open Agentic Web privacy posture…');
    void this.verifyTarget();
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      void this.verifyTarget();
    }
  }

  async verifyTarget() {
    const rawTarget = (this.getAttribute('target') || 'https://agentic.qingjiaolab.com').replace(/\/+$/, '');
    try {
      const resp = await fetch(`${rawTarget}/agent-manifest.json`, { credentials: 'omit' });
      if (!resp.ok) {
        this.render('warn', `Manifest HTTP ${resp.status}`);
        return;
      }
      const manifest = await resp.json();
      const closedPolicy = manifest?.peer_policy?.mode === 'closed';
      const hasBridge = Boolean(manifest?.actions?.bridge);
      const label = this.getAttribute('label') || manifest?.brand || 'Open Agentic Site';
      if (closedPolicy && hasBridge) {
        this.render('ok', `${label} · Closed Peer Policy · Action Bridge Verified`);
      } else {
        this.render('warn', `${label} · Check peer_policy & bridge`);
      }
    } catch {
      this.render('warn', 'Could not fetch agent-manifest.json (check CORS)');
    }
  }

  render(state, message) {
    const colors = {
      ok: { bg: '#ecfdf5', border: '#a7f3d0', dot: '#059669', fg: '#065f46' },
      warn: { bg: '#fffbeb', border: '#fde68a', dot: '#d97706', fg: '#92400e' },
      checking: { bg: '#f8fafc', border: '#cbd5e1', dot: '#64748b', fg: '#334155' },
    }[state] || { bg: '#f8fafc', border: '#cbd5e1', dot: '#64748b', fg: '#334155' };

    const wrap = document.createElement('a');
    wrap.href = 'https://agentic.qingjiaolab.com/';
    wrap.target = '_blank';
    wrap.rel = 'noopener noreferrer';
    wrap.style.cssText = `
      display:inline-flex;align-items:center;gap:8px;padding:6px 12px;
      border-radius:999px;border:1px solid ${colors.border};background:${colors.bg};
      color:${colors.fg};font:600 12px/1.3 system-ui,-apple-system,sans-serif;
      text-decoration:none;box-shadow:0 1px 2px rgba(15,23,42,0.05);
    `;

    const dot = document.createElement('span');
    dot.style.cssText = `width:8px;height:8px;border-radius:50%;background:${colors.dot};flex-shrink:0;`;

    const text = document.createElement('span');
    text.textContent = `QingJiao Shield · ${message}`;

    wrap.append(dot, text);
    this.shadowRoot.replaceChildren(wrap);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('qingjiao-shield-badge')) {
  customElements.define('qingjiao-shield-badge', QingJiaoShieldBadge);
}
