'use strict';

// The search engine's own dashboard (its mini-dashboard, served at / in development mode): opened with the master
// key (handed to the page in memory, never typed in a step's words), an index chosen, a search typed, its hits read,
// and the requests it sent. The dashboard logs a few errors of its own at known moments; each step allows only those of
// its own moment, and counts them in the report: every other browser error still fails the scenario.

const { Given, When, Then } = require('@cucumber/cucumber');
const { gotoUrl } = require('webship-js/tests/step-definitions/webship');
const h = require('./meilisearch-support');

// What the dashboard says when a search finds nothing: one line to change when its wording changes.
const NO_RESULTS = 'Sorry mate, no result';

// The dashboard's own errors before the key is entered: its first calls answered 401.
const BEFORE_THE_KEY = [
  /^Failed to load resource: the server responded with a status of 401 \([^)]*\) @ [^ ]+\/(?:indexes|stats|version|multi-search)(?:[?:][^ ]*)?$/,
  /^MeilisearchApiError: The Authorization header is missing\. It must use the bearer authorization method\./,
];
// Before an index is chosen: its search of no index answered 400.
const BEFORE_THE_INDEX = [
  /^Failed to load resource: the server responded with a status of 400 \([^)]*\) @ [^ ]+\/multi-search(?:[?:][^ ]*)?$/,
  /^MeilisearchApiError: Invalid value at `\.queries\[0\]\.indexUid`: `` is not a valid index uid\./,
];

/**
 * Open the dashboard and give it the master key (in memory, never in the step's words), then wait until it lists the
 * indexes. The errors it logs before the key is in are allowed here only.
 *
 * Example #1: Given I am on the search engine's dashboard with the master key
 * Example #2: Given we are on the search engine's dashboard with the master key
 * Example #3: And I am on the search engine's dashboard with the master key
 * Example #4: When I am on the search engine's dashboard with the master key
 * Example #5: * I am on the search engine's dashboard with the master key
 *
 */
Given(/^(?:I am|we are) on the search engine's dashboard with the master key$/, async function () {
  const page = this.page;
  const since = (this._jsErrors || []).length;
  this.meiliDashboardSince = since;
  await gotoUrl(page, `${h.base(this)}/`);
  // (The page holds two such fields, one hidden: the visible one is the dialog's.)
  const field = page.locator('input[name=apiKey]:visible').first();
  try {
    await field.waitFor({ timeout: h.WAIT.element });
  } catch (e) {
    throw h.failure(page, 'The search engine shows no dashboard at its address, or does not ask for a key.', {
      hint: 'The dashboard is served in development mode (MEILI_ENV=development); production mode turns it off.',
    });
  }
  await field.evaluate((input, key) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, key);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, h.masterKey(this));
  await page.getByRole('button', { name: 'Go', exact: true }).click();
  try {
    await page.getByRole('button', { name: /Select an index|\d+$/ }).first().waitFor({ timeout: h.WAIT.element });
    await page.waitForFunction(() => !document.querySelector('[aria-label=ask-for-api-key]') || !document.querySelector('[aria-label=ask-for-api-key]').offsetParent, null, { timeout: h.WAIT.element });
  } catch (e) {
    throw h.failure(page, 'The search engine\'s dashboard did not take the master key.', { hint: 'Check worldParameters.meilisearch.masterKey (MEILISEARCH_MASTER_KEY): the key the server was started with.' });
  }
  await page.waitForTimeout(500);
  h.allowErrors(this, since, BEFORE_THE_KEY, 'before the key');
});

/**
 * Choose an index in the dashboard's index list; the dashboard then searches it. Its 400 for a search of no index,
 * logged since the dashboard opened, is allowed here only.
 *
 * Example #1: When I choose the index "books" in the search engine's dashboard
 * Example #2: When we choose the index "webship-books" in the search engine's dashboard
 * Example #3: And I choose the index "movies" in the search engine's dashboard
 * Example #4: Given I choose the index "books" in the search engine's dashboard
 * Example #5: And we choose the index "products" in the search engine's dashboard
 *
 */
