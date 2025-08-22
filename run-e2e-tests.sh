#!/bin/bash

# Exit immediately if a command exits with a non-zero status.
set -e

# --- Configuration ---
COMPOSE_FILE="docker-compose.test.yml"
APP_SERVICE_NAME="app"

# --- Helper Functions ---
info() {
  echo "INFO: $1"
}

error() {
  echo "ERROR: $1" >&2
  exit 1
}

# --- Main Logic ---

# 1. Clean up previous runs and start fresh
info "Tearing down any old environment..."
docker-compose -f "$COMPOSE_FILE" down --volumes

# 2. Build and start all services in the background
info "Building and starting all services..."
# Docker Compose will automatically wait for the migrator to complete before starting the app
docker-compose -f "$COMPOSE_FILE" up --build -d

# 3. Wait for the application to become healthy
info "Waiting for the application to be healthy..."
# This loop will check the container's health status every 5 seconds for up to 2 minutes.
for i in {1..24}; do
  # The `inspect` command returns "healthy", "unhealthy", or "starting"
  # We suppress errors in case the container isn't fully up yet
  HEALTH_STATUS=$(docker inspect --format '{{.State.Health.Status}}' "$(docker-compose -f "$COMPOSE_FILE" ps -q "$APP_SERVICE_NAME")" 2>/dev/null || echo "starting")

  if [ "$HEALTH_STATUS" = "healthy" ]; then
    info "Application is healthy."
    break
  fi

  if [ "$i" -eq 24 ]; then
    error "Application did not become healthy in time. Check logs with 'docker-compose logs'."
  fi

  info "Current status: $HEALTH_STATUS. Waiting..."
  sleep 5
done

# 4. Run the e2e tests
info "Running e2e tests..."
docker-compose -f "$COMPOSE_FILE" exec "$APP_SERVICE_NAME" yarn test:e2e
TEST_EXIT_CODE=$?

# 5. Tear down the environment
info "Tearing down the test environment..."
docker-compose -f "$COMPOSE_FILE" down --volumes

# 6. Exit with the captured test exit code
if [ "$TEST_EXIT_CODE" -ne 0 ]; then
    error "E2E tests failed."
else
    info "E2E tests passed successfully."
fi

exit "$TEST_EXIT_CODE"
