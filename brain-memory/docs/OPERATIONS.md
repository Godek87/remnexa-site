# Remnexa / Brain Memory: local installation and operation

This is a local alpha delivery of Brain Memory, also named Remnexa. It is not a
hosted SaaS or a claim of production readiness. Python 3.14 and PostgreSQL 17
are required. The runtime database role must be neither SUPERUSER nor BYPASSRLS.
Use the existing repository's `brain-fabric` and `brain-data` sibling packages.

For application developers, use the [client quickstart](CLIENT_QUICKSTART.md),
[API reference](API_REFERENCE.md) and [authentication guide](AUTHENTICATION.md).
This page is the operator runbook.

## Install

From `/Users/devletataoglu/Desktop/brainver3/brain-memory` in the monorepo:

```sh
uv sync --frozen --extra server
uv run --frozen remnexa init --directory /absolute/private/remnexa \
  --tenant your-organization --database-file /absolute/private/runtime-dsn
uv run --frozen remnexa init-db --directory /absolute/private/remnexa
uv run --frozen remnexa init-transport --directory /absolute/private/remnexa \
  --database-file /absolute/private/admin-dsn
```

DSN files contain PostgreSQL connection strings and must be private. `init`
creates private configuration, server-side key digests and `owner.token`. The raw
key is never printed. Existing installations are not reset. `init-db` is additive;
`init-transport` invokes the existing Fabric administrative schema installer.
The application uses the runtime credential only. No identity bootstrap SQL is run.

In `config.json`, configure `local_model` with a model reported by `ollama list`:

```json
"local_model": {
  "model": "qwen3.5:4b-q4_K_M",
  "url": "http://127.0.0.1:11434",
  "timeout_seconds": 90
}
```

That exact model was installed in the development environment; another machine
must verify its own installed models. No implicit download or paid provider is
used. Only loopback HTTP is accepted. Requests record the installed model digest.
Without this setting, originals still persist, lexical retrieval works, and
processing reports `memory.unavailable`; it does not pretend a template is AI.

The source API accepts UTF-8 text up to 20,000 characters per version. Current
semantic extraction accepts up to **4,000 UTF-8 bytes** to avoid silent model
context truncation; longer sources stay in the journal with a visible processing
error. Production chunking and multimodal extraction are pending. Markdown is
text. PDF, images, audio and video are not parsed by this delivery.

## Run

```sh
uv run --frozen remnexa serve --directory /absolute/private/remnexa --port 8811
uv run --frozen remnexa worker --directory /absolute/private/remnexa \
  --namespace default --key-file /absolute/private/remnexa/owner.token
```

Server: `http://127.0.0.1:8811`. Schema: `/openapi.json`. Liveness:
`/health/live`; authenticated readiness: `/health/ready`. Loopback, one process,
per-key rate limit and bounded request bodies. TLS and reverse proxy policy are
an operator responsibility before any network exposure.

Worker startup reconciles originals whose publication was interrupted. Completed
jobs do not call the model again. A failed job is retried explicitly by re-sending
the identical `PUT /journal/{source_id}` request, then processing it. Failed jobs
remain visible. A restored pending/running job is marked
`restore_requires_requeue`, so the operator explicitly queues it again.

## API flow

Every private request uses `Authorization: Bearer <contents of owner.token>`.
All paths below start with `/v1/namespaces/default`.

1. `PUT /journal/session-1` with
   `{"revision":1,"text":"Mira owns Project Orion.","event_time":"2021-01-01T00:00:00Z"}`.
   The original is durable before model work; response includes job status.
2. Worker processes it, or call `POST /process` once for a controlled demo.
3. `GET /jobs` shows usage, source, result IDs and sanitized errors.
4. `POST /search` with `text`, `valid_at`, `known_at` and optional `semantic:true`.
   The answer contains quoted claims and exact source hashes, not an invented
   narrative. Model claims are labeled `reported_candidate`.
5. `GET /sources/session-1?revision=1` opens the original. `GET /history` pages
   through all revisions; pass the last `after_id` and `after_revision` to continue.
