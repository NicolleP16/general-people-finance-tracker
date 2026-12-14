# End-to-end tests

Black-box tests with Selenium and pytest. They open the application in Chrome and use it as a person does: they fill in forms, select buttons and read the screen. The cases are the Gherkin scenarios of the user stories.

## Run the tests

You need Docker with Compose 2.24.4 or later, Python 3.12 or later and Chrome. If Chrome is missing, Selenium downloads it. Run these commands from the repository root:

```sh
docker compose -p gpft-e2e -f docker-compose.yml -f e2e/docker-compose.e2e.yml up -d --build --wait
python -m venv .venv
.venv/bin/pip install -r e2e/requirements.txt
.venv/bin/pytest e2e
docker compose -p gpft-e2e -f docker-compose.yml -f e2e/docker-compose.e2e.yml down
```

On Windows, use `.venv\Scripts\pip` and `.venv\Scripts\pytest`.

The tests use a temporary PostgreSQL database that disappears with `down`. They ignore the connection in `backend/.env`, so **they never touch the shared Supabase database**. The application runs on port 8090, next to your normal environment.

| Variable | Use | Default |
| --- | --- | --- |
| `E2E_HEADLESS` | Set it to `0` to watch the browser | `1` |
| `E2E_PORT` | Port of the application, for Compose | `8090` |
| `E2E_BASE_URL` | Address that the tests open. Change it if you change the port | `http://localhost:8090` |

`requirements.txt` locks every package with its hash. To update one, change `requirements.in` and run the command at the top of `requirements.txt`.

When a test fails, its screenshot is saved in `e2e/screenshots/`.

## What they cover

| Story | Scenarios |
| --- | --- |
| HU-01 Sign up and log in | Successful sign-up with the default categories, repeated email, 7-character password, successful login, wrong email or password, pages without a session |
| HU-02 Record a transaction | Expense recorded, amount of 0 or less, missing category, future date |
| HU-03 Edit or void a transaction | Change the amount, change the category, void after confirming, cancel the void |
| HU-07 Monthly balance report | Balance of the month, change of month, negative balance in red, month without transactions |

Each test creates its own user. Steps that are not part of the scenario, such as the earlier transactions of a month, are prepared through the API.

## In the pipeline

The `e2e` job runs on every pull request and on `main`. The images are published only if it passes. If it fails, the job shows the container logs and saves the screenshots as the `e2e-screenshots` artifact.

## Differences from the stories

The tests check what the application does today. These points are different in the stories:

- **HU-01:** signing up or logging in opens Transactions, not Summary.
- **HU-02:** an invalid amount disables the Save button without showing a message, and the browser shows its own message for a future date.
- **HU-03:** voiding deletes the transaction instead of keeping it as voided. The tests only check that it leaves the list and the totals.
