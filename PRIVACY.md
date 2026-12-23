# Privacy Policy — QingJiao Redact: Open Agentic Privacy Firewall

**Effective Date:** December 2026  
**Live Deployment:** https://agentic.qingjiaolab.com/

## 1. Zero-Egress Browser Firewall (`/agentic`)
- All redaction scanning, 12 mathematical checksum validators, PCI DSS v4.0 §3.3.1 CVV/PIN permanent purging, Web Crypto **AES-256-GCM + HKDF-SHA256** vault encryption, and **SHA-256** audit chain sealing run **100% locally inside your browser tab**.
- Master encryption keys stay strictly inside ephemeral browser RAM and are destroyed immediately upon clicking **Shred Vault** or closing the tab.
- When you connect a BYOK LLM provider (Mozilla Otari, OpenRouter, Google AI Studio, OpenAI, or Anthropic) inside **AI model settings**, only your chat prompts and **sanitized placeholder tool outputs** are transmitted to the provider you chose. Raw document PII, vault keys, and locally re-hydrated plaintext are never returned to the LLM.

## 2. Document Redaction Workspace (`/redact`)
- Guest trial uploads are retained temporarily (up to 24 hours) strictly to render previews and perform redaction/restoration, and can be deleted at any time.
- For fully offline, air-gapped desktop document redaction with zero uploads, see [global.qingjiaolab.com](https://global.qingjiaolab.com).

## 3. Cross-Origin Interoperability
- **Callable Action Bridge (`/bridge/`):** Stateless read-only verification and payload sanitization executes locally inside the browser origin without storing caller payloads on any server.
- **Peer Agent Customs:** Invoked only after an explicit visitor consent card, transmitting only the target public URL (zero personal data).
