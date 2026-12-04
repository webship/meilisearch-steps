'use strict';

// Indexes: made with the documents of a JSON file (deleted at the scenario's end), deleted, read, and their settings;
// and searches through the REST API: hits, filters, sort, facets and highlighting. Every write is a task of the search
// engine, waited for before anything is read.

const fs = require('fs');
const path = require('path');
const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./meilisearch-support');

/**
 * The search engine has an index with the documents of a JSON file (an array of documents, its path from the project's
 * root), made afresh and waited for; it is deleted at the scenario's end.
 *
 * Example #1: Given the search engine has the index "books" with the documents of "demo/books.json"
 * Example #2: And the search engine has the index "webship-books" with the documents of "demo/books.json"
 * Example #3: Given the search engine has the index "movies" with the documents of "tests/data/movies.json"
 * Example #4: And the search engine has the index "products" with the documents of "fixtures/products.json"
 * Example #5: * the search engine has the index "books" with the documents of "demo/books.json"
 *
 */
Given(/^the search engine has the index "([^"]+)" with the documents of "([^"]+)"$/, async function (uid, file) {
  const where = path.resolve(process.cwd(), file);
  if (!fs.existsSync(where)) {
    throw h.friendly({ message: `There is no file ${file} (from ${process.cwd()}).`, hint: 'Name a JSON file of documents (an array), its path from the project\'s root.' });
  }
  let docs;
  try { docs = JSON.parse(fs.readFileSync(where, 'utf8')); } catch (e) { throw h.friendly({ message: `${file} is not JSON: ${e.message}`, hint: 'The file is an array of documents.' }); }
  if ((await h.api(this, 'GET', `/indexes/${encodeURIComponent(uid)}`)).status === 200) {
    await h.waitTask(this, await h.api(this, 'DELETE', `/indexes/${encodeURIComponent(uid)}`), `deleting the index ${uid}`);
  }
  this.meiliIndexes.add(uid);
  await h.waitTask(this, await h.api(this, 'POST', `/indexes/${encodeURIComponent(uid)}/documents`, { body: docs }), `adding ${docs.length} documents to ${uid}`);
});

/**
 * Delete an index, and wait for its task.
 *
 * Example #1: When I delete the index "books" from the search engine
 * Example #2: When we delete the index "webship-books" from the search engine
 * Example #3: And I delete the index "movies" from the search engine
 * Example #4: Given I delete the index "products" from the search engine
 * Example #5: And we delete the index "books" from the search engine
 *
 */
When(/^(?:I|we) delete the index "([^"]+)" from the search engine$/, async function (uid) {
  if ((await h.api(this, 'GET', `/indexes/${encodeURIComponent(uid)}`)).status !== 200) {
    throw h.failure(this.page, `The search engine has no index "${uid}" to delete.`, { hint: 'Make it first: Given the search engine has the index "…" with the documents of "…"' });
  }
  await h.waitTask(this, await h.api(this, 'DELETE', `/indexes/${encodeURIComponent(uid)}`), `deleting the index ${uid}`);
});

/**
 * The search engine has an index, with so many documents when said, or has not.
 *
 * Example #1: Then the search engine should have the index "books"
 * Example #2: Then the search engine should have the index "books" with 50 documents
 * Example #3: Then the search engine should not have the index "books"
 * Example #4: And the search engine should have the index "movies" with 12 documents
 * Example #5: * the search engine should not have the index "products"
 *
 */
Then(/^the search engine should (not )?have the index "([^"]+)"(?: with (\d+) documents)?$/, async function (not, uid, count) {
  const a = await h.api(this, 'GET', `/indexes/${encodeURIComponent(uid)}/stats`);
  if (not) {
    if (a.status !== 404) throw h.failure(this.page, `The search engine still has the index "${uid}".`, { hint: 'Delete it first: When I delete the index "…" from the search engine' });
    return;
  }
  if (a.status !== 200) throw h.failure(this.page, `The search engine has no index "${uid}" (it answered ${a.status}).`, { hint: 'Make it first: Given the search engine has the index "…" with the documents of "…"' });
  if (count !== undefined && count !== null && a.body.numberOfDocuments !== Number(count)) {
    throw h.failure(this.page, `The search engine's index "${uid}" has ${a.body.numberOfDocuments} documents, not ${count}.`, { hint: 'A write is a task: the step that made it waited for it.' });
  }
});

