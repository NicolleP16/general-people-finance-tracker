# Black-box tests

Functional tests of the REST API with Postman. They send requests and check the responses, without looking at the code. The cases come from the acceptance criteria of the user stories and use three techniques:

- **Equivalence classes:** one case for each group of inputs that should behave the same, such as a right and a wrong password.
- **Boundary values:** the last rejected value and the first accepted one, such as an amount of 0 and 0.01.
- **State transitions:** what can be done with a transaction before and after it is voided.

## Results

Run on December 14, 2026 with Newman, the command-line version of Postman, and an empty local PostgreSQL database.

| Version | Cases | Passed | Failed |
| --- | ---: | ---: | ---: |
| `main` before pull request #17 (`a4ac49e`) | 91 | 64 | 27 |
| `main` after pull request #17 (`e8f2efa`) | 91 | 88 | 3 |
| With the category and sign-up fixes (`80bd3e2`) | 91 | 91 | 0 |

Pull request #17 added budgets and the CSV export and fixed four defects. A later fix closed the other three, and now every case passes.

## Defects found

| Defect | Story | Expected | Obtained | Status |
| --- | --- | --- | --- | --- |
| DEF-01 · A transaction accepts another user's category | HU-02 | 400 | 201 | Fixed, checked by BB-29 |
| DEF-02 · A new account has no default categories | HU-01 | Default categories | Empty list | Fixed, checked by BB-10 |
| DEF-03 · An invalid date or category filter breaks the list | HU-04 | 400 | 500 | Fixed in #17 |
| DEF-04 · Editing can leave an expense in an income category | HU-03 | 400 | 200 | Fixed, checked by BB-33 |
| DEF-05 · A repeated category name breaks the request | HU-09 | 400 | 500 | Fixed in #17 |
| DEF-06 · Deleting a category in use breaks the request | HU-09 | 409 | 500 | Fixed in #17 |
| DEF-07 · Budgets cannot be created | HU-05 | 201 | 404 | Fixed in #17 |

## How to run the tests

The tests create users and transactions. **Use a local database, never the shared Supabase one.** From the repository root, these commands start an empty database and the API on port 8000:

```sh
docker network create gpft-test
docker run -d --name gpft-test-db --network gpft-test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=gpft postgres:17
docker build -t gpft-test-api backend
docker run -d --name gpft-test-api --network gpft-test -p 8000:8000 \
  -e DB_NAME=gpft -e DB_USER=postgres -e DB_PASSWORD=test -e DB_HOST=gpft-test-db \
  -e SECRET_KEY=local-testing-key-that-is-not-a-secret gpft-test-api
docker exec gpft-test-api python manage.py migrate
```

**With Postman:** import [`black-box.postman_collection.json`](black-box.postman_collection.json), open the collection and select **Run**. Keep the order of the folders, because Setup creates the users.

**With Newman:**

```sh
npx newman@6 run tests/postman/black-box.postman_collection.json
```

To test another address, add `--env-var baseUrl=http://<host>:<port>`.

When you finish, remove the test environment:

```sh
docker rm -f gpft-test-api gpft-test-db
docker network rm gpft-test
```

## Test cases

The result column is for the last version of the table above. Every case also checks the error field or the returned data when it applies; the details are in the **Tests** tab of each request.

### HU-01 Sign up and log in

Equivalence classes: new or repeated email, valid or invalid email, right or wrong credentials, with or without a token. Boundary: the password needs at least 8 characters.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-01 | Register with an 8-character password (boundary) | 201 | Pass |
| BB-02 | Reject a 7-character password (boundary) | 400 | Pass |
| BB-03 | Reject an email that is already registered | 400 | Pass |
| BB-04 | Reject an email without @ | 400 | Pass |
| BB-05 | Log in with the right credentials | 200 | Pass |
| BB-06 | Reject a wrong password | 401 | Pass |
| BB-07 | Reject an unknown email with the same message | 401 | Pass |
| BB-08 | Reject a protected route without a token | 401 | Pass |
| BB-09 | Reject a protected route with an invalid token | 401 | Pass |
| BB-10 | A new account has the 9 default categories | 200 | Pass |

### HU-02 Record a transaction

Boundaries: amount 0 / 0.01, 2 decimals and 12 digits; description of 255 / 256 characters; date today / tomorrow.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-11 | Record an expense of 45,000 dated today | 201 | Pass |
| BB-12 | The new transaction appears in the list | 200 | Pass |
| BB-13 | Another user does not see it | 200 | Pass |
| BB-14 | Reject amount 0 (boundary) | 400 | Pass |
| BB-15 | Reject amount -0.01 (boundary) | 400 | Pass |
| BB-16 | Accept amount 0.01 (boundary) | 201 | Pass |
| BB-17 | Reject an amount with 3 decimals | 400 | Pass |
| BB-18 | Accept amount 9999999999.99, the largest one (boundary) | 201 | Pass |
| BB-19 | Reject amount 10000000000.00, one digit too many (boundary) | 400 | Pass |
| BB-20 | Reject an amount that is not a number | 400 | Pass |
| BB-21 | Reject a date after today (boundary) | 400 | Pass |
| BB-22 | Reject a date with the wrong format | 400 | Pass |
| BB-23 | Reject a date that does not exist | 400 | Pass |
| BB-24 | Reject a transaction without a type | 400 | Pass |
| BB-25 | Reject a transaction without a category | 400 | Pass |
| BB-26 | Reject an income in an expense category | 400 | Pass |
| BB-27 | Accept a 255-character description (boundary) | 201 | Pass |
| BB-28 | Reject a 256-character description (boundary) | 400 | Pass |
| BB-29 | Reject another user's category | 400 | Pass |

