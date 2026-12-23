# QingJiao Privacy Firewall — Zero-Egress Open Agentic Website

**Live Open Agentic Website:** https://agentic.qingjiaolab.com/  
**Network URL:** `https://agentic.qingjiaolab.com/qingjiao_privacy_firewall`  
**Demo Video (< 2 min, Public):** https://youtu.be/NWDWXCGPGfA  
**Devpost Submission:** https://devpost.com/software/qingjiao-redact-open-agentic-privacy-firewall  
**Built for:** [The Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) (Cognizant AI Lab · MIT Media Lab NANDA · Mozilla Otari · AWS)

## Architecture: Real Production Workspace + Minimal Open Agentic Web Layer

This repository preserves our production **QingJiao Redact** three-pane React 19 + PDF.js web workspace (`app-src/frontend/`) intact on `/redact`, `/chat`, and `/settings`, and adds a minimal, surgical **Open Agentic** tab (`/agentic`) implementing the full Open Agentic Web MVP specification:

- **Production 3-Pane Workspace (`/redact` & `/chat`):**
  - **Local Neural + Deterministic Hybrid Engine:** Self-trained `<0.1B` quantized **RoBERTa-L12 BPE ONNX** model running on plain CPU (0 GPU) verified at **`96.84% F1`**, paired with **12 deterministic checksum validators** (`98%+` structured accuracy) across **30+ global entity types** (US/UK/EU/Global).
  - **6+ Native Document Formats:** Word (`.docx`), Excel (`.xlsx`), PowerPoint (`.pptx`), PDF & Scanned PDF (local OCR), Images (`PNG`/`JPG`), and Plain Text / Markdown — preserving exact original tables, margins, and styling.
  - **Deep PDF & Computer-Vision Redaction:** True underlying PDF text-layer removal (irreversible black boxes that cannot be copied/recovered), box-fit in-place reversible PDF placeholders (`{{ORG_0001}}`, `{{BANK_ACCOUNT_0001}}`), PLUS automatic visual region detection for **Official Seals / Stamps**, **Handwritten Signatures**, **QR Codes / Barcodes**, and **Corporate Logos / Graphics**.
  - **Reversible AI Q&A (`/chat`):** External models reason strictly over placeholders; one local click restores all real entities in-browser with zero AI involvement.
- **Minimalist Open Agentic Runtime (`/agentic`):** Quiet, icon-first 2-pane workspace matching QingJiao Redact's native design language, embedding the official unmodified Open Agentic Web browser runtime (`runtime/`) with a 2-agent Neuro SAN network (`privacy_firewall_assistant` + `compliance_auditor`), 8 `website_*` tools, BYOK provider support (Mozilla Otari US/EU, OpenRouter, Google AI Studio, OpenAI, Anthropic), and a Zero-Key Browser Vault & SHA-256 Audit Ledger verifier.
- **12 Mathematical Checksum Validators (Zero Server Egress):** Luhn PAN, ISO 7064 MOD 97-10 IBAN, US ABA Routing, US SSN, UK NHS Mod-11, US Healthcare NPI, ISO 3779 VIN, German Steuer-ID, French NIR, Spanish DNI/NIE, Dutch BSN, and Portuguese NIF, plus HIPAA 18 Safe Harbor identifiers and OWASP LLM02 secrets.
- **PCI DSS v4.0 §3.3.1 Non-Vaultable SAD Purge:** CVV/CVC and PIN codes are irreversibly destroyed (`[PURGED_CARD_CVV_PCI_3.3.1]`) and are **never** written into the reversible vault or sent to any LLM.
- **Browser-Local Web Crypto AES-256-GCM + HKDF-SHA256 Vault:** Reversible tokens (`{{PATIENT_NAME_0001}}`, `{{MEDICAL_RECORD_NO_0001}}`) are encrypted per document with authenticated AAD binding in browser RAM. Local re-hydration and vault shredding are marked `irreversible` and gated by dedicated human-in-the-loop confirmation dialogs; restored plaintext is rendered only in the browser DOM and never returned to the LLM.
- **Tamper-Evident SHA-256 Hash-Chained Audit Ledger:** Every scan, redaction, local re-hydration, and vault shred appends a SHA-256 chained block with built-in 1-byte tamper detection and JSON receipt export.
- **Two-Way Open Agentic Web Interoperability:**
  - **Callable by any peer site (`callerOrigins: ["*"]`):** `./bridge/bridge-actions.js` shares three stateless read-only actions (`get_firewall_state`, `sanitize_payload`, `verify_audit_receipt`).
  - **Calls a verified live peer (`Agent Customs`):** After a visitor Consent Card, the assistant can ask [Agent Customs](https://montbaga.github.io/agent-customs/) to audit another Open Agentic Website's manifest and instructions before interaction.
- **1-Line Drop-In Web Component:** `<qingjiao-shield-badge target="https://agentic.qingjiaolab.com"></qingjiao-shield-badge>` (`badge.js`).

## Data & Privacy Notice

The zero-key redaction workbench, Web Crypto AES-256-GCM vault, and SHA-256 audit chain execute 100% locally in your browser with zero backend server calls. When you enable the embedded AI assistant with your own provider key, your chat messages and **sanitized tool results** are sent to the LLM provider you pick in **⚙ AI model settings**. Raw document text, vault master keys, and locally re-hydrated plaintext are withheld from model responses.

If you test locally with your own API key on `localhost` / `127.0.0.1`, use a low-spend key, then select **Delete setup** under **Advanced settings (optional)** and close the tab when finished.

## Running & Verifying Locally (Node.js 22+)

```bash
# 1. Validate network & manifest against official Open Agentic Web spec
node ../cognizant-agentic-web-ref/skills/agentify-website/scripts/build_network.mjs \
  qingjiao_privacy_firewall.hocon --manifest agent-manifest.json --check

# 2. Run automated Node integration & cryptography tests (zero LLM calls)
node --test "tests/*.test.mjs"

# 3. Serve locally with full CORS & sandbox CSP headers
node ../cognizant-agentic-web-ref/skills/agentify-website/scripts/serve_site.mjs . --port 8080
```

## Published Files

- `index.html`, `styles.css`, `script.js`, `badge.js` — Zero-key Privacy Firewall console & drop-in badge
- `engine/checksums.js`, `engine/profiles.js`, `engine/detector.js`, `engine/browserVault.js`, `engine/firewallStore.js` — Deterministic 12-checksum engine + Web Crypto AES-256-GCM vault + SHA-256 ledger
- `qingjiao_privacy_firewall.hocon` → `qingjiao_privacy_firewall.network.json` — 2-agent Neuro SAN network
- `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`, `.well-known/agent-card.json` — Open Agentic Web + A2A discovery files
- `site.js`, `site-actions.js`, `chat-follow.js` — Runtime mount, confirmation dialogs & 8 website actions
- `bridge/action-bridge.html`, `bridge/agent-manifest.json`, `bridge/bridge-actions.js` — Cross-origin Action Bridge (`callerOrigins: ["*"]`)
- `runtime/` — Official Open Agentic Web browser runtime (unmodified)
- `_headers` — Static hosting CORS & sandbox worker CSP rules
- `tests/agentified.test.mjs` — Automated integration, crypto & bridge verification suite

## Linked Site

- **Agent Customs** (`https://montbaga.github.io/agent-customs/agent_customs`) — Verified peer site allowed in `allowed_peers` (`https://montbaga.github.io`). Called only after an explicit visitor consent card (with zero personal data in the request). A calling site's visitor will also see a consent card before Agent Customs is contacted.
