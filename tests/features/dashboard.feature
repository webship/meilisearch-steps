# The search engine's own dashboard: opened with the master key, an index chosen, searched with a typo and for nothing,
# and no request sent to another site.
Feature: The search engine's dashboard
  A person searches an index in the search engine's own dashboard.

  Background:
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"

  Scenario: Searched in the dashboard
    Given I am on the search engine's dashboard with the master key
    When I choose the index "webship-books" in the search engine's dashboard
    And I search the search engine's dashboard for "lighthous"
    Then the search engine's dashboard should show the hit "The Winter Lighthouse"
    When I search the search engine's dashboard for "zzzqqxx"
    Then the search engine's dashboard should show no results
    And the search engine's dashboard should have sent no request outside its address
