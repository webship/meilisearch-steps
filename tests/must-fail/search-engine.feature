# Each scenario fails at its last step by design. What a scenario makes (an index, a key), it deletes at its end.
@must-fail
Feature: The search engine, asserted wrong
  Each scenario asserts something about the search engine that is not true, at its last step.

  Scenario: Another count
    Fails with: The search engine's index "webship-books" has 50 documents, not 49.
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    Then the search engine should have the index "webship-books" with 49 documents

  Scenario: A document the search does not find
    Fails with: The search engine did not find "The Missing Book" in "title"
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    When I search the search engine's index "webship-books" for "lighthouse"
    Then the search engine should find "The Missing Book" in its "title"

  Scenario: A search that finds something, taken for nothing
    Fails with: The search engine found 4 documents, not none.
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    When I search the search engine's index "webship-books" for "lighthouse"
    Then the search engine should find nothing

  Scenario: Another facet count
    Fails with: The search engine's facet "genre" counts 6 for "mystery", not 7.
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    And the search engine's index "webship-books" has the filterable attributes "genre"
    When I search the search engine's index "webship-books" for "" with the facets "genre"
    Then the search engine's facet "genre" should count 7 for "mystery"

  Scenario: An index that is there, taken for gone
    Fails with: The search engine still has the index "webship-books".
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    Then the search engine should not have the index "webship-books"

  Scenario: A refusal taken for an answer
    Fails with: The search engine answered GET /indexes with 401 "missing_authorization_header", not 200.
    When I send the search engine "GET /indexes" without a key
    Then the search engine should answer 200

  Scenario: A key's right taken for more
    Fails with: The search engine answered DELETE /indexes/webship-books with 403 "invalid_api_key", not 202.
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    And the search engine has a key "reader" that may only "search" on "webship-books"
    When I send the search engine "DELETE /indexes/webship-books" with the key "reader"
    Then the search engine should answer 202

  Scenario: Another version
    Fails with: not 0.1.
    Then the search engine's version should be "0.1"

  Scenario: A hit the dashboard does not show
    Fails with: The search engine's dashboard shows no hit "The Missing Book"
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    And I am on the search engine's dashboard with the master key
    When I choose the index "webship-books" in the search engine's dashboard
    And I search the search engine's dashboard for "lighthouse"
    Then the search engine's dashboard should show the hit "The Missing Book"

  Scenario: Hits, taken for none
    Fails with: The search engine's dashboard does not say it found nothing
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    And I am on the search engine's dashboard with the master key
    When I choose the index "webship-books" in the search engine's dashboard
    And I search the search engine's dashboard for "lighthouse"
    Then the search engine's dashboard should show no results

  # Run against an address nothing answers (tests/check-must-fail.js): the request fails before any answer, and its
  # failure says so in one line, no key in it.
  @unreachable
  Scenario: A search engine that does not answer
    Fails with: The search engine did not answer GET /indexes
    When I send the search engine "GET /indexes" with the master key
