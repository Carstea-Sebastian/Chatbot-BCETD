# BCETD Chatbot — Project Structure

This document describes the file and folder layout of the project. Each top-level folder groups one functional area; shared concerns live at the root.

```
chatbot-bcetd/
│
├── README.md                                Step-by-step setup guide
├── STRUCTURE.md                             This file
├── docker-compose.yml                       Stack definition (n8n, Qdrant, PostgreSQL, frontend; Ollama and Grafana as optional profiles)
├── .env.example                             Template for credentials
├── .gitignore                               Git ignore rules
│
├── .github/
│   └── workflows/
│       └── ci.yml                           GitHub Actions CI pipeline
│
│  ── DevOps & Infrastructure ──
├── infrastructure/
│   ├── grafana/
│   │   └── datasources.yml                  Grafana → PostgreSQL auto-config
│   └── scripts/
│       ├── start.sh                         One-command startup with health checks
│       ├── healthcheck.sh                   Service health monitor
│       └── convert-documents.ps1            Windows helper: PDF/DOCX → TXT
│
│  ── RAG Pipeline ──
├── rag-pipeline/
│   ├── workflows/                           ← All n8n workflows in ONE folder
│   │   ├── 01_web_api_ingestion.json        Scrapes ULBS pages + news, embeds, inserts
│   │   ├── 02_insert_page_to_qdrant.json    Ingests one web page and its linked PDFs into Qdrant
│   │   ├── 03_student_query_pipeline.json   Chat webhook → AI Agent → response
│   │   ├── 04_document_ingestion_pipeline.json  Ingests local .txt/.pdf files from data/documents/
│   │   ├── deprecated/                      Earlier query-pipeline version kept as a reference
│   │   └── README.md                        Import procedure + parameter tuning
│   └── SYSTEM_PROMPT_DOCUMENTATION.md       AI Agent system message + design rationale
│
│  ── Ethics & Guardrails ──
├── ethics-guardrails/
│   ├── blocklist.txt                        Inappropriate Romanian/English terms
│   ├── workflows/                           Archived guardrail sub-workflows (reference only) + README
│   ├── adversarial_test_suite.json          57 adversarial test cases
│   ├── test_guardrails.sh                   Automated test runner
│   ├── fallback_messages.md                 Canonical rejection templates
│   └── GUARDRAILS_DOCUMENTATION.md          3-protocol safety design (in system message)
│
│  ── Analytics & Database ──
├── analytics/
│   ├── sql/
│   │   └── 001_initial_schema.sql           PostgreSQL tables, views, functions
│   ├── workflows/
│   │   ├── deprecated/
│   │   │   └── workflow_analytics_logging.json  Archived sub-workflow: async query logging
│   │   ├── workflow_daily_stats.json        Cron 00:05: aggregate + purge
│   │   └── workflow_analytics_api.json      5 webhook endpoints for dashboard
│   ├── scripts/
│   │   └── backup_database.sh               Daily DB dump with rotation
│   ├── grafana_dashboard.json               9-panel pre-built dashboard
│   └── PRIVACY_DOCUMENTATION.md             GDPR compliance notes
│
│  ── Frontend & Integration ──
├── frontend-python/                          Python Flask web application
│   ├── Dockerfile                           Container build (gunicorn)
│   ├── requirements.txt                     pip dependencies
│   ├── setup.cfg                            pytest config
│   ├── run.py                               Entry point
│   ├── app/
│   │   ├── __init__.py                      Flask factory + no-cache headers
│   │   ├── config.py                        Env-based configuration
│   │   ├── routes/
│   │   │   ├── __init__.py
│   │   │   ├── chat.py                      GET / + /documents/<file>
│   │   │   ├── admin.py                     GET /admin/
│   │   │   └── api.py                       POST /api/chat, GET /api/health
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── n8n_client.py                HTTP client to n8n (retry + ping)
│   │   │   └── session_manager.py           Rotating session IDs
│   │   ├── templates/
│   │   │   ├── base.html
│   │   │   ├── chat.html                    Chat UI
│   │   │   └── admin.html                   Analytics dashboard
│   │   └── static/
│   │       ├── css/chat.css                 ULBS branding + source chips
│   │       └── js/
│   │           ├── chat.js                  Chat input + source rendering
│   │           └── admin.js                 Dashboard charts
│   └── tests/
│       ├── __init__.py
│       └── test_app.py                      Unit tests
│
│  ── SHARED RESOURCES ──
├── shared/
│   └── api_contract.json                    Webhook API specification
│
├── docs/
│   ├── INSTALLATION_TUTORIAL.md             Detailed install guide
│   ├── BRANCHING_STRATEGY.md                Git workflow and commit conventions
│   └── DOCUMENT_CORPUS_GUIDE.md             How to prepare local documents
│
│  ── RUNTIME DATA (created at install / runtime) ──
├── data/
│   └── documents/                           Local PDFs/DOCX/TXT (optional ingestion)
└── backups/
    └── postgres/                            Daily database backups
```

---

## Module boundaries

When working on a feature, put the change in the folder that owns that concern:

| Change type | Folder |
|-------------|--------|
| New container, Docker config | `infrastructure/` |
| New workflow logic, prompt change, retrieval tuning | `rag-pipeline/` |
| Refusal template, new safety test | `ethics-guardrails/` |
| New SQL view, dashboard panel, log field | `analytics/` |
| Frontend behavior, new API endpoint | `frontend-python/` |

Cross-cutting changes (e.g. a new field in the chat API contract that touches `rag-pipeline/` and `frontend-python/`) should be split into one commit per folder, so the history stays easy to follow.
