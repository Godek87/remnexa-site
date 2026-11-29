# Adoption plan: strongest RememberStack mechanisms in Brain Memory

Owner decision 2026-11-29: keep what Brain Memory already does better (activity
capture, voice, desktop/connectors, immutable originals, FORCE RLS namespaces);
adopt from RememberStack (Apache-2.0, `../remember-stack-main`) whatever we lack.
Never reuse the names "RememberStack"/"remember"; attribution lives in
`third_party/NOTICE.md`.

## Steps (status)

1. **Passages** — deterministic blocks, heading sections, anchor-stabilized
   chunks, content hashes, extraction reuse key. `domain/passages.py`. DONE.
2. **Grounding gate** — quotes must be exact target substrings; every claim
   token must be in the source union; numbers never allowlisted.
   `domain/grounding.py`. DONE.
3. **Claim extraction** — Selection (keep/drop with closed reasons) then
   Claimify (standalone claims + quotes) via the local model port; every
   decision in an append-only ledger; reuse by `extraction_input_hash`.
   `application/claim_extraction.py`, `infrastructure/claim_{schema,store}.py`
   (FORCE RLS; asset erasure also erases claims and orphaned extractions).
   DONE. Open: model leaves `valid_from/until` empty; run after finalize
   via the work ledger (step 4).
4. **Work ledger** — Postgres queue: lease + renew, attempts, backoff,
   dead letter, operator replay, readiness per version with defer reason.
   `infrastructure/work_store.py` (SKIP LOCKED via MATERIALIZED CTE, DB clock,
   fenced completion in the effect's transaction), `application/work.py`,
   `python -m brain_memory.interfaces.work_cli init|status|replay|run`.
   Text/markdown `finalize` enqueues `claims.extract` keyed by sha256. DONE.
   Open: defer reasons, metrics export.
5. **Retrieval** — nominate then confirm under RLS in one snapshot
   (`dropped_by_hydration`), RRF with per-channel signals and id tie-break,
   response envelope: structural citations, truncation,
   negative = unknown_entity | known_empty | boundary.
6. **Developer surfaces** — one error envelope (`code`, `retryable`,
   `agent_action`), one tool catalogue driving MCP/CLI/docs, readOnly and
   destructive hints, `--read-only`, `remnexa setup` for Claude Code/Cursor/
   Codex, agent skill text, `llms.txt`, 3-command quickstart.
7. **Time model** — world time (valid_from/until + precision, half-open),
   said-on, belief time; read modes current/at/overlap/history with
   confirmed/possible match.
8. **Facts** — immutable claims, mutable facts with one window; adjudication
   add/confirm/adjust/supersede/contradict with fail-safe coexist under
   0.75 confidence; contradiction groups never returned one-sided;
   evidence_count = distinct source lineages.
9. **Entities** — T0 exact, T1 pg_trgm, T3 profile embedding, T4 one closed
   model call; redirect merge with snapshot undo; auto-merge off; review queue.
   Only after a golden set exists.
10. **Converters** — office/html/email/notebook via markitdown; spreadsheets
    as profiles (no rows to the model); file cards for media.
11. **Production** — hashed bearer keys with read/ingest/write scopes,
    fail-closed public bind, container + one-shot migrate, shared rate limits,
    cost ledger + budgets that park work, forget sweep + reapply after restore,
    tested backups, queue/DLQ alerts.
12. **Evaluation** — pinned protocol, stored traces, separate answer/judge,
    regrade without re-ingest, paired non-inferiority gate, replay of
    recorded provider requests. LoCoMo is CC BY-NC: no public commercial
    numbers without legal review.

## Do not adopt

SQL sandbox for agents (later, if ever), pg_textsearch, model-built document
structure, Mistral OCR/OpenRouter routing, corpus filesystem/Plane-K pages,
cloud account/device login, in-process rate limits, transitive-closure merges.