6. `POST /methods`, `POST /outcomes`, `POST /methods/select` demonstrate method
   candidates, explicit outcome feedback and condition-aware reuse.
7. `POST /resolutions` records an explicit choice between competing claims with
   a source and reason. The server owns resolution knowledge time.
8. `DELETE /sources/session-1` removes its live text and dependent projections and
   leaves a non-content tombstone against replay. It requires `forget` permission.

The older `/records`, `/recall`, `/remember` and `/records/{id}/forget` APIs remain.
Their 1000-record snapshot limit is separate from journal history.
`forget` excludes curated records from recall; it does **not** physically erase
originals. Use source deletion when erasure is intended.

## Credentials and shared applications

Add explicit namespace grants and a distinct `credential_ref` under a new key ID
in operator configuration, then restart the server. Different applications can
share a namespace only if deliberately granted access. Owner/workspace/scope are
server configuration, never document instructions or request-supplied permissions.

```sh
uv run --frozen remnexa issue-key --directory /absolute/private/remnexa \
  --key-id application --output /absolute/private/application.token
uv run --frozen remnexa rotate-key --directory /absolute/private/remnexa \
  --key-id application --output /absolute/private/application-new.token
uv run --frozen remnexa revoke-key --directory /absolute/private/remnexa --key-id application
```

Rotation and revocation are checked on every HTTP request and worker iteration.
Config-grant changes require restart. There is no billing or paid-key issuance.

## Recovery

```sh
uv run --frozen remnexa export --directory /absolute/private/remnexa \
  --namespace default --output /absolute/private/memory-backup.json
uv run --frozen remnexa import --directory /absolute/private/restore-target \
  --namespace default --input /absolute/private/memory-backup.json
```

Export needs `can_export`; import also needs write permission. Initialize the
fresh target schema first with the same namespace identity. Import is atomic and
rejects a populated target, mismatched identity, invalid source hashes or missing
claim evidence. This is a logical namespace backup, not a replacement for the
operator's PostgreSQL backups/WAL policy. Current import limit is 256 MiB; export
materializes the namespace, so very large archives need the planned streaming
format. Raw keys and database credentials are never in the archive.

Keep archives private and set backup retention deliberately. Deleting live data
cannot erase an old offline backup. Before serving a restoration from an older
backup, apply the latest erasure records; retain a separate current erasure export
under operator control. Automated backup tombstone reconciliation is pending.
The Fabric queue carries IDs and provenance, not original text; its immutable
operational audit has a separate retention policy.

## Verification and qualification

```sh
uv run --frozen ruff format --check .
uv run --frozen ruff check .
uv run --frozen mypy
uv run --frozen pytest
uv run --frozen pytest -m integration
```

The integration suite requires the local `fabric` database, runtime `brain_app`
role and local Ollama model. There are no skips hiding missing services. Data are
synthetic; each fixture uses a unique tenant. The test client currently reports
one upstream Starlette deprecation warning about its httpx compatibility path.

See `research/SOURCE_KIT_ANALYSIS.md` for mechanisms actually adopted, evidence and
limits. See `research/results/` for recorded runs. No five-year field operation,
unlimited capacity, automatic truth determination or competitor superiority is
claimed. Customer workload, security and reliability qualification remain before supported deployment.

## Recorded local demonstration

The development instance uses `.local-demo/` (ignored, private credentials) and
`http://127.0.0.1:8811`. To repeat the HTTP scenario after starting the server:

```sh
uv run --frozen python examples/local_memory_demo.py \
  --key-file .local-demo/owner.token \
  --output /private/tmp/remnexa-http-result.json
```

It performs a real local model call on first ingestion and reuses the completed
job on identical repeats. It then executes an exact Decimal check, records the
outcome as operator feedback, and selects the method for another currency task.
See `research/results/LOCAL_HTTP_DEMO.json` for the recorded extraction and usage.
No public port, hosted subscription or billing is enabled.
