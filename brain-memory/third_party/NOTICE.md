# Hy Memory source acknowledgement

Brain Memory references the owner-supplied Hy-Memory source snapshot (version 2.0.1 in its manifest). The small source-filter rule in `domain/selection.py` is adapted from `hy_memory/utils/source_filter.py`; the activity-strength formula follows `hy_memory/pipelines/_retrieval/strength.py`. Origin paths and SHA-256 pins are in `research/hy-source-pins.json`. The supplied LICENSE is preserved verbatim alongside this notice. No full SDK, model weights or MemHub UI are redistributed.

Brain-specific differences: strict typed inputs, explicit aware clock, invalid budget rejected, every source and supporting record rechecked, no inference-to-fact promotion, no source-filter-derived authority.
