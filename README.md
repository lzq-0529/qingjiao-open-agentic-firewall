<div align="center">

<img src="docs/images/01-hero-3d-open-agentic-cover.png" alt="QingJiao Redact: Open Agentic Privacy Firewall — Zero-Egress Document & Browser Privacy" width="100%" />

# QingJiao Redact: Open Agentic Privacy Firewall

### **Embrace frontier AI, protect your core data.**
*Zero-Egress Document & Browser Privacy Firewall · `<0.1B` CPU ONNX (`96.84% F1`) · PDF Vision (Logos, QR, Seals, Signatures) · Official Open Agentic Web Runtime · Web Crypto AES-256-GCM · Callable Action Bridge*

<p>
  <a href="https://agentic.qingjiaolab.com/"><img src="https://img.shields.io/badge/Live_Open_Agentic_Site-agentic.qingjiaolab.com-10B981?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Live Site" /></a>
  <a href="https://youtu.be/NWDWXCGPGfA"><img src="https://img.shields.io/badge/Demo_Video-01%3A58_HD_1080p-EF4444?style=for-the-badge&logo=youtube&logoColor=white" alt="Demo Video" /></a>
  <a href="https://devpost.com/software/qingjiao-redact-open-agentic-privacy-firewall"><img src="https://img.shields.io/badge/Devpost-Open_Agentic_Web_Challenge-003E54?style=for-the-badge&logo=devpost&logoColor=white" alt="Devpost Submission" /></a>
  <img src="https://img.shields.io/badge/Local_CPU_ONNX-96.84%25_F1_%C2%B7_0_GPU-0EA5E9?style=for-the-badge" alt="96.84% F1 Local ONNX" />
  <img src="https://img.shields.io/badge/Checksums-12_Validators_%C2%B7_98%25%2B-0D9488?style=for-the-badge" alt="12 Checksum Validators" />
  <img src="https://img.shields.io/badge/PDF_Vision-Logo_%C2%B7_QR_%C2%B7_Seal_%C2%B7_Signatures-2563EB?style=for-the-badge" alt="PDF Vision Redaction" />
  <img src="https://img.shields.io/badge/Vault_Crypto-Web_Crypto_AES--256--GCM-0F172A?style=for-the-badge" alt="Web Crypto AES-256-GCM" />
  <img src="https://img.shields.io/badge/PCI_DSS_3.3.1-CVV%2FPIN_Purged-F43F5E?style=for-the-badge" alt="PCI DSS 3.3.1" />
  <img src="https://img.shields.io/badge/Spec_Check-0_Errors_%C2%B7_8%2F8_Tests_%C2%B7_7%2F7_HTTP_200-16A34A?style=for-the-badge" alt="Spec Verified" />
  <img src="https://img.shields.io/badge/License-MIT-64748B?style=for-the-badge" alt="MIT License" />
</p>

<p>
  <a href="https://agentic.qingjiaolab.com/"><b>Launch Live Website</b></a> ·
  <a href="https://agentic.qingjiaolab.com/agentic"><b>Open Agentic Tab</b></a> ·
  <a href="https://agentic.qingjiaolab.com/qingjiao_privacy_firewall.network.json"><b>Network JSON</b></a> ·
  <a href="https://youtu.be/NWDWXCGPGfA"><b>Watch Demo Video (1:58)</b></a> ·
  <a href="https://devpost.com/software/qingjiao-redact-open-agentic-privacy-firewall"><b>Devpost Submission</b></a> ·
  <a href="#60-second-judge-walkthrough"><b>60s Judge Walkthrough</b></a> ·
  <a href="#verified-tests--benchmarks"><b>Benchmarks &amp; Spec Proof</b></a> ·
  <a href="PRIVACY.md"><b>Privacy</b></a> ·
  <a href="SECURITY.md"><b>Security</b></a>
</p>

</div>

---

## Why the Open Agentic Web Needs a Zero-Egress Privacy Firewall