When(/^(?:I|we) choose the index "([^"]+)" in the search engine's dashboard$/, async function (uid) {
  const page = this.page;
  const since = this.meiliDashboardSince || 0;
  await page.getByRole('button', { name: /Select an index|\S+\s*\d+$/ }).first().click();
  const option = page.getByText(new RegExp(`^\\s*${uid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`)).first();
  if (!(await option.isVisible({ timeout: 0 }).catch(() => false)) && !(await option.waitFor({ timeout: h.WAIT.element }).then(() => true, () => false))) {
    throw h.failure(page, `The search engine's dashboard lists no index "${uid}".`, { hint: 'Make it first: Given the search engine has the index "…" with the documents of "…"' });
  }
  await option.click();
  await page.waitForTimeout(800);
  h.allowErrors(this, since, BEFORE_THE_INDEX, 'before the index');
});

/**
 * Type a search in the dashboard's search box, and wait for its answer.
 *
 * Example #1: When I search the search engine's dashboard for "lighthous"
 * Example #2: When we search the search engine's dashboard for "garden"
 * Example #3: And I search the search engine's dashboard for "zzzqqxx"
 * Example #4: Given I search the search engine's dashboard for "harbour"
 * Example #5: And we search the search engine's dashboard for "archive"
 *
 */
When(/^(?:I|we) search the search engine's dashboard for "([^"]*)"$/, async function (q) {
  const page = this.page;
  const box = page.getByPlaceholder('Search something');
  await box.fill(q);
  await page.waitForResponse((r) => /\/multi-search/.test(r.url()) && r.request().method() === 'POST', { timeout: h.WAIT.element }).catch(() => {});
  await page.waitForTimeout(500);
});

/**
 * The dashboard shows a hit with a title (or any field's value, as a whole).
 *
 * Example #1: Then the search engine's dashboard should show the hit "The Winter Lighthouse"
 * Example #2: And the search engine's dashboard should show the hit "The Quiet Garden"
 * Example #3: Then the search engine's dashboard should show the hit "The Copper Harbour"
 * Example #4: And the search engine's dashboard should show the hit "The Paper Archive"
 * Example #5: * the search engine's dashboard should show the hit "The Open Lighthouse"
 *
 */
Then(/^the search engine's dashboard should show the hit "([^"]+)"$/, async function (value) {
  const page = this.page;
  const hit = page.getByText(value, { exact: true }).first();
  if (!(await hit.waitFor({ timeout: h.WAIT.element }).then(() => true, () => false))) {
    const texts = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200);
    throw h.failure(page, `The search engine's dashboard shows no hit "${value}": ${texts}…`, { hint: 'Choose the index first, then search: When I choose the index "…" in the search engine\'s dashboard' });
  }
});

/**
 * The dashboard says its search found nothing.
 *
 * Example #1: Then the search engine's dashboard should show no results
 * Example #2: And the search engine's dashboard should show no results
 * Example #3: Then the search engine's dashboard should show no results
 * Example #4: And the search engine's dashboard should show no results
 * Example #5: * the search engine's dashboard should show no results
 *
 */
Then(/^the search engine's dashboard should show no results$/, async function () {
  const page = this.page;
  if (!(await page.getByText(NO_RESULTS).first().waitFor({ timeout: h.WAIT.element }).then(() => true, () => false))) {
    throw h.failure(page, `The search engine's dashboard does not say it found nothing ("${NO_RESULTS}").`, { hint: 'Search for a text no document has.' });
  }
});

/**
 * Every request the page sent in the scenario went to the search engine's own address: nothing to another site (its
 * links to a cloud service, a data export and a newsletter are never followed).
 *
 * Example #1: Then the search engine's dashboard should have sent no request outside its address
 * Example #2: And the search engine's dashboard should have sent no request outside its address
 * Example #3: Then the search engine's dashboard should have sent no request outside its address
 * Example #4: And the search engine's dashboard should have sent no request outside its address
 * Example #5: * the search engine's dashboard should have sent no request outside its address
 *
 */
Then(/^the search engine's dashboard should have sent no request outside its address$/, async function () {
  const origin = new URL(h.base(this)).origin;
  const outside = (this.meiliRequests || []).filter((u) => /^https?:/.test(u) && new URL(u).origin !== origin);
  if (outside.length) {
    throw h.failure(this.page, `The search engine's dashboard sent ${outside.length} request(s) outside ${origin}: ${[...new Set(outside.map((u) => new URL(u).origin))].join(', ')}.`, {
      hint: 'A search is answered by the search engine itself; a request elsewhere is a link or an asset of another site.',
    });
  }
});
