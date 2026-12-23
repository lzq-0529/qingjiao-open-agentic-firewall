/**
 * Mounts the Open Agentic Web browser runtime inside QingJiao Privacy Firewall.
 * Provides custom human-in-the-loop confirmation dialogs for irreversible cryptographic
 * actions (`rehydrate_response` and `purge_session_vault`).
 */

import { App } from './script.js';
import { ChatFollow } from './chat-follow.js';

export class AssistantMount {
  static GREETING =
    'I am the QingJiao Privacy Firewall assistant. I can explain our 5 compliance profiles and 12 checksum engines, load and redact synthetic HIPAA/Legal/PCI cases locally (so raw PII never reaches your LLM), verify your SHA-256 audit chain, run confirmed local AES-256-GCM re-hydration or vault shredding, and ask Agent Customs to inspect third-party Open Agentic Websites.';

  static DIALOGS = {
    rehydrate_response: {
      title: 'Decrypt AES-256-GCM Vault & Re-Hydrate Locally?',
      sentence:
        'This decrypts the selected tokens inside your browser tab only and displays the restored draft in the Re-Hydration Panel. Restored plaintext is never returned to the LLM.',
      confirm: 'Decrypt & re-hydrate locally',
      decline: 'Keep redacted tokens',
    },
    purge_session_vault: {
      title: 'Cryptographically Shred the Session Vault?',
      sentence:
        'This permanently destroys the ephemeral AES-256-GCM master key and encrypted token vault in this tab. Previously issued {{TOKENS}} can never be restored afterwards.',
      confirm: 'Shred session vault',
      decline: 'Keep session vault',
    },
  };

  static waitForMount(selector, timeoutMs = 15000) {
    const existing = document.querySelector(selector);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const el = document.querySelector(selector);
        if (el) {
          clearInterval(timer);
          resolve(el);
        } else if (Date.now() - start >= timeoutMs) {
          clearInterval(timer);
          resolve(null);
        }
      }, 100);
    });
  }

  static async start() {
    const mountEl = await AssistantMount.waitForMount('#agent-app', 15000);
    if (!mountEl) {
      return null;
    }
    const status = document.querySelector('#assistant-status');
    const siteBase = new URL('./', import.meta.url).href;
    try {
      const { boot } = await import('./runtime/index.js');
      const booted = await boot('#agent-app', {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL('runtime/sandbox-worker.js', siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      ChatFollow.start(document.querySelector('#agent-app'));
      const needsKey = AssistantMount.needsKey(booted.engine);
      if (status) {
        status.textContent = needsKey
          ? 'Assistant ready — add your Otari, OpenRouter, Gemini, or OpenAI key in AI model settings below (the workbench above works with zero key).'
          : 'Assistant connected to QingJiao Privacy Firewall.';
      }
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent = 'The assistant could not load. You can still use the zero-key privacy workbench above directly.';
      }
      console.error('Assistant startup failed', error);
      return null;
    }
  }

  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === 'demo');
  }

  static greet() {
    const first = document.querySelector('#ns-msgs .ns-msg.bot');
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(
            `Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" requires its own dedicated confirmation dialog.`,
          );
        }
      }
    }
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static focusConsentCard() {
    const cards = document.querySelectorAll('#ns-msgs .ns-consent');
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector('.ns-consent-title') : null;
    if (!title) return;
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', title.textContent);
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest('#agent-app')) return;
    title.tabIndex = -1;
    title.focus();
  }

  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error('Could not build confirmation dialog details', error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  static reviewDetails(action, args) {
    if (action === 'rehydrate_response') {
      const check = App.page.checkRehydration(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      return {
        'Vault Fingerprint': check.vaultFingerprint,
        'Cipher / KDF': check.algorithm,
        'Tokens to Decrypt Locally': `${check.matchedTokens.length} (${check.matchedTokens.join(', ')})`,
        'LLM Egress Exposure': '0 bytes — rendered locally in browser DOM only',
      };
    }
    if (action === 'purge_session_vault') {
      const check = App.page.checkPurgeVault(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      return {
        'Active Vault Fingerprint': check.fingerprint,
        'Encrypted Tokens to Destroy': String(check.tokenCount),
        'Recovery Possible After Shred': 'No — irreversible key rotation',
      };
    }
    return {};
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement('dialog');
    dialog.className = 'assistant-review';
    dialog.setAttribute('aria-labelledby', 'assistant-review-title');
    const heading = document.createElement('h2');
    heading.id = 'assistant-review-title';
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement('p');
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);

    const exact = document.createElement('details');
    const exactLabel = document.createElement('summary');
    exactLabel.textContent = 'Technical details';
    const exactText = document.createElement('pre');
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);

    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement('dl');
      for (const [label, value] of entries) {
        const term = document.createElement('dt');
        term.textContent = label;
        const description = document.createElement('dd');
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }

    const confirmButton = document.createElement('button');
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener('click', dialog.close.bind(dialog, 'confirm'));
    const declineButton = document.createElement('button');
    declineButton.className = 'assistant-decline';
    declineButton.textContent = content.decline;
    declineButton.addEventListener('click', dialog.close.bind(dialog, 'decline'));
    dialog.addEventListener('close', AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === 'confirm');
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector('#ns-input')?.focus();
    }
  }
}

if (typeof window !== 'undefined') {
  await AssistantMount.start();
}