The **Open Agentic Web** (Cognizant AI Lab · MIT Media Lab NANDA · Mozilla Otari · AWS) empowers browser-native AI agents to read live pages, invoke cross-origin tools, and work across user-chosen LLM providers. Yet legal, healthcare (**HIPAA**), finance (**PCI DSS v4.0 / GLBA**), and enterprise teams cannot connect agents to contracts, court rulings, spreadsheets, or signed PDFs if raw PII, corporate seals, handwritten signatures, QR codes, IBANs, or card CVVs leak straight to external models.

| Approach | Frontier AI Capability | Raw PII / Visual Egress | Multi-Format & PDF Vision | Reversible Local Restore |
| :--- | :--- | :--- | :---: | :---: |
| **In-House Local LLM** | Heavy GPU cost; trails frontier models | None | Manual scripts | N/A |
| **Cloud / Agentic Web As-Is** | Full frontier quality | **Raw PII, cards & seals sent to external LLMs** | No | Yes |
| **Legacy Regex / Overlay Mask** | Breaks structure; PDF text still copyable | Often relies on external DLP SaaS | Text-only (misses seals/QR/signatures) | No |
| **QingJiao Privacy Firewall** | **Full Open Agentic Web + BYOK LLMs** | **`0 Bytes` Raw PII Sent to External Models** | **6 Formats + Logos, QR, Seals & Signatures** | **1-Click Local Restore** *(CVV/PIN strictly purged)* |

---

## Visual Tour (100% Live Captures from `agentic.qingjiaolab.com`)

### 1. Deep PDF Engine & Computer Vision — True Text Removal, Box-Fit `{{TOKENS}}` & 6/6 Visual Regions
> Beyond plain text: QingJiao strips the underlying PDF text layer completely (cannot be highlighted or copied back), supports box-fit in-place reversible placeholders without breaking margins or tables, and automatically detects & physically redacts **repeating brand logos (×2)**, **scannable QR codes**, **round official corporate seals**, and **handwritten signatures (×2)** alongside UK NINO, US SSN, IBAN, and payment cards. Try our exact sample PDF directly from [`examples/english_signed_contract_v2.pdf`](examples/english_signed_contract_v2.pdf).

<img src="docs/images/02-pdf-vision-and-three-modes.png" alt="Deep PDF Engine — Brand Logos, QR Codes, Official Seals, Signatures, Irreversible Blackout and Reversible Placeholders" width="100%" />

---

### 2. Multi-Format Workspace (Word · Excel · PowerPoint · PDF · OCR) & 1-Click Local Restoration
> Hybrid detection pairs our self-trained **`<0.1B` RoBERTa-L12 BPE ONNX** neural model (**`96.84% F1`** on plain CPU, 0 GPU) with **12 deterministic checksum validators** (`98%+`). Here, **35/35 live Excel cells** ([`examples/vendor_settlement_demo.xlsx`](examples/vendor_settlement_demo.xlsx)) redact cleanly across columns, a real UK Employment Tribunal ruling flags **42 spans (`25 AI Model + 17 Rules`)**, and an external AI summary written strictly over placeholders restores **12 items / 17 occurrences locally with zero AI used**.

<img src="docs/images/03-multiformat-excel-judgment-restore.png" alt="Multi-Format Redaction — Live Excel 35/35 Cells, UK Employment Tribunal Judgment, and 1-Click Local Restoration" width="100%" />

---

### 3. Minimalist Open Agentic Runtime & Two-Way Cross-Origin Interoperability
> Preserves the production **QingJiao Redact** three-pane workspace intact on `/redact`, `/chat`, and `/settings`, and adds a quiet, icon-first **`Open Agentic`** tab (`/agentic`) mounting Cognizant's official unmodified `runtime/` with **2 Neuro SAN agents**, **8 local website actions**, live peer vetting via [**Agent Customs**](https://montbaga.github.io/agent-customs/), a callable **`callerOrigins: ["*"]` Action Bridge**, and a 1-line `<qingjiao-shield-badge>` Web Component.

