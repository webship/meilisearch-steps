# Indexes and searches through the API: our own 50 books (demo/books.json), indexed, searched with a filter, a sort and
# facets, highlighted, and deleted. What a scenario indexes, it deletes.
Feature: Indexes and searches
  Documents are indexed, searched with typos, filters, sorts and facets, and the index is deleted.

  Background:
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"

  Scenario: Fifty books, found with a typo and highlighted
    Then the search engine should have the index "webship-books" with 50 documents
    When I search the search engine's index "webship-books" for "lighthous"
    Then the search engine should find "The Winter Lighthouse" in its "title"
    When I search the search engine's index "webship-books" for "lighthouse"
    Then the search engine should find 4 documents
    And the search engine should highlight "Lighthouse" in its "title"
    When I search the search engine's index "webship-books" for "zzzqqxx"
    Then the search engine should find nothing

  Scenario: Filtered, sorted and counted by facets
    Given the search engine's index "webship-books" has the filterable attributes "genre, year"
    And the search engine's index "webship-books" has the sortable attributes "year, rating"
    When I search the search engine's index "webship-books" for "lighthouse" filtered by "genre = mystery"
    Then the search engine should find 1 document
    And the search engine should find "The Winter Lighthouse" in its "title"
    When I search the search engine's index "webship-books" for "" sorted by "year:desc"
    Then the search engine should find 50 documents
    And the search engine's first hit should have "2025" in its "year"
    When I search the search engine's index "webship-books" for "" with the facets "genre"
    Then the search engine's facet "genre" should count 6 for "mystery"

  Scenario: Synonyms
    Given the search engine's index "webship-books" has the synonyms "beacon" for "lighthouse"
    When I search the search engine's index "webship-books" for "beacon"
    Then the search engine should find "The Winter Lighthouse" in its "title"

  Scenario: An index deleted
    When I delete the index "webship-books" from the search engine
    Then the search engine should not have the index "webship-books"
