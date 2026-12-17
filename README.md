# meilisearch-steps

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/meilisearch-steps) · [GitHub](https://github.com/webship/meilisearch-steps) · [Issues](https://github.com/webship/meilisearch-steps/issues) · [Releases](https://github.com/webship/meilisearch-steps/releases) · [Docs](https://webship.co/docs/webship-js/2.0.x/meilisearch-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

<p align="center"><img src="https://raw.githubusercontent.com/webship/meilisearch-steps/2.0.x/assets/logo.svg" alt="Meilisearch logo" width="96"></p>

Cucumber step definitions for the Meilisearch search engine, for [webship-js](https://webship.co/docs/webship-js/2.0.x),
a BDD browser automation harness built on Playwright and Cucumber-js.

A search engine is used two ways: through its REST API, where every write is a task the steps wait for, and through its
own dashboard in the browser. The steps do both, and keep every key out of their words, their messages and their
failures:

- **indexes:** made from a JSON file of documents (deleted at the scenario's end), counted, deleted; their filterable,
  sortable and searchable attributes and synonyms;
- **searches through the API:** typo-tolerant hits, filters, sorts (the first hit read), facets counted, highlighting;
- **the dashboard:** opened with the master key (handed to the page in memory, never typed in a step), an index chosen,
  a search typed, a hit shown or none, and no request sent outside the site's own address;
- **keys:** one made with limited actions and indexes (deleted at the scenario's end); a request with it, with the
  master key, or with none, and the answer's status and error code (401 without a key, 403 outside its rights);
- **the server:** its health and its version.

No step phrase names the platform: a scenario reads `Given the search engine has the index "books" with the documents
of "demo/books.json"` and `Then the search engine should answer 403 "invalid_api_key"`.

## Requirements

- Node.js 24 or newer.
- webship-js 2.0.20 or newer.
- A Meilisearch server with a master key. Meilisearch 1.59 and 1.55 are the two lines this pack is proven on. The
  dashboard steps need it in development mode (`MEILI_ENV=development`), the mode that serves the dashboard; every
  other step works in production mode too, which a public site should run in.

## Install

```bash
npm install --save-dev webship-js @webship-js/meilisearch-steps
```

List its step definitions in `cucumber.js`, after webship-js's own, and give it the master key from the environment:

```js
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/meilisearch-steps/tests/step-definitions/**/*.js',
  'tests/step-definitions/**/*.js',
],
worldParameters: {
  launchUrl: 'http://127.0.0.1:7700',
  meilisearch: {
    masterKey: process.env.MEILISEARCH_MASTER_KEY,
  },
},
```

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the [`@webship.co/workspace-meilisearch`](https://webship.co/docs/webship-workspace/1.0.x/plugins/meilisearch) plugin builds a site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-meilisearch#install).

## Quick start

```gherkin
Feature: Search
  Background:
    Given the search engine has the index "books" with the documents of "demo/books.json"

  Scenario: Found with a typo, refused without a key
    When I search the search engine's index "books" for "lighthous"
    Then the search engine should find "The Winter Lighthouse" in its "title"
    When I send the search engine "GET /indexes" without a key
    Then the search engine should answer 401 "missing_authorization_header"
```

## From nothing to a green run

```bash
git clone https://github.com/webship/meilisearch-steps && cd meilisearch-steps
npm ci && npx playwright install chromium
export MEILISEARCH_MASTER_KEY="$(openssl rand -hex 24)"
bash .github/scripts/build-demo.sh 1.59.0     # http://127.0.0.1:8750   (1.55.1: http://127.0.0.1:8751)
npx cucumber-js                               # LINE=1.55.1 for the other line
npm run test:must-fail
bash .github/scripts/remove-demo.sh 1.59.0
```

The demo is the official image of the line by its digest, capped at 512 MB, run by the image's own init, in
development mode, telemetry off (`MEILI_NO_ANALYTICS=true`), its master key from the environment, never from a command
line. It refuses to start without one. The documents are our own 50 made-up books (`demo/books.json`: titles,
authors and blurbs written for this pack).

### What the suite tests

Three features, eight scenarios: indexes and searches (fifty books, found with a typo and highlighted; filtered, sorted
and counted by facets; synonyms; an index deleted), the dashboard (searched, nothing found, no request outside the
site), and keys and the server (no key, no data; a key that may only search one index; the line's version). Eleven
must-fail scenarios check that each assertion fails when it should, with its message and a hint (one of them against an
address nothing answers); the check then scans their output and reports for any key or "Bearer".

## Users and roles

None: the sites this covers have no sign-in, so no account is needed.

## Settings

`worldParameters.meilisearch` in `cucumber.js`:

| Setting | Default | What it is |
| --- | --- | --- |
| `masterKey` | none | The server's master key, from the environment (`MEILISEARCH_MASTER_KEY`); never in a feature. |

## Steps

22 step definitions; each has five examples in its JSDoc block.

### `meilisearch-indexes.steps.js` (10)

- `Given the search engine has the index "<uid>" with the documents of "<file>"`: made afresh, its task waited for;
  deleted at the scenario's end.
- `When I delete the index "<uid>" from the search engine`
- `Then the search engine should have the index "<uid>"` (`with <n> documents`) / `should not have the index "<uid>"`
- `Given the search engine's index "<uid>" has the filterable|sortable|searchable attributes "<a, b>"`
- `Given the search engine's index "<uid>" has the synonyms "<word>" for "<w1, w2>"`
- `When I search the search engine's index "<uid>" for "<q>"` (`filtered by "<filter>"`) (`sorted by "<a:desc>"`)
  (`with the facets "<a>"`)
- `Then the search engine should find "<value>" in its "<field>"` / `should find nothing` / `should find <n> documents`
- `Then the search engine's first hit should have "<value>" in its "<field>"`
- `Then the search engine's facet "<a>" should count <n> for "<value>"`
- `Then the search engine should highlight "<text>" in its "<field>"`

### `meilisearch-dashboard.steps.js` (6)

- `Given I am on the search engine's dashboard with the master key`
- `When I choose the index "<uid>" in the search engine's dashboard`
- `When I search the search engine's dashboard for "<q>"`
- `Then the search engine's dashboard should show the hit "<value>"` / `should show no results`
- `Then the search engine's dashboard should have sent no request outside its address`

### `meilisearch-keys.steps.js` (6)

- `Given the search engine has a key "<name>" that may only "<actions>" on "<indexes>"`: deleted at the scenario's end.
- `When I send the search engine "<METHOD> <path>" with the key "<name>"` (`and the body "<json>"`)
- `When I send the search engine "<METHOD> <path>" with the master key` / `without a key`
- `Then the search engine should answer <status>` (`"<code>"`)
- `Then the search engine should be available`
- `Then the search engine's version should be "<line>"`

## Keys

The master key comes from the environment; a key a scenario makes lives in memory for that scenario and is deleted at
its end. No step shows a key: failures and messages replace any key's value with `…`. The dashboard gets the master key
in the page's memory (the dashboard keeps it there, not in the browser's storage), never typed in a step's words.

A failed request is the one place a key could slip out: Playwright's error for a request that gets no answer carries
the request's call log, its Authorization header among it. The pack catches every such error and rethrows its first
line only, with any key replaced. The must-fail run proves it: a scenario sends a request to an address nothing answers,
and the check scans every failure, the runs' output and their JSON and HTML reports for the key and for "Bearer".

## What a run leaves behind

Nothing: every index and key a scenario makes is deleted at its end, even when it fails.

## The console

The suite runs in webship-js's `fail` mode with nothing let through for the whole suite. The dashboard logs errors of
its own at two moments, and each dashboard step allows only its moment's, then counts them in the report:

- the step that opens the dashboard, before the key is in: the 401s of its first calls (`/indexes`, `/stats`,
  `/version`, `/multi-search`) and "MeilisearchApiError: The Authorization header is missing…";
- the step that chooses the index, until it is chosen: the 400 of its search of no index at `/multi-search` and
  "MeilisearchApiError: Invalid value at `.queries[0].indexUid`: `` is not a valid index uid…".

Any other browser error, or one of these at another moment, fails the scenario.

## Licence of the search engine, and its Enterprise Edition

Meilisearch is `MIT AND OpenLDAP AND BUSL-1.1`: MIT, its LMDB connector under the OpenLDAP licence, and the parts
marked "Enterprise Edition (EE)" under the Business Source License 1.1, whose use grant allows non-production use only
(testing, development, evaluation); production use of the EE features needs Meilisearch's commercial licence. This
pack only pulls the official image at the run, never redistributes it, and steps through MIT features only. It leaves
the EE parts alone and never turns them on:

- the network and sharding of several instances (the `network` experimental feature, its proxy and routes);
- S3 snapshots;
- dynamic search rules.

The official image runs none of them by default. With a master key set, `GET /experimental-features` answers every
feature off (`"network": false`, `"dynamicSearchRules": false`, …), and `GET /network` answers 400
`"code": "feature_not_enabled"` ("Using the /network route requires enabling the `network` experimental feature").

## Phrases shared with other packs

None. Every phrase says "the search engine". Checked before the release against the 71 published packs and the
Superset, Flask, Vaultwarden and Express packs: no example or feature step of this pack matches another pack's
definition, and no step of theirs matches one of this pack's.

## Findings

From the exploration and the runs on both lines:

1. **The dashboard** (mini-dashboard 0.4.2) is served at `/` in development mode only; it asks for a key and keeps it in
   memory (a reload asks again). It also offers a cloud trial, a data export to a cloud account and a newsletter; the
   steps never touch them, and the suite checks that searching sends no request outside the site.
2. **Without a key**, every route but `/health` and the dashboard's page answers 401
   `"missing_authorization_header"`.
3. **A write is a task:** documents, settings and deletions answer 202 with a `taskUid`; the steps wait for it.
4. **A dump of 1.55.1 imports into 1.59.0** (`--import-dump` on a fresh data folder: the format V6, the documents and
   the settings kept). Older to newer only; newer to older is never used.
5. **The image's own init** (tini as PID 1): run it without docker's `--init`.
6. **Measured** (512 MB cap): 34 MiB at the start, about 60 MiB with the books indexed; the suite in about 10 s.

## Testing this package

```bash
npm run test:examples   # every example of every step matches its own definition only; every feature step one
npm run test:paths      # a feature or a scenario named on the command line runs alone
npx cucumber-js --dry-run
```

CI, for each line (1.59.0 and 1.55.1), builds the demo and runs the suite twice and then the must-fail assertions.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT. The pack carries no code of Meilisearch: the demo pulls the official image at the run.

## Logo

The logo is Simple Icons' Meilisearch icon (`icons/meilisearch.svg` of simple-icons 16.39.0, CC0-1.0), in the colour
the set lists for it (`#FF5CAA`); its path is unmodified. It names the search engine the pack tests. It is not covered
by this package's licence.
