# Keys: refused without one, a key limited to searching one index, refused outside its rights; the server's health and
# version. Every key a scenario makes is deleted at its end.
Feature: Keys and the server
  Every request needs a key; a key with limited rights is refused outside them.

  Scenario: No key, no data
    When I send the search engine "GET /indexes" without a key
    Then the search engine should answer 401 "missing_authorization_header"
    And the search engine should be available

  Scenario: A key that may only search one index
    Given the search engine has the index "webship-books" with the documents of "demo/books.json"
    And the search engine has a key "reader" that may only "search" on "webship-books"
    When I send the search engine "POST /indexes/webship-books/search" with the key "reader" and the body "{\"q\": \"garden\"}"
    Then the search engine should answer 200
    When I send the search engine "DELETE /indexes/webship-books" with the key "reader"
    Then the search engine should answer 403 "invalid_api_key"
    When I send the search engine "GET /stats" with the master key
    Then the search engine should answer 200

  @line-1-59
  Scenario: The line's version
    Then the search engine's version should be "1.59"

  @line-1-55
  Scenario: The line's version
    Then the search engine's version should be "1.55"