<img src="docs/images/04-open-agentic-runtime-interop.png" alt="Minimalist Open Agentic Web Runtime, 8 Actions, Agent Customs Peer and Cross-Origin Action Bridge" width="100%" />

---

### 4. PCI DSS 3.3.1 Hard Purge, Web Crypto AES-256-GCM Vault & Explicit Human Decryption Gate
> Sensitive Authentication Data (`CARD_CVV`, `CARD_PIN`) is **permanently destroyed** (`[PURGED_CARD_CVV_PCI_3.3.1]`) and never enters the vault. Reversible tokens lock inside browser RAM via **Web Crypto AES-256-GCM + HKDF-SHA256**, every operation seals into a **SHA-256 hash-chained audit ledger** catching 1-byte tampering, and local decryption strictly requires explicit human confirmation (**0 bytes plaintext ever returned to the LLM**).

<img src="docs/images/05-pci331-aes256gcm-human-gate.png" alt="PCI DSS 3.3.1 Hard Purge, Web Crypto AES-256-GCM Vault, SHA-256 Audit Chain and Human Confirmation Dialog" width="100%" />

---

## Zero-Egress Architecture

```mermaid
flowchart LR
    subgraph DOC["Layer 1 · Hybrid Document & Vision Engine (/redact)"]
        F1["6 Native Formats<br/>Word · Excel · PPT · PDF · OCR · Images"]
        F2["<0.1B CPU ONNX Model (96.84% F1)<br/>+ 12 Math Checksum Validators (98%+)"]
        F3["PDF Vision & True Scrub<br/>Logos · QR · Seals · Signatures · Text Strip"]
        F1 --> F2 --> F3
    end

    subgraph OAW["Layer 2 · Browser Open Agentic Privacy Firewall (/agentic)"]
        RT["Official Open Agentic Web Runtime<br/>2 Neuro SAN Agents · 8 website_* Actions"]
        VAULT["Web Crypto AES-256-GCM + HKDF-SHA256<br/>PCI DSS 3.3.1 Hard Purge · SHA-256 Audit Chain"]
        GATE["Human-in-the-Loop Confirmation Gate<br/>Local DOM Render Only · 0 Bytes to LLM"]
        BR["Cross-Origin Action Bridge (callerOrigins: *)<br/>+ Drop-In <qingjiao-shield-badge>"]
        RT <--> VAULT
        VAULT --> GATE
        VAULT <--> BR
    end

    subgraph NET["Layer 3 · Open Agentic Web & BYOK LLMs"]
        LLM["BYOK Providers (Otari · OpenRouter · Gemini · OpenAI)<br/>Sees Strictly {{TOKENS}} & Masked Receipts"]
        PEER["Verified Live Peer: Agent Customs<br/>Cross-Origin Manifest & Safety Vetting"]
        CALLER["Any Peer Open Agentic Website<br/>Calls sanitize_payload via Action Bridge"]
    end

    F3 -. "Reversible {{TOKENS}} / Blackout" .-> RT
    RT ==>|"Sanitized Context Only"| LLM
    RT <==>|"Visitor Consent Card"| PEER
    CALLER <==>|"check_partner.mjs 7/7 HTTP 200"| BR
```

---

## Open Agentic Web Specification & Reusable Community Building Blocks

