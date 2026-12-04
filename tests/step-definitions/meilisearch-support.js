'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions (only hooks: one that notes every request a page sends, and one
// that deletes what a scenario made). It holds what the steps share, and what a project can require for steps of its
// own: the settings (worldParameters.meilisearch), requests to the search engine's REST API with its master key or a
// key a scenario made, its tasks waited for, the indexes and keys a scenario made (deleted at its end), and the browser
// errors its dashboard logs at known moments.
//
// A key is never shown: not in a message, not in a failure, not in a request a step reports. The master key comes
// from worldParameters.meilisearch.masterKey (the environment, MEILISEARCH_MASTER_KEY); a key a scenario makes lives in
// memory for that scenario and is deleted at its end.

const { Before, After } = require('@cucumber/cucumber');
const webship = require('webship-js/tests/step-definitions/webship');

const { friendly, failure } = webship;

// The budgets of the waits (milliseconds): each is a ceiling, not a pause.
const WAIT = { task: 60000, element: 15000 };

/** The settings of the pack, `worldParameters.meilisearch` in cucumber.js: `masterKey` (from the environment). */
function settings(world) {
  const own = (world.parameters && world.parameters.meilisearch) || {};
  return { masterKey: own.masterKey || '' };
}

function masterKey(world) {
  const key = settings(world).masterKey;
  if (!key) {
    throw friendly({ message: 'No master key is set for the search engine.', hint: 'Set worldParameters.meilisearch.masterKey in cucumber.js, from the environment (MEILISEARCH_MASTER_KEY).' });
  }
  return key;
}

/** The search engine's address, the launch URL of cucumber.js, without a trailing slash. */
function base(world) {
  const url = (world.parameters && world.parameters.launchUrl) || world.launchUrl || '';
  if (!url) throw friendly({ message: 'No launch URL is set, so the search engine has no address.', hint: 'Set worldParameters.launchUrl in cucumber.js, or LAUNCH_URL in the environment.' });
  return String(url).replace(/\/+$/, '');
}

/** Any key's value taken out of a text. */
function hide(world, text) {
  let out = String(text === undefined || text === null ? '' : text);
  const keys = [settings(world).masterKey, ...Object.values(world.meiliKeys || {}).map((k) => k.key)].filter(Boolean);
  for (const k of keys) out = out.split(k).join('…');
  return out.replace(/Bearer\s+\S+/g, 'Bearer …');
}

/**
 * A request to the search engine's REST API (outside the page), with the master key, a key a scenario made (by its
 * name), or none (`key: null`). Keeps the answer for the steps that read it: { status, body, method, path }.
 */
async function api(world, method, path, { body, key } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = key === null ? null : key === undefined ? masterKey(world) : keyValue(world, key);
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await world.page.context().request.fetch(`${base(world)}${path}`, { method, headers, data: body === undefined ? undefined : JSON.stringify(body), failOnStatusCode: false });
  } catch (e) {
    throw friendly({ message: `The search engine did not answer ${method} ${path}: ${hide(world, e.message).split('\n')[0]}`, hint: 'Check that it is up at the launch URL.' });
  }
  const text = await res.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch (e) { parsed = text; }
  world.meiliAnswer = { status: res.status(), body: parsed, method, path };
  return world.meiliAnswer;
}

/** Wait for a task (by its uid) to end; fails with the task's error when it failed. */
async function waitTask(world, enqueued, what) {
  const uid = enqueued && enqueued.body && enqueued.body.taskUid;
  if (uid === undefined) {
    throw failure(world.page, `The search engine did not take ${what}: it answered ${enqueued.status} ${hide(world, JSON.stringify(enqueued.body)).slice(0, 200)}.`, {
      hint: 'A write to the search engine answers 202 with a taskUid; check the request and the key.',
    });
  }
  const end = Date.now() + WAIT.task;
  while (Date.now() < end) {
    const t = await api(world, 'GET', `/tasks/${uid}`);
    const status = t.body && t.body.status;
    if (status === 'succeeded') return t.body;
    if (status === 'failed' || status === 'canceled') {
      throw failure(world.page, `The search engine's task for ${what} ${status}: ${(t.body.error && t.body.error.message) || 'no reason given'}.`, {
        hint: 'The task\'s error names what to change: a document\'s primary key, an attribute\'s name.',
      });
    }
    await world.page.waitForTimeout(200);
  }
  throw failure(world.page, `The search engine's task for ${what} did not end within ${WAIT.task / 1000} s.`, { hint: 'A big batch takes longer: check the task in GET /tasks.' });
}

/** The value of a key a scenario made, by its name. */
function keyValue(world, name) {
  const k = (world.meiliKeys || {})[name];
  if (!k) {
    throw friendly({ message: `The scenario has made no key "${name}".`, hint: `Make it first: Given the search engine has a key "${name}" that may only "search" on "books"` });
  }
  return k.key;
}

/** Split "a, b, c" into a list. */
function list(text) {
  return String(text || '').split(',').map((s) => s.trim()).filter(Boolean);
}

/**
 * Take the errors a step allows out of webship-js's list of the browser's errors, from a point (the list's length when
 * the moment began) to now: only those matching the patterns, and only in that window. Counts them for the report.
 */
function allowErrors(world, since, patterns, moment) {
  const errs = world._jsErrors || [];
  const kept = errs.slice(0, since);
  let allowed = 0;
  for (const e of errs.slice(since)) {
    const text = `${e.message}${e.url ? ` @ ${e.url}` : ''}`;
    if (patterns.some((re) => re.test(e.message) || re.test(text))) allowed += 1;
    else kept.push(e);
  }
  if (world._jsErrors) world._jsErrors.splice(0, world._jsErrors.length, ...kept);
  if (allowed) {
    world.meiliAllowed = world.meiliAllowed || [];
    world.meiliAllowed.push(`${moment}: ${allowed}`);
  }
  return allowed;
}

// The requests the page sends (for the check that it sends none outside the site), and what the scenario makes.
Before(function () {
  this.meiliKeys = {};
  this.meiliIndexes = new Set();
  this.meiliRequests = [];
  this.meiliAllowed = [];
  const page = this.page;
  if (page) page.on('request', (r) => { this.meiliRequests.push(r.url()); });
});

// What a scenario made, deleted: its keys and its indexes. The browser errors its dashboard steps allowed are counted
// in the report.
After(async function () {
  if (this.meiliAllowed && this.meiliAllowed.length && typeof this.attach === 'function') {
    await this.attach(`Browser errors the dashboard steps allowed, at their moments: ${this.meiliAllowed.join('; ')}`, 'text/plain');
  }
  if (!this.page || !settings(this).masterKey) return;
  for (const k of Object.values(this.meiliKeys || {})) {
    await api(this, 'DELETE', `/keys/${k.uid}`).catch(() => {});
  }
  for (const uid of this.meiliIndexes || []) {
    const there = await api(this, 'GET', `/indexes/${encodeURIComponent(uid)}`).catch(() => null);
    if (!there || there.status !== 200) continue;
    const t = await api(this, 'DELETE', `/indexes/${encodeURIComponent(uid)}`).catch(() => null);
    if (t && t.status === 202) await waitTask(this, t, `deleting the index ${uid}`).catch(() => {});
  }
});

module.exports = { WAIT, settings, masterKey, base, hide, api, waitTask, keyValue, list, allowErrors, failure, friendly };
