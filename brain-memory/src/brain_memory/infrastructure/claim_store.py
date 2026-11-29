"""Scoped PostgreSQL storage for chunk extractions and current document claims."""

from __future__ import annotations

from typing import TYPE_CHECKING

from psycopg.types.json import Jsonb

from brain_memory.domain.claims import (
    ChunkExtraction,
    DocumentClaim,
    document_claims,
)
from brain_memory.domain.work import LeaseLostError
from brain_memory.infrastructure.claim_schema import ready
from brain_memory.infrastructure.work_store import complete_in

if TYPE_CHECKING:
    from collections.abc import Mapping

    import psycopg
    from brain_fabric.infrastructure.postgres_scope import ScopedPostgres

    from brain_memory.domain.claims import ExtractionReport
    from brain_memory.domain.models import MemoryNamespace
    from brain_memory.domain.work import WorkLease


class PostgresClaimStore:
    """Extractions are immutable by input hash; document claims are replaced."""

    def __init__(self, scoped: ScopedPostgres, namespace: MemoryNamespace) -> None:
        """Bind the trusted tenant and exact namespace at composition time."""
        self.scoped, self.ns = scoped, namespace
        self.scope = (namespace.scope.tenant_id, namespace.key)

    def lookup(self, keys: tuple[str, ...]) -> Mapping[str, ChunkExtraction]:
        """Known extractions for these input hashes in this namespace only."""
        ready(self.scoped, self.ns)
        if not keys:
            return {}
        with self.scoped.connection(self.ns.scope) as conn:
            rows = conn.execute(
                "SELECT input_hash,body FROM remnexa_claim_extraction_v1 "
                "WHERE tenant_id=%s AND namespace_key=%s AND input_hash=ANY(%s)",
                (*self.scope, list(keys)),
            ).fetchall()
        return {row[0]: ChunkExtraction.model_validate(row[1]) for row in rows}

    def save(
        self,
        document_id: str,
        report: ExtractionReport,
        *,
        lease: WorkLease | None = None,
    ) -> tuple[DocumentClaim, ...]:
        """Store extractions and replace the document's claims atomically.

        With a lease, the work item is completed in the same transaction and a
        lost lease rolls everything back, so stale work never overwrites newer.
        """
        ready(self.scoped, self.ns)
        claims = document_claims(document_id, report)
        with self.scoped.connection(self.ns.scope) as conn:
            if lease is not None and not complete_in(conn, self.scope, lease):
                raise LeaseLostError
            for chunk in report.chunks:
                if chunk.reused:
                    continue
                conn.execute(
                    "INSERT INTO remnexa_claim_extraction_v1"
                    "(tenant_id,namespace_key,input_hash,extractor_version,body) "
                    "VALUES(%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING",
                    (
                        *self.scope,
                        chunk.input_hash,
                        report.extractor_version,
                        Jsonb(chunk.model_dump(mode="json")),
                    ),
                )
            _drop(conn, self.scope, document_id)
            for chunk in report.chunks:
                conn.execute(
                    "INSERT INTO remnexa_claim_chunk_v1 VALUES(%s,%s,%s,%s,%s,%s)",
                    (
                        *self.scope,
                        document_id,
                        chunk.chunk_ordinal,
                        chunk.chunk_start,
                        chunk.input_hash,
                    ),
                )
            for claim in claims:
                conn.execute(
                    "INSERT INTO remnexa_claim_v1 VALUES"
                    "(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                    (
                        *self.scope,
                        document_id,
                        claim.ordinal,
                        claim.input_hash,
                        claim.extractor_version,
                        claim.text,
                        Jsonb([list(span) for span in claim.spans]),
                        claim.attributed,
                        claim.valid_from,
                        claim.valid_until,
                    ),
                )
        return claims

    def claims(self, document_id: str) -> tuple[DocumentClaim, ...]:
        """Current claims of one document in ordinal order."""
        ready(self.scoped, self.ns)
        with self.scoped.connection(self.ns.scope) as conn:
            rows = conn.execute(
                "SELECT ordinal,input_hash,extractor_version,claim,spans,attributed,"
                "valid_from,valid_until FROM remnexa_claim_v1 "
                "WHERE tenant_id=%s AND namespace_key=%s AND document_id=%s "
                "ORDER BY ordinal",
                (*self.scope, document_id),
            ).fetchall()
        return tuple(
            DocumentClaim(
                document_id=document_id,
                ordinal=row[0],
                input_hash=row[1],
                extractor_version=row[2],
                text=row[3],
                spans=tuple((start, end) for start, end in row[4]),
                attributed=row[5],
                valid_from=row[6],
                valid_until=row[7],
            )
            for row in rows
        )

    def forget(self, document_id: str) -> int:
        """Remove a document's claims and every extraction no document still uses."""
        ready(self.scoped, self.ns)
        with self.scoped.connection(self.ns.scope) as conn:
            return erase(conn, self.scope, document_id)


def erase(conn: psycopg.Connection, scope: tuple[str, str], document_id: str) -> int:
    """Erase claim derivatives inside the original's erasure transaction."""
    installed = conn.execute("SELECT to_regclass('remnexa_claim_v1')").fetchone()
    if installed is None or installed[0] is None:
        return 0
    removed = _drop(conn, scope, document_id)
    conn.execute(
        "DELETE FROM remnexa_claim_extraction_v1 e "
        "WHERE e.tenant_id=%s AND e.namespace_key=%s AND NOT EXISTS("
        "SELECT 1 FROM remnexa_claim_chunk_v1 c WHERE c.tenant_id=e.tenant_id "
        "AND c.namespace_key=e.namespace_key AND c.input_hash=e.input_hash)",
        scope,
    )
    return removed


def _drop(conn: psycopg.Connection, scope: tuple[str, str], document_id: str) -> int:
    removed = conn.execute(
        "DELETE FROM remnexa_claim_v1 "
        "WHERE tenant_id=%s AND namespace_key=%s AND document_id=%s",
        (*scope, document_id),
    ).rowcount
    conn.execute(
        "DELETE FROM remnexa_claim_chunk_v1 "
        "WHERE tenant_id=%s AND namespace_key=%s AND document_id=%s",
        (*scope, document_id),
    )
    return removed
