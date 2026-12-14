# General People Finance Tracker

Web application for managing personal finances.

## Technology stack

- Backend: Python + Django
- Frontend: React + Tailwind CSS
- Database: Supabase
- Containers: Docker + Docker Compose
- Backend testing: pytest
- Frontend testing: Vitest
- End-to-end testing: Selenium
- CI/CD: GitHub Actions
- Code quality: SonarCloud

## Project structure

- `backend/`: API and business logic.
- `frontend/`: user interface.
- `infrastructure/`: infrastructure configuration.
- `docs/`: technical documentation.
- `e2e/`: end-to-end tests with Selenium. See [how to run them](e2e/README.md).
- `.github/workflows/`: automation pipelines.

## MVP features

- Account registration and sign-in.
- Create, edit, and delete transactions.
- Classify income and expenses.
- Set monthly budgets by category.
- Receive budget alerts.
- View financial reports.
- Manage categories.

## Run locally with Docker Compose

You need Docker Desktop (or Docker Engine with Compose), ports **5173** and **8000** available, and a **development PostgreSQL database**. Compose runs Django and React; it does not create the database. You do not need Python, Node.js, or Kubernetes on your machine for this setup.

### 1. Configure the database connection

From the directory containing [`docker-compose.yml`](docker-compose.yml), create `backend/.env` if it does not already exist. For Supabase, open your project's **Connect** panel and use the PostgreSQL connection details, not an API key. The backend container must be able to reach the host. If the direct connection requires IPv6 and your network only supports IPv4, use the **Session pooler** host and username from the same panel.

```dotenv
DB_NAME=postgres
DB_USER=<database username>
DB_PASSWORD="<database password>"
DB_HOST=<database hostname>
DB_PORT=5432
SECRET_KEY=<your private random Django key>
DEBUG=True
```

Replace the placeholders and use the port shown for your connection. If PostgreSQL runs on your own machine with Docker Desktop, use `host.docker.internal` as `DB_HOST`: `localhost` inside the backend container refers to the container itself. Keep `backend/.env` out of Git.

### 2. Build, migrate, and start

Start Docker Desktop and wait for the engine to be ready. Run these commands from the repository root, in order:

```sh
docker compose build
docker compose run --rm backend python manage.py migrate
docker compose up -d
docker compose ps
```

The migration creates or updates tables in the database named in `backend/.env`. Run it on first setup and after pulling new migrations. Both services should show as running.

### 3. Verify the application

Open **[http://localhost:5173](http://localhost:5173)** on the same computer. Register a development account and sign in. This verifies the path from the browser through Django to PostgreSQL. To check Django separately, open [the admin login](http://localhost:8000/admin/); a 404 at `http://localhost:8000/` is expected because the API has no root page.

| Symptom | What to check |
| --- | --- |
| Docker cannot connect to the engine on Windows | Open Docker Desktop and wait until `docker info` shows a Server section. |
| Compose reports a missing env file | The path is `backend/.env`, not `.env` at the repository root or `.env.txt`. |
| `migrate` reports a connection or authentication error | Verify the host, port, username and database password together against the selected PostgreSQL connection. Fix this before starting the app. |
| The page opens but API calls fail | Run `docker compose logs --tail=50 backend frontend`. The browser expects the API at `http://localhost:8000/api`; transaction requests currently use that address even if `VITE_API_URL` is changed. |

To stop the app, run `docker compose down`. Your data stays in the external PostgreSQL database.

## DevOps pipeline

[Git repository](https://github.com/NicolleP16/general-people-finance-tracker) · [GitHub Actions runs](https://github.com/NicolleP16/general-people-finance-tracker/actions)

Our goal is to take a reviewed code change from GitHub to a running application without a manual deployment step.

| Team member | Responsibility |
| --- | --- |
| Jeremy | Minikube, self-hosted runner, deployment and rollback |
| Nicolle | GitHub Actions, SonarCloud and container image publishing |
| Yiseiri | Django API, health endpoint and backend unit tests |
| Juan Pablo | React, nginx, visible app version and frontend unit tests |
| Brayan | Jira, Postman acceptance tests and final video |
| Santiago | Deployment strategy, load testing, Discord notifications and README |

```mermaid
flowchart LR
    Jira --> PR[GitHub pull request]
    PR --> Checks[pytest + Vitest + SonarCloud + Selenium]
    Checks --> Merge[Merge to main]
    Merge --> CI[Repeat checks]
    CI --> GHCR[Build and publish Docker images]
    GHCR -. planned deploy job .-> K8s[Kubernetes rolling update]
    K8s -. observe during rollout .-> k6
    Merge --> Run[Completed main workflow] --> Discord
```

The current [CI workflow](.github/workflows/ci-cd.yml) tests pull requests, including the [end-to-end tests](e2e/README.md), and publishes frontend and backend images tagged with the commit SHA on successful pushes to `main`. The Kubernetes stage below is the agreed design: this checkout does not yet include `k8s/backend.yaml`, the `deploy` job or `/api/health/`. Once Jeremy adds deployment to the same workflow, its final result will include deployment too.

### Why we chose a rolling update

*Downtime* is the time during which users cannot access the application.

| Strategy | What happens to traffic? | Cost and trade-off for this project |
| --- | --- | --- |
| Stop-start (Recreate) | The old pods stop before the new ones serve requests. | Lowest peak capacity, but users cannot reach the app during the switch. |
| Rolling update | Ready new pods gradually replace old ones behind the same Service. | One extra pod per updating Deployment with our settings; old and new versions must work together. |
| Blue-green | Traffic switches from a complete old environment to a complete new one. | Fast switch and switch-back, but Minikube must host both environments at once. |
| Canary | A small share of traffic sees the new version before wider release. | Limits initial exposure, but adds traffic control, monitoring and a promotion decision. |

For a small Minikube cluster, rolling update balances availability and spare capacity. The backend design keeps **3 replicas**, with **`maxSurge: 1`** and **`maxUnavailable: 0`**. Kubernetes can create one extra replica and waits for the new pod's HTTP readiness probe (`/api/health/`) to pass before reducing the old replicas. If the new pod never becomes ready, the rollout stalls; Jeremy can inspect it and run `kubectl rollout undo deployment/backend`. During the overlap, both versions must accept the same API and database schema. A pod rollback does not undo a database migration.
