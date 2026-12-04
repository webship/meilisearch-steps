'use strict';

// API keys and the server: a key made with limited actions and indexes (its value kept in memory, never shown, the key
// deleted at the scenario's end), requests sent with it, with the master key or with none, the answer's status and
// error code, and the server's health and version.

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./meilisearch-support');

/**
 * The search engine has a key that may only do some actions on some indexes, made with the master key; its value is
 * kept in memory for the scenario and never shown, and the key is deleted at the scenario's end.
 *
 * Example #1: Given the search engine has a key "reader" that may only "search" on "books"
 * Example #2: And the search engine has a key "writer" that may only "documents.add, documents.delete" on "books"
 * Example #3: Given the search engine has a key "stats" that may only "stats.get" on "*"
 * Example #4: And the search engine has a key "movies-reader" that may only "search" on "movies"
 * Example #5: * the search engine has a key "reader" that may only "search, documents.get" on "books, movies"
 *
 */
Given(/^the search engine has a key "([^"]+)" that may only "([^"]+)" on "([^"]+)"$/, async function (name, actions, indexes) {
  const a = await h.api(this, 'POST', '/keys', { body: { name: `webship ${name}`, actions: h.list(actions), indexes: h.list(indexes), expiresAt: null } });
  if (a.status !== 201 || !a.body || !a.body.key) {
    throw h.failure(this.page, `The search engine did not make the key "${name}": ${a.status} ${(a.body && a.body.message) || ''}`, {
      hint: 'A key\'s actions are the search engine\'s own names: search, documents.add, indexes.create, stats.get, … ("*" for all).',
    });
  }
  this.meiliKeys[name] = { uid: a.body.uid, key: a.body.key };
});

/** A body of a step, as JSON; for a search with none, an empty query. */
function bodyOf(method, where, raw) {
  if (raw !== undefined && raw !== null) {
    try { return JSON.parse(raw.replace(/\\"/g, '"')); } catch (e) { throw h.friendly({ message: `The body is not JSON: ${raw}`, hint: 'Write it as JSON, its quotes escaped: and the body "{\\"q\\": \\"garden\\"}"' }); }
  }
  return method === 'POST' && /\/search$/.test(where) ? { q: '' } : undefined;
}

/**
 * Send the search engine a request with a key the scenario made (by its name); the answer is read by the next step. A
 * body, when given, is JSON.
 *
 * Example #1: When I send the search engine "POST /indexes/books/search" with the key "reader"
 * Example #2: When I send the search engine "DELETE /indexes/books" with the key "reader"
 * Example #3: When we send the search engine "GET /stats" with the key "stats"
 * Example #4: And I send the search engine "POST /indexes/books/documents" with the key "reader" and the body "[]"
 * Example #5: When I send the search engine "POST /indexes/books/search" with the key "reader" and the body "{\"q\": \"garden\"}"
 *
 */
When(/^(?:I|we) send the search engine "(GET|POST|PUT|PATCH|DELETE) (\/[^"]*)" with the key "([^"]+)"(?: and the body "((?:[^"\\]|\\.)*)")?$/, async function (method, where, name, raw) {
  await h.api(this, method, where, { body: bodyOf(method, where, raw), key: name });
});

/**
 * Send the search engine a request with its master key, or with no key at all; the answer is read by the next step.
 *
 * Example #1: When I send the search engine "GET /indexes" without a key
 * Example #2: When I send the search engine "GET /stats" with the master key
 * Example #3: And we send the search engine "GET /keys" without a key
 * Example #4: When I send the search engine "POST /indexes/books/search" without a key
 * Example #5: When we send the search engine "GET /version" with the master key
 *
 */
When(/^(?:I|we) send the search engine "(GET|POST|PUT|PATCH|DELETE) (\/[^"]*)" (with the master key|without a key)$/, async function (method, where, how) {
  await h.api(this, method, where, { body: bodyOf(method, where), key: how === 'without a key' ? null : undefined });
});

/**
 * The last answer of the search engine: its status, and its error code when said.
 *
 * Example #1: Then the search engine should answer 401 "missing_authorization_header"
 * Example #2: Then the search engine should answer 403 "invalid_api_key"
 * Example #3: Then the search engine should answer 200
 * Example #4: And the search engine should answer 202
 * Example #5: * the search engine should answer 404 "index_not_found"
 *
 */
Then(/^the search engine should answer (\d{3})(?: "([^"]+)")?$/, async function (status, code) {
  const a = this.meiliAnswer;
  if (!a) throw h.friendly({ message: 'No request was sent to the search engine in this scenario.', hint: 'Send one first: When I send the search engine "GET /indexes" without a key' });
  const got = a.body && typeof a.body === 'object' ? a.body.code : undefined;
  if (a.status !== Number(status) || (code && got !== code)) {
    throw h.failure(this.page, `The search engine answered ${a.method} ${a.path} with ${a.status}${got ? ` "${got}"` : ''}, not ${status}${code ? ` "${code}"` : ''}.`, {
      hint: 'Without a key it answers 401 "missing_authorization_header"; with a key outside its rights, 403 "invalid_api_key".',
    });
  }
});

/**
 * The search engine answers its health check: available.
 *
 * Example #1: Then the search engine should be available
 * Example #2: And the search engine should be available
 * Example #3: Given the search engine should be available
 * Example #4: Then the search engine should be available
 * Example #5: * the search engine should be available
 *
 */
Then(/^the search engine should be available$/, async function () {
  const a = await h.api(this, 'GET', '/health', { key: null });
  if (a.status !== 200 || !a.body || a.body.status !== 'available') {
    throw h.failure(this.page, `The search engine's health check answered ${a.status} ${h.hide(this, JSON.stringify(a.body)).slice(0, 100)}.`, { hint: 'Check that it is up at the launch URL.' });
  }
});

/**
 * The search engine's version starts with a line ("1.59" or "1.59.0").
 *
 * Example #1: Then the search engine's version should be "1.59"
 * Example #2: And the search engine's version should be "1.55.1"
 * Example #3: Then the search engine's version should be "1"
 * Example #4: And the search engine's version should be "1.59.0"
 * Example #5: * the search engine's version should be "1.55"
 *
 */
Then(/^the search engine's version should be "([^"]+)"$/, async function (line) {
  const a = await h.api(this, 'GET', '/version');
  const v = a.body && a.body.pkgVersion;
  if (!v || !(v === line || v.startsWith(`${line}.`))) {
    throw h.failure(this.page, `The search engine's version is ${v || 'unknown'}, not ${line}.`, { hint: 'GET /version answers pkgVersion; LINE picks the demo\'s line.' });
  }
});