/**
 * An index's filterable, sortable or searchable attributes, set and waited for.
 *
 * Example #1: Given the search engine's index "books" has the filterable attributes "genre, year"
 * Example #2: And the search engine's index "books" has the sortable attributes "year, rating"
 * Example #3: Given the search engine's index "books" has the searchable attributes "title, blurb"
 * Example #4: And the search engine's index "movies" has the filterable attributes "genre"
 * Example #5: * the search engine's index "books" has the sortable attributes "pages"
 *
 */
Given(/^the search engine's index "([^"]+)" has the (filterable|sortable|searchable) attributes "([^"]+)"$/, async function (uid, kind, attrs) {
  const key = `${kind}Attributes`;
  await h.waitTask(this, await h.api(this, 'PATCH', `/indexes/${encodeURIComponent(uid)}/settings`, { body: { [key]: h.list(attrs) } }), `setting the ${kind} attributes of ${uid}`);
});

/**
 * An index's synonyms: a word and the words it stands for (both ways when they say each other), set and waited for.
 *
 * Example #1: Given the search engine's index "books" has the synonyms "tale" for "story, fable"
 * Example #2: And the search engine's index "books" has the synonyms "lantern" for "lamp"
 * Example #3: Given the search engine's index "movies" has the synonyms "film" for "movie"
 * Example #4: And the search engine's index "books" has the synonyms "harbour" for "harbor, port"
 * Example #5: * the search engine's index "books" has the synonyms "kitchen" for "cookery"
 *
 */
Given(/^the search engine's index "([^"]+)" has the synonyms "([^"]+)" for "([^"]+)"$/, async function (uid, word, words) {
  await h.waitTask(this, await h.api(this, 'PATCH', `/indexes/${encodeURIComponent(uid)}/settings`, { body: { synonyms: { [word]: h.list(words) } } }), `setting the synonyms of ${uid}`);
});

/**
 * Search an index through the REST API: a query, with a filter, a sort and facets when said; every attribute
 * highlighted. The answer is read by the next steps.
 *
 * Example #1: When I search the search engine's index "books" for "lighthouse"
 * Example #2: When I search the search engine's index "books" for "harbour" filtered by "genre = mystery"
 * Example #3: And I search the search engine's index "books" for "" sorted by "year:desc"
 * Example #4: When I search the search engine's index "books" for "" with the facets "genre"
 * Example #5: When we search the search engine's index "books" for "garden" filtered by "year > 2000" sorted by "rating:desc"
 *
 */
When(/^(?:I|we) search the search engine's index "([^"]+)" for "([^"]*)"(?: filtered by "([^"]+)")?(?: sorted by "([^"]+)")?(?: with the facets "([^"]+)")?$/, async function (uid, q, filter, sort, facets) {
  const body = { q, attributesToHighlight: ['*'], limit: 100 };
  if (filter) body.filter = filter;
  if (sort) body.sort = h.list(sort);
  if (facets) body.facets = h.list(facets);
  const a = await h.api(this, 'POST', `/indexes/${encodeURIComponent(uid)}/search`, { body });
  if (a.status !== 200) {
    throw h.failure(this.page, `The search engine refused the search of "${uid}": ${a.status} ${(a.body && a.body.message) || ''}`, {
      hint: 'A filter or a sort names attributes the index has as filterable or sortable: Given the search engine\'s index "…" has the filterable attributes "…"',
    });
  }
  this.meiliSearch = a.body;
});

function searched(world) {
  if (!world.meiliSearch) {
    throw h.friendly({ message: 'No search of the search engine was made in this scenario.', hint: 'Search first: When I search the search engine\'s index "books" for "…"' });
  }
  return world.meiliSearch;
}

/**
 * The last search found a document whose field has a value (as a whole), or found nothing, or so many documents.
 *
 * Example #1: Then the search engine should find "The Winter Lighthouse" in its "title"
 * Example #2: Then the search engine should find nothing
 * Example #3: Then the search engine should find 4 documents
 * Example #4: And the search engine should find "mystery" in its "genre"
 * Example #5: * the search engine should find 50 documents
 *
 */
