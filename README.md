# Bookings Microservice

This repository contains a minimal, production-ready Bookings Microservice built with NestJS. It serves as a take-home assessment to demonstrate proficiency in building robust, scalable, and well-tested backend systems.

## Features

- **Authentication**: JWT-based authentication with support for `PROVIDER` and `ADMIN` roles.
- **Booking Management**: Full CRUD functionality for bookings, including paginated listing of upcoming and past bookings.
- **Real-time Updates**: Integrated WebSockets using Socket.io to broadcast `booking.created` and `booking.updated` events to connected clients.
- **Background Jobs**: A reliable background job system using Redis and BullMQ to send booking reminders 10 minutes before the start time. Includes a fallback scheduler to handle missed jobs.
- **Database**: PostgreSQL with a well-defined schema managed by Prisma ORM, including migrations and seeding.
- **Observability**: Production-ready health checks (`/health/live`, `/health/ready`) and a Prometheus metrics endpoint (`/metrics`).
- **API Documentation**: Interactive API documentation available via Scalar.
- **Containerization**: Fully containerized for development, testing, and production using Docker and Docker Compose.

## 1. Assumptions & Decisions

This section outlines the key architectural and technical decisions made during the development of this microservice.

- **Framework (NestJS)**: NestJS was chosen for its powerful, modular architecture and first-class TypeScript support. Its dependency injection system, opinionated structure, and rich ecosystem (for features like queues, WebSockets, and configuration) make it ideal for building maintainable and scalable microservices.

- **Database & ORM (PostgreSQL & Prisma)**: PostgreSQL is a robust, open-source relational database trusted for its reliability and feature set. Prisma was selected as the ORM for its exceptional type safety, auto-generated client, and intuitive schema management, which significantly improves developer experience and reduces runtime errors.

- **Background Jobs (Redis & BullMQ)**: For handling asynchronous tasks like sending reminders, a dedicated queue system is essential. BullMQ, backed by Redis, was chosen as it is a powerful, reliable, and widely-used library in the Node.js ecosystem that integrates seamlessly with NestJS.

- **Real-time Communication (WebSockets)**: To provide immediate feedback to clients upon booking creation or updates, WebSockets were implemented using the `@nestjs/websockets` module (which uses Socket.io). This allows for efficient, bi-directional communication.

- **Reminders** : For the 10 minute reminder before a booking, i decided to use websockets, though i believe reminders via Email are more appropriate, but the websocket setup was smaller to implement as this was supposed to be a small service

- **Containerization (Docker)**: The entire application stack (app, database, Redis) is containerized using Docker and orchestrated with Docker Compose. This guarantees a consistent and reproducible environment for development, testing, and production, simplifying setup and deployment.

- **Observability (Terminus & Prometheus)**: For production readiness, observability is key.
    - **Health Checks**: Implemented using `@nestjs/terminus`, providing separate liveness and readiness probes. This allows orchestration platforms like Kubernetes to manage the application's lifecycle effectively.
    - **Metrics**: The `@willsoto/nestjs-prometheus` module was used to expose a `/metrics` endpoint, providing essential application and system metrics for monitoring and alerting.

## 2. Setup Instructions

The recommended way to run this project is using Docker, as it handles all dependencies and configurations automatically.

### Prerequisites

- Docker
- Docker Compose
- Node.js (v18+)
- Yarn

### Environment Configuration

1.  **Clone the repository:**
    ```bash
    git clone <repository-url>
    cd bookings-microservice
    ```

2.  **Create the environment file:**
    Copy the example environment file to create your local configuration.
    ```bash
    cp .env.example .env
    ```
    The default values in the `.env` file are configured to work with the `docker-compose.yml` setup out-of-the-box. No changes are needed to get started.

## 3. How to Run Locally & Test

### Running the Application with Docker (Recommended)

This is the simplest way to run the entire stack, including the database and Redis.

```bash
docker-compose up -d --build
```

The application will be available at `http://localhost:3000/api/v1`.
- **API Docs**: `http://localhost:3000/docs`
- **Metrics**: `http://localhost:3000/api/v1metrics`
- **Health (Live)**: `http://localhost:3000/api/v1/health/live`
- **Health (Ready)**: `http://localhost:3000/api/v1/health/ready`

### Running Tests

The project includes a comprehensive test suite.

#### E2E Tests (Recommended Method)

A single command will spin up the entire Docker environment, run migrations, seed the database, execute the end-to-end tests, and tear everything down automatically.

```bash
docker-compose up --profile tests
```

#### Unit Tests

To run only the unit tests, you can use the standard test script.

```bash
docker-compose run --rm app-e2e-tests yarn test
```

## 4. What You’d Improve With +4 Hours

With an additional four hours, I would focus on enhancing production readiness and developer experience.

1.  **CI/CD Pipeline**: Implement a complete CI/CD pipeline using GitHub Actions. This pipeline would automatically run linting, unit tests, and the full e2e test suite (`yarn test:e2e:ci`) on every pull request to ensure code quality and prevent regressions. A separate workflow would handle building and publishing the production Docker image to a container registry.

2.  **Distributed Tracing**: Integrate OpenTelemetry to add distributed tracing. In a microservices architecture, being able to trace a request from the initial API call through background jobs and other services is critical for debugging and performance analysis.

3.  **Configuration & Secrets Management**: While `.env` files are suitable for development, a production environment requires a more secure solution. I would integrate a secret management system like HashiCorp Vault or AWS Secrets Manager to handle sensitive data like database credentials and JWT secrets.

4.  **Enhanced Security**:
    - **Rate Limiting**: Implement rate limiting on the API endpoints using a library like `nestjs-throttler` to protect against brute-force attacks.
    - **Security Headers**: Add the `helmet` middleware to set various security-related HTTP headers to protect against common web vulnerabilities like XSS and clickjacking.

5. **Grafana Dashboard**: A grafana dashboard to visulaize the prometheus metrics and logs sent to it by changing the logger to something like Pino or Winston

6. **E-mail Integration**: I think in addition with reminder going out via websockets, sending out via Email iss more appropriate. We can also integrate it on Booking creation where providers can confirm or reject directly from the email.

7. **Calendar Invite**: Also integrating a calendar invite with ICS will be a good UX addition where providers can add the booking straight to their calendar from an e-mail
