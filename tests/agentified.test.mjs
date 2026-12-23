/**
 * Comprehensive integration, cryptography, privacy, dialog, and bridge test suite
 * for QingJiao Privacy Firewall (Open Agentic Web Challenge).
 *
 * Run: node --test "tests/*.test.mjs"
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { ActionRegistry } from '../runtime/actions.js';
import { AgentNetwork, validateNetwork } from '../runtime/kernel.js';
import { buildToolTable, runAgent } from '../runtime/runner.js';
import { TraceBus } from '../runtime/trace.js';
import { StubDocument } from './stub_document.mjs';
import { StubOption } from './stub_option.mjs';
import { ScriptedModel } from './scripted_model.mjs';

const NETWORK_NAME = 'qingjiao_privacy_firewall';
const BASE = 'https://agentic.qingjiaolab.com';
const CALL_BUDGET = 16000;

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(html.includes('/site.js'), 'index.html must mount Open Agentic Web site.js');
globalThis.document = new StubDocument(null, new Set(), `${BASE}/`);
globalThis.Option = StubOption;

const { App } = await import('../script.js');
const { registerActions } = await import('../site-actions.js');
const { registerActions: registerBridgeActions } = await import('../bridge/bridge-actions.js');
const { AssistantMount } = await import('../site.js');

async function loadPublished() {
  const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), 'utf8'));
  const manifest = JSON.parse(await readFile(new URL('../agent-manifest.json', import.meta.url), 'utf8'));
  return { config, manifest, network: new AgentNetwork(config, NETWORK_NAME) };
}

function scope() {
  return { base: BASE, network: NETWORK_NAME };
}

async function createRegistry() {
  const registry = new ActionRegistry();
  await registerActions({ register: registry.register.bind(registry, scope()) });
  return registry;
}

function findRef(registry, name) {
  for (const entry of registry.catalog(scope())) {
    if (entry.name === name) return entry.ref;
  }
  throw new Error(`Action not registered: ${name}`);
}

async function execAction(registry, name, args = {}, approve = () => true) {
  const plan = registry.prepare({
    kind: 'action',
    action: findRef(registry, name),
    arguments: args,
  });
  const receipts = await registry.execute(plan, approve, `test-${name}`);
  return receipts[0];
}

test('1. Published network passes official runtime validator and stays under token character budget', async () => {
  const loaded = await loadPublished();
  const report = validateNetwork(loaded.network);
  assert.deepEqual(report.errors, [], `Validation errors: ${JSON.stringify(report.errors)}`);
  assert.deepEqual(report.warnings, [], `Validation warnings: ${JSON.stringify(report.warnings)}`);

  const registry = await createRegistry();
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: registry,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: new ScriptedModel([]),
  };

  for (const agent of loaded.config.tools) {
    if (agent.toolbox) continue;
    const table = await buildToolTable(ctx, agent, [], null);
    const defs = table.toolDefs || table.tools || table.defs || [];
    const totalChars = (agent.instructions || '').length + JSON.stringify(defs).length;
    assert.ok(
      totalChars < CALL_BUDGET,
      `Agent "${agent.name}" exceeds budget (${totalChars} >= ${CALL_BUDGET})`,
    );
  }
});

test('2. Discovery artifacts (.well-known, agent-mcp, A2A agent-card, bridge) exist and match manifest', async () => {
  const manifest = JSON.parse(await readFile(new URL('../agent-manifest.json', import.meta.url), 'utf8'));
  const nsdeploy = JSON.parse(await readFile(new URL('../.well-known/nsdeploy.json', import.meta.url), 'utf8'));
  const nsdeployAgent = JSON.parse(await readFile(new URL('../.well-known/nsdeploy-agent.json', import.meta.url), 'utf8'));
  const a2aCard = JSON.parse(await readFile(new URL('../.well-known/agent-card.json', import.meta.url), 'utf8'));
  const bridgeManifest = JSON.parse(await readFile(new URL('../bridge/agent-manifest.json', import.meta.url), 'utf8'));

  assert.equal(nsdeploy.exports[0].network, NETWORK_NAME);
  assert.equal(nsdeployAgent.front_man, manifest.networks[0].front_man);
  assert.equal(a2aCard.openAgenticWeb.networkUrl, `${BASE}/${NETWORK_NAME}`);
  assert.equal(bridgeManifest.actions.module, './bridge-actions.js');
});

test('3. Finance PCI 3.3.1 redaction purges CVV/PIN permanently, vaults PAN/secrets in AES-256-GCM, and leaks 0 raw PII', async () => {
  const registry = await createRegistry();
  const loadRec = await execAction(registry, 'load_demo_case', { caseId: 'finance' });
  assert.equal(loadRec.status, 'succeeded');
  assert.equal(loadRec.result.ok, true);
  // Raw credit card / CVV / AWS key must NOT appear in load_demo_case tool result
  assert.ok(!JSON.stringify(loadRec.result).includes('4532-0151-1283-0366'));
  assert.ok(!JSON.stringify(loadRec.result).includes('842'));

  const redRec = await execAction(registry, 'redact_document', { profile: 'strict', mode: 'TOK' });
  assert.equal(redRec.status, 'succeeded');
  assert.equal(redRec.result.ok, true);
  assert.ok(redRec.result.purgedCount >= 2, 'CVV and PIN must be irreversibly purged per PCI DSS 3.3.1');
  assert.ok(redRec.result.vaultedTokenCount >= 5, 'Reversible entities must be vaulted in AES-256-GCM');
  assert.ok(redRec.result.redactedText.includes('[PURGED_CARD_CVV_PCI_3.3.1]'));
  assert.ok(redRec.result.redactedText.includes('[PURGED_CARD_PIN_PCI_3.3.1]'));
  assert.ok(!redRec.result.redactedText.includes('4532-0151-1283-0366'));
  assert.ok(!redRec.result.redactedText.includes('AKIAIOSFODNN7EXAMPLE'));
  assert.ok(!JSON.stringify(redRec.result.findings).includes('_rawValue'));
  // Runtime MUST strip sly_data from model-visible result and place it in private receipt.slyData!
  assert.equal(Object.hasOwn(redRec.result, 'sly_data'), false);
  assert.equal(redRec.slyData.vault_fingerprint.length, 16);
});

test('4. Irreversible local re-hydration confirms via custom dialog, restores locally, and withholds plaintext from LLM receipt', async () => {
  const registry = await createRegistry();
  const state = (await execAction(registry, 'get_firewall_state')).result;
  assert.equal(state.vaultStatus.active, true);
  assert.ok(state.vaultStatus.tokenKeys.includes('{{PAYMENT_CARD_0001}}'));

  const draft = 'Escalate chargeback for {{PERSON_NAME_0001}} on card {{PAYMENT_CARD_0001}} ([PURGED_CARD_CVV_PCI_3.3.1]).';
  const item = {
    action: 'rehydrate_response',
    origin: BASE,
    effect: 'irreversible',
    arguments: { aiResponseText: draft, expectedVersion: state.version },
  };
  const dialog = AssistantMount.dialogContent(item);
  assert.equal(dialog.refusal, undefined);
  assert.equal(dialog.confirm, 'Decrypt & re-hydrate locally');
  assert.ok(dialog.details['Tokens to Decrypt Locally'].includes('{{PAYMENT_CARD_0001}}'));

  // Stale version must be refused cleanly before any dialog opens
  const staleDialog = AssistantMount.dialogContent({
    ...item,
    arguments: { aiResponseText: draft, expectedVersion: state.version - 1 },
  });
  assert.ok(staleDialog.refusal.includes('Workbench state changed'));

  // Execute approved local re-hydration
  const reRec = await execAction(registry, 'rehydrate_response', item.arguments, () => true);
  assert.equal(reRec.status, 'succeeded');
  assert.equal(reRec.result.ok, true);
  assert.equal(reRec.result.restoredCount, 2);
  // CRITICAL: restored plaintext MUST NOT appear in tool receipt sent back to LLM!
  assert.ok(!JSON.stringify(reRec.result).includes('4532-0151-1283-0366'));
  assert.ok(!JSON.stringify(reRec.result).includes("Liam O'Connor"));
  // Local browser panel DOES contain the losslessly restored text
  assert.ok(App.page.store.lastRehydration.restoredText.includes('4532-0151-1283-0366'));
  assert.ok(App.page.store.lastRehydration.restoredText.includes("Liam O'Connor"));
  // Purged CVV marker stays permanently purged even after re-hydration!
  assert.ok(App.page.store.lastRehydration.restoredText.includes('[PURGED_CARD_CVV_PCI_3.3.1]'));
});

test('5. SHA-256 hash-chained audit ledger verifies intact and detects 1-byte tampering', async () => {
  const registry = await createRegistry();
  const intact = (await execAction(registry, 'inspect_audit_chain')).result;
  assert.equal(intact.chainValid, true);
  assert.ok(intact.checkedCount >= 2);

  // Verify exported copy via verify_audit_receipt
  const exportedEntries = structuredClone(App.page.store.auditLedger);
  const verified = (await execAction(registry, 'verify_audit_receipt', { entries: exportedEntries })).result;
  assert.equal(verified.chainValid, true);

  // Flip 1 byte in exported copy -> verifier MUST catch it
  exportedEntries[exportedEntries.length - 1].summary += '!';
  const tampered = (await execAction(registry, 'verify_audit_receipt', { entries: exportedEntries })).result;
  assert.equal(tampered.chainValid, false);
  assert.equal(tampered.brokenIndex, exportedEntries.length - 1);
});

test('6. Irreversible vault shred destroys key and blocks subsequent re-hydration', async () => {
  const registry = await createRegistry();
  const state = (await execAction(registry, 'get_firewall_state')).result;
  const shredRec = await execAction(
    registry,
    'purge_session_vault',
    { expectedVersion: state.version },
    () => true,
  );
  assert.equal(shredRec.status, 'succeeded');
  assert.equal(shredRec.result.ok, true);
  assert.ok(shredRec.result.shreddedTokens >= 5);

  const afterState = (await execAction(registry, 'get_firewall_state')).result;
  assert.equal(afterState.vaultStatus.active, false);

  const retry = AssistantMount.dialogContent({
    action: 'rehydrate_response',
    origin: BASE,
    effect: 'irreversible',
    arguments: { aiResponseText: 'Check {{PAYMENT_CARD_0001}}', expectedVersion: afterState.version },
  });
  assert.ok(retry.refusal.includes('No encrypted reversible AES-256-GCM vault'));
});

test('7. Cross-origin Action Bridge shares 3 read-only actions with callerOrigins: ["*"]', async () => {
  const bridgeRegistry = new ActionRegistry();
  await registerBridgeActions({
    register: bridgeRegistry.register.bind(bridgeRegistry, scope()),
  });

  const catalog = bridgeRegistry.catalog(scope());
  const names = catalog.map((e) => e.name).sort();
  assert.deepEqual(names, ['get_firewall_state', 'sanitize_payload', 'verify_audit_receipt']);
  for (const entry of catalog) {
    assert.equal(entry.effect, 'read');
    assert.equal(entry.availability, 'bridge');
    assert.deepEqual(bridgeRegistry.entries.get(entry.ref).callerOrigins, ['*']);
  }

  const sanitized = await execAction(bridgeRegistry, 'sanitize_payload', {
    text: 'Patient: Eleanor Vance | SSN: 412-55-8932 | Card: 4532-0151-1283-0366 | CVV: 842',
    profile: 'strict',
    mode: 'TOK',
  });
  assert.equal(sanitized.status, 'succeeded');
  assert.equal(sanitized.result.bridgeMode, true);
  assert.ok(sanitized.result.redactedText.includes('{{PATIENT_NAME_0001}}'));
  assert.ok(sanitized.result.redactedText.includes('{{US_SSN_0001}}'));
  assert.ok(sanitized.result.redactedText.includes('{{PAYMENT_CARD_0001}}'));
  assert.ok(sanitized.result.redactedText.includes('[PURGED_CARD_CVV_PCI_3.3.1]'));
  assert.equal(sanitized.result.purgedCount, 1);
});

test('8. Scripted multi-step agent turn executes website tools cleanly through official runner', async () => {
  const loaded = await loadPublished();
  const registry = await createRegistry();
  const model = new ScriptedModel([
    { tool: 'website_load_demo_case', arguments: { caseId: 'hipaa' } },
    { tool: 'website_redact_document', arguments: { profile: 'hipaa', mode: 'TOK' } },
    {
      text: 'HIPAA Safe Harbor redaction completed locally in the browser vault with zero raw PHI sent to the LLM.',
    },
  ]);

  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: registry,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: model,
    confirmWebsiteActions: async () => true,
  };

  const out = await runAgent(ctx, ctx.frontMan, 'Load and redact the HIPAA oncology demo case.');
  assert.ok(out.text.includes('HIPAA Safe Harbor'));
  assert.equal(App.page.store.activeDemoId, 'hipaa');
  assert.ok(App.page.store.lastRedaction.vaultedTokenCount >= 6);
});
