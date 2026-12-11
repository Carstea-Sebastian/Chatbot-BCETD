# Archived Guardrail Sub-Workflows (reference only)

This folder holds a standalone n8n implementation of the guardrails as separate sub-workflows. It is **not used at runtime**: the active safety logic is the Protocol A/B/C system message of node `AI Agent2` in `rag-pipeline/workflows/03_student_query_pipeline.json`.

## Contents

| File | Purpose |
|------|---------|
| `Ethics Guardrails (Sub-Workflow).json` | Layer 1 + 2: rule-based input validation (length, language, blocklist) and LLM topic classification, run before retrieval |
| `Output Validation (Layer 3).json` | Post-LLM checks: "no information" detection, hedging/confidence warning, external-knowledge blocking |

## Why the active design differs

A layered pipeline needs several LLM calls per query and passes state between sub-workflows. A single agent with an explicit decision protocol needs one call and has a single place to audit, so the active system uses that approach. The rules themselves (blocklist, refusal templates, adversarial tests) are shared and still live in the parent folder.

## Usage

Do not import these workflows into a live n8n instance. They are a readable reference for the validation rules.
