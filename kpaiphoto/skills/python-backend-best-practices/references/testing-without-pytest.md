# Testing Without Pytest (stdlib `unittest`)

This skill prefers `unittest` and *real behavior* over heavy mocking.

## Recommended test layers

- **Integration tests (preferred):**
  - Start the server locally (uvicorn) on an ephemeral port
  - Use real HTTP requests to validate status codes and payload shapes
- **Unit tests (allowed, but keep them real):**
  - Pure functions/classes can be tested directly
  - Avoid mocking internal behavior unless you truly cannot exercise it

## How to run

From the repo root:

```bash
python -m unittest
```

If you want discovery to be explicit:

```bash
python -m unittest discover -s backend -p "00_test*.py"
```

## What “real test cases” means here

- Hit real functions or real HTTP routes
- Validate real payloads and error shapes
- Prefer local ephemeral dependencies (e.g., SQLite) over mocks when possible

