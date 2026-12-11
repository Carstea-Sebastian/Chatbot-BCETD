# Ethics & Guardrails — Workflows

There are **no active n8n guardrail workflows**: the safety logic is part of the AI Agent's system message in `rag-pipeline/workflows/03_student_query_pipeline.json`.

## Specification vs. implementation

The files in the parent folder describe **what** the system must refuse; the system message implements **how**:

- `../blocklist.txt` — reference list of inappropriate terms
- `../adversarial_test_suite.json` — 57 adversarial test cases that validate the live system's safety properties
- `../test_guardrails.sh` — automated test runner
- `../fallback_messages.md` — refusal templates

Keeping the specification separate from the prompt text means the rules can be tested independently of how the LLM phrases a refusal.

## `deprecated/`

An archived, standalone n8n implementation of the same rules (input validation, topic classification, output validation) as sub-workflows. It is not used at runtime and is kept as a reference. See `deprecated/README.md`.
