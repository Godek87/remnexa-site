"""Operator command for the durable work ledger and the claim-extraction worker."""

from __future__ import annotations

import argparse
import hashlib
import json
import time
from pathlib import Path

import psycopg
from brain_data.infrastructure.secret_store import FileSecretStore
from brain_fabric.domain.fault import FaultError

from brain_memory.application.claim_extraction import ClaimExtractor
from brain_memory.application.work import ClaimExtractionWork, run_once
from brain_memory.domain.work import CLAIM_WORK
from brain_memory.infrastructure import claim_schema, work_store
from brain_memory.infrastructure.asset_text import PostgresAssetText
from brain_memory.infrastructure.claim_store import PostgresClaimStore
from brain_memory.infrastructure.local_model import OllamaMemory
from brain_memory.infrastructure.optional_schema import SchemaUnavailableError
from brain_memory.interfaces.config import load_config
from brain_memory.interfaces.runtime import CustomerRuntime

IDLE_SECONDS = 5.0


def main() -> None:
    """Explicit install, status, dead-letter replay and a bounded worker loop."""
    parser = argparse.ArgumentParser(prog="remnexa-work")
    parser.add_argument("command", choices=("init", "status", "replay", "run"))
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--key-file", type=Path, required=True)
    parser.add_argument("--namespace", required=True)
    parser.add_argument("--subject", help="asset id for replay")
    parser.add_argument("--forever", action="store_true", help="keep polling")
    args = parser.parse_args()
    try:
        _run(args)
    except SchemaUnavailableError:
        parser.exit(1, "Work storage not installed. Run the init command first.\n")
    except OSError, ValueError, KeyError, FaultError, psycopg.Error:
        parser.exit(1, "Work unavailable or unauthorized. Check configuration.\n")


def _run(args: argparse.Namespace) -> None:
    runtime = CustomerRuntime(
        load_config(args.directory / "config.json"),
        FileSecretStore(args.directory / "secrets"),
    )
    bearer = args.key_file.read_text().strip()
    access = runtime.access(
        runtime.credentials.authenticate(bearer),
        args.namespace,
        credential_hash=hashlib.sha256(bearer.encode()).hexdigest(),
    )
    runtime.content(access).authorize("content_process")
    scoped, space = runtime.scoped, access.namespace
    if args.command == "init":
        work_store.install(scoped, space)
        claim_schema.install(scoped, space)
    ledger = work_store.PostgresWorkLedger(scoped, space)
    if args.command == "replay":
        if not args.subject:
            raise ValueError("replay requires --subject")
        print(json.dumps({"replayed": ledger.replay(CLAIM_WORK, args.subject)}))
        return
    if args.command == "run":
        if runtime.config.local_model is None:
            raise ValueError("local model not configured")
        work = ClaimExtractionWork(
            ClaimExtractor(OllamaMemory(runtime.config.local_model)),
            PostgresClaimStore(scoped, space),
            PostgresAssetText(scoped, space),
        )
        while True:
            item = run_once(ledger, {CLAIM_WORK: work})
            if item is not None:
                print(json.dumps(item.model_dump(mode="json")), flush=True)
            elif not args.forever:
                break
            else:
                time.sleep(IDLE_SECONDS)
    print(
        json.dumps(
            {
                "counts": ledger.counts(),
                "dead": [item.model_dump(mode="json") for item in ledger.dead()],
            }
        )
    )


if __name__ == "__main__":
    main()