| Artifact / Component | Live Endpoint | Role & Security Guarantee |
| :--- | :--- | :--- |
| **2-Agent Neuro SAN Network** | [`/qingjiao_privacy_firewall.network.json`](https://agentic.qingjiaolab.com/qingjiao_privacy_firewall.network.json) | `privacy_firewall_assistant` + `compliance_auditor` compiled from [`qingjiao_privacy_firewall.hocon`](qingjiao_privacy_firewall.hocon) (0 errors, 0 warnings). |
| **Discovery & A2A Manifests** | [`/agent-manifest.json`](https://agentic.qingjiaolab.com/agent-manifest.json) · [`/agent-mcp.json`](https://agentic.qingjiaolab.com/agent-mcp.json) · [`/.well-known/agent-card.json`](https://agentic.qingjiaolab.com/.well-known/agent-card.json) | Full Open Agentic Web MVP + MCP + A2A discovery with `Access-Control-Allow-Origin: *` via Cloudflare Edge Worker. |
| **Callable Action Bridge (`*`)** | [`/bridge/action-bridge.html`](https://agentic.qingjiaolab.com/bridge/action-bridge.html) · [`/bridge/bridge-actions.js`](https://agentic.qingjiaolab.com/bridge/bridge-actions.js) | Shares 3 stateless read-only actions (`get_firewall_state`, `sanitize_payload`, `verify_audit_receipt`) with any peer website (`callerOrigins: ["*"]`). |
| **Pure-Browser Privacy Engine** | [`engine/`](engine/) | Standalone MIT ES modules: 12 mathematical checksums, HIPAA/FRCP 5.2/PCI 3.3.1/OWASP LLM02 profiles, Web Crypto AES-256-GCM vault, SHA-256 audit chain. |
| **1-Line Drop-In Badge** | [`/badge.js`](https://agentic.qingjiaolab.com/badge.js) | `<qingjiao-shield-badge target="https://agentic.qingjiaolab.com"></qingjiao-shield-badge>` custom element for any Open Agentic Website. |
| **Live Peer Integration** | `https://montbaga.github.io/agent-customs/agent_customs` | Declared in `allowed_peers`; vets external Open Agentic Websites after visitor consent. |

---

## Verified Tests & Benchmarks

Every claim is backed by reproducible local & live verification:

| Verification Metric | Verified Result | Reproducible Command / Source |
| :--- | :--- | :--- |
| **Local Neural NER Accuracy (`<0.1B` RoBERTa-L12 BPE ONNX)** | **`96.84% F1`** (plain CPU, 0 GPU) | Holdout evaluation benchmark |
| **Structured Checksum Rules (12 Math Validators)** | **`98%+`** precision/recall across 30+ global fields | `engine/checksums.js` + `engine/detector.js` |
| **PDF Visual Region Detection (Signed Contract v2)** | **`6 / 6` detected & 100% covered** (`Logo ×2`, `QR`, `Seal`, `Signatures ×2`) | Upload [`examples/english_signed_contract_v2.pdf`](examples/english_signed_contract_v2.pdf) |
| **Live Excel Structured Redaction** | **`35 / 35` cells redacted cleanly** | Upload [`examples/vendor_settlement_demo.xlsx`](examples/vendor_settlement_demo.xlsx) |
| **Automated Node Crypto & Bridge Integration Suite** | **`8 / 8` passing** (`PCI 3.3.1 purge`, `AES-256-GCM`, `1-byte tamper`, `Action Bridge`) | `node --test "tests/*.test.mjs"` |
| **Official Cognizant Network Spec Validator** | **`0` errors · `0` warnings** (6 discovery files synced) | `build_network.mjs --manifest agent-manifest.json --check` |
| **Official Cross-Origin Partner Check (`worldwideagenticweb.org`)** | **`7 / 7` endpoints HTTP 200 · `OK: can be called`** | `check_partner.mjs https://agentic.qingjiaolab.com/qingjiao_privacy_firewall` |

<details>
<summary><b>Inspect Real Verified CLI Output (`node --test` + `check_partner.mjs`)</b></summary>

```text
$ node --test "tests/*.test.mjs"
✔ 1. Published network passes official runtime validator and stays under token character budget
✔ 2. Discovery artifacts (.well-known, agent-mcp, A2A agent-card, bridge) exist and match manifest
✔ 3. Finance PCI 3.3.1 redaction purges CVV/PIN permanently, vaults PAN/secrets in AES-256-GCM, and leaks 0 raw PII
✔ 4. Irreversible local re-hydration confirms via custom dialog, restores locally, and withholds plaintext from LLM receipt
✔ 5. SHA-256 hash-chained audit ledger verifies intact and detects 1-byte tampering
✔ 6. Irreversible vault shred destroys key and blocks subsequent re-hydration
✔ 7. Cross-origin Action Bridge shares 3 read-only actions with callerOrigins: ["*"]
✔ 8. Scripted multi-step agent turn executes website tools cleanly through official runner
ℹ pass 8 · fail 0

$ node skills/agentify-website/scripts/check_partner.mjs \
    https://agentic.qingjiaolab.com/qingjiao_privacy_firewall \
    --origin https://worldwideagenticweb.org
Read: https://agentic.qingjiaolab.com/agent-manifest.json (200)
Read: https://agentic.qingjiaolab.com/qingjiao_privacy_firewall.network.json (200)
Read: https://agentic.qingjiaolab.com/links.json (200)
Read: https://agentic.qingjiaolab.com/bridge/action-bridge.html (200)
Read: https://agentic.qingjiaolab.com/runtime/action-bridge.js (200)
Read: https://agentic.qingjiaolab.com/bridge/agent-manifest.json (200)
Read: https://agentic.qingjiaolab.com/bridge/bridge-actions.js (200)
OK: https://agentic.qingjiaolab.com/qingjiao_privacy_firewall can be called from https://worldwideagenticweb.org.
```

</details>

---

## 60-Second Judge Walkthrough

1. **Test Live Multi-Format & PDF Vision Redaction:** Open [**https://agentic.qingjiaolab.com/redact**](https://agentic.qingjiaolab.com/redact) and upload [`examples/english_signed_contract_v2.pdf`](examples/english_signed_contract_v2.pdf) or [`examples/vendor_settlement_demo.xlsx`](examples/vendor_settlement_demo.xlsx) (click **Select all** + **Black boxes** or **Placeholders**) to verify live Brand Logo, QR Code, Round Official Seal, Handwritten Signatures, and 30+ field detection.
2. **Inspect Minimalist Open Agentic Runtime:** Switch to the **`Open Agentic`** tab ([**https://agentic.qingjiaolab.com/agentic**](https://agentic.qingjiaolab.com/agentic)) — confirm **`8 website actions connected`** and live peer **`Agent Customs`** inside Cognizant's official runtime.
3. **Verify PCI 3.3.1 Hard Purge & SHA-256 Chain:** Click **`PCI 3.3.1 + Keys`** in the left rail → toggle **`Vault`** → confirm `CVV`/`PIN` become `[PURGED_CARD_CVV_PCI_3.3.1]` / `[PURGED_CARD_PIN_PCI_3.3.1]` while PAN/IBAN/API keys lock inside **Web Crypto AES-256-GCM**. Click the warning triangle icon in the sidebar to trigger **1-byte tamper detection**.
4. **Verify Cross-Origin Partner Callability:** Run `check_partner.mjs https://agentic.qingjiaolab.com/qingjiao_privacy_firewall --origin https://worldwideagenticweb.org` from any machine.

---

## Local Verification & Trust Documentation

```bash
# 1. Run automated cryptography, PCI 3.3.1, tamper-detection & Action Bridge tests (zero LLM calls)
node --test "tests/*.test.mjs"

# 2. Validate network & discovery manifests against the official Open Agentic Web spec
node ../cognizant-agentic-web-ref/skills/agentify-website/scripts/build_network.mjs \
  qingjiao_privacy_firewall.hocon --manifest agent-manifest.json --check

# 3. Serve locally with CORS & sandbox worker CSP headers
node ../cognizant-agentic-web-ref/skills/agentify-website/scripts/serve_site.mjs . --port 8080
```

- **Privacy Policy:** [`PRIVACY.md`](PRIVACY.md)
- **Security & Cryptographic Architecture:** [`SECURITY.md`](SECURITY.md)
- **Sample Test Files for Judges:** [`examples/english_signed_contract_v2.pdf`](examples/english_signed_contract_v2.pdf) · [`examples/vendor_settlement_demo.xlsx`](examples/vendor_settlement_demo.xlsx)
- **Open-Source License:** [`MIT`](LICENSE)