### HU-03 Edit or void a transaction

Uses the transaction created in BB-11. State transitions: an active transaction can be edited or voided; a voided one cannot be used again.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-30 | Edit the amount | 200 | Pass |
| BB-31 | Reject a negative amount when editing | 400 | Pass |
| BB-32 | Move the expense to another category | 200 | Pass |
| BB-33 | Reject moving the expense to an income category | 400 | Pass |
| BB-34 | Another user cannot edit it | 404 | Pass |
| BB-35 | Another user cannot void it | 404 | Pass |
| BB-36 | The rejected changes were not saved | 200 | Pass |
| BB-37 | Void the transaction | 204 | Pass |
| BB-38 | A voided transaction leaves the list | 200 | Pass |
| BB-39 | A voided transaction cannot be edited | 404 | Pass |
| BB-40 | A voided transaction cannot be voided again | 404 | Pass |

### HU-04 List and filter transactions

BB-41 first records 22 transactions for user L: four around the limits of October 2026 and eighteen in August. Boundary: both ends of the date range are included.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-41 | First page: 20 of 22, newest first | 200 | Pass |
| BB-42 | Second page: the remaining 2 | 200 | Pass |
| BB-43 | The date range includes both limits (boundary) | 200 | Pass |
| BB-44 | Filter by category | 200 | Pass |
| BB-45 | Filters without results return an empty list | 200 | Pass |
| BB-46 | Reject an inverted date range | 400 | Pass |
| BB-47 | Reject an invalid start date | 400 | Pass |
| BB-48 | Reject an end date that does not exist | 400 | Pass |
| BB-49 | Reject a category filter that is not a number | 400 | Pass |

### HU-05 Set a monthly budget

Boundaries: amount 0 / 0.01 and month 0 / 1 / 12 / 13. Equivalence classes: own expense category, income category and another user's category.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-50 | Create a budget of 100,000 for November | 201 | Pass |
| BB-51 | The budget appears in its month | 200 | Pass |
| BB-52 | Reject a second budget for the same category and month | 400 | Pass |
| BB-53 | Reject a budget of 0 (boundary) | 400 | Pass |
| BB-54 | Accept a budget of 0.01 (boundary) | 201 | Pass |
| BB-55 | Reject month 0 (boundary) | 400 | Pass |
| BB-56 | Accept month 1 (boundary) | 201 | Pass |
| BB-57 | Accept month 12 (boundary) | 201 | Pass |
| BB-58 | Reject month 13 (boundary) | 400 | Pass |
| BB-59 | Reject an income category | 400 | Pass |
| BB-60 | Reject another user's category | 400 | Pass |
| BB-61 | Another user cannot edit the budget | 404 | Pass |

### HU-06 Alert when the budget is exceeded

Boundary values on the budget of 100,000 of user B: the same expense changes to 79,990, 80,000, 99,990 and 100,000.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-62 | Spending 79,990 of 100,000 is ok (boundary) | 201 | Pass |
| BB-63 | Spending 80,000 is a warning (boundary) | 200 | Pass |
| BB-64 | Spending 99,990 is still a warning (boundary) | 200 | Pass |
| BB-65 | Spending 100,000 exceeds the budget (boundary) | 200 | Pass |
| BB-66 | Voiding the expense clears the alert | 204 | Pass |

### HU-07 Monthly balance report

BB-67 first records the example of the story for user R: income of 2,000,000 and expenses of 1,500,000 in November 2026, plus an October expense that must not be counted in November.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-67 | The balance is income minus expenses | 200 | Pass |
| BB-68 | Another month has its own totals and a negative balance | 200 | Pass |
| BB-69 | A month without transactions returns zeros | 200 | Pass |
| BB-70 | Reject month 0 (boundary) | 400 | Pass |
| BB-71 | Accept month 1 (boundary) | 200 | Pass |
| BB-72 | Accept month 12 (boundary) | 200 | Pass |
| BB-73 | Reject month 13 (boundary) | 400 | Pass |
| BB-74 | Reject year 1999 (boundary) | 400 | Pass |
| BB-75 | Accept year 2000 (boundary) | 200 | Pass |
| BB-76 | Accept year 2100 (boundary) | 200 | Pass |
| BB-77 | Reject year 2101 (boundary) | 400 | Pass |

### HU-08 Spending by category chart

Reads the November 2026 data of user R.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-78 | Totals and percentages, largest first, without income | 200 | Pass |
| BB-79 | A month without expenses returns an empty list | 200 | Pass |

### HU-09 Manage my categories

Equivalence classes: new or repeated name, unused or used category, own or another user's category.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-80 | Create a category | 201 | Pass |
| BB-81 | Another user does not see it | 200 | Pass |
| BB-82 | Reject a repeated name | 400 | Pass |
| BB-83 | Rename it | 200 | Pass |
| BB-84 | Another user cannot rename it | 404 | Pass |
| BB-85 | Delete an unused category | 204 | Pass |
| BB-86 | Reject deleting a category in use | 409 | Pass |
| BB-87 | The category in use is kept | 200 | Pass |

### HU-10 Export transactions

Uses the transactions of user L.

| Case | What it checks | Expected status | Result |
| --- | --- | --- | --- |
| BB-88 | Export every transaction, not only one page | 200 | Pass |
| BB-89 | The export follows the category and date filters | 200 | Pass |
| BB-90 | Without transactions, only the headers | 200 | Pass |
| BB-91 | Reject an export without a token | 401 | Pass |

## Limits

- A voided transaction cannot be told apart from a deleted one through the API. HU-03 asks to keep it in the database as voided, but today it is deleted; these tests cannot detect that.
- The tests cover the API, not the screens.