Then(/^the search engine should find (?:"([^"]+)" in its "([^"]+)"|nothing|(\d+) documents?)$/, async function (value, field, count) {
  const s = searched(this);
  const hits = s.hits || [];
  const total = s.estimatedTotalHits !== undefined ? s.estimatedTotalHits : s.totalHits;
  if (value !== undefined && value !== null) {
    if (!hits.some((d) => String(d[field]) === value)) {
      throw h.failure(this.page, `The search engine did not find "${value}" in "${field}": it found ${hits.slice(0, 5).map((d) => `"${d[field]}"`).join(', ') || 'nothing'}.`, { hint: 'A search is typo-tolerant but reads only the searchable attributes; check the query and the filter.' });
    }
    return;
  }
  const want = count !== undefined && count !== null ? Number(count) : 0;
  if (total !== want) {
    throw h.failure(this.page, `The search engine found ${total} documents, not ${want === 0 ? 'none' : want}.`, { hint: 'estimatedTotalHits counts every document the query and filter match.' });
  }
});

/**
 * The first hit of the last search, by a field's value in order: the sort read from the hits.
 *
 * Example #1: Then the search engine's first hit should have "2026" in its "year"
 * Example #2: And the search engine's first hit should have "5" in its "rating"
 * Example #3: Then the search engine's first hit should have "The Winter Lighthouse" in its "title"
 * Example #4: And the search engine's first hit should have "mystery" in its "genre"
 * Example #5: * the search engine's first hit should have "1990" in its "year"
 *
 */
Then(/^the search engine's first hit should have "([^"]+)" in its "([^"]+)"$/, async function (value, field) {
  const first = (searched(this).hits || [])[0];
  if (!first || String(first[field]) !== value) {
    throw h.failure(this.page, `The search engine's first hit has ${first ? `"${first[field]}"` : 'nothing'} in "${field}", not "${value}".`, { hint: 'A sort names a sortable attribute and a direction: sorted by "year:desc".' });
  }
});

/**
 * The facets of the last search count so many documents for a value.
 *
 * Example #1: Then the search engine's facet "genre" should count 7 for "mystery"
 * Example #2: And the search engine's facet "genre" should count 3 for "poetry"
 * Example #3: Then the search engine's facet "year" should count 2 for "2001"
 * Example #4: And the search engine's facet "genre" should count 0 for "opera"
 * Example #5: * the search engine's facet "genre" should count 5 for "travel"
 *
 */
Then(/^the search engine's facet "([^"]+)" should count (\d+) for "([^"]+)"$/, async function (facet, count, value) {
  const dist = (searched(this).facetDistribution || {})[facet];
  if (!dist) throw h.failure(this.page, `The last search counted no facet "${facet}".`, { hint: 'Ask for it: When I search the search engine\'s index "…" for "" with the facets "…"; the attribute must be filterable.' });
  const got = dist[value] || 0;
  if (got !== Number(count)) throw h.failure(this.page, `The search engine's facet "${facet}" counts ${got} for "${value}", not ${count}.`, { hint: 'A facet counts the documents the query and the filter match.' });
});

/**
 * The last search highlighted a text in a field of a hit (<em>…</em> in its _formatted copy).
 *
 * Example #1: Then the search engine should highlight "Lighthouse" in its "title"
 * Example #2: And the search engine should highlight "garden" in its "blurb"
 * Example #3: Then the search engine should highlight "Harbour" in its "title"
 * Example #4: And the search engine should highlight "mystery" in its "genre"
 * Example #5: * the search engine should highlight "Archive" in its "title"
 *
 */
Then(/^the search engine should highlight "([^"]+)" in its "([^"]+)"$/, async function (text, field) {
  const hits = searched(this).hits || [];
  const mark = `<em>${text}</em>`;
  if (!hits.some((d) => d._formatted && String(d._formatted[field] || '').includes(mark))) {
    throw h.failure(this.page, `The search engine did not highlight "${text}" in "${field}".`, { hint: 'A highlight wraps the matched words of the query in <em>; the text is the word as the document has it.' });
  }
});
