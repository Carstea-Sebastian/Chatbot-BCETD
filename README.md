# BCETD Chatbot — ULBS Academic Assistant

Virtual assistant for students of Lucian Blaga University of Sibiu (ULBS). It answers questions about study programmes, regulations, deans, tutors, courses, admissions and other official information, extracted automatically from the university website.

---

## What this system does

Students ask questions in a web chat interface and get answers based exclusively on official ULBS documents, with the source cited.

**Example questions it answers (the chatbot works in Romanian):**
- "Care sunt specializările de master de la Inginerie?" (What are the master's specialisations at the Faculty of Engineering?)
- "Cine este tutorele grupei 221 Calculatoare?" (Who is the tutor of group 221 Computers?)
- "Cine sunt decanii de an la Facultatea de Inginerie?" (Who are the year deans?)
- "Spune-mi despre concursul CodeQuest 2026" (Tell me about the CodeQuest 2026 contest)
- "Care sunt programele de doctorat?" (What are the doctoral programmes?)

For dynamic information (group timetables, live academic calendar), the system redirects to the official ULBS sites (`schedule.ulbsibiu.ro`, `www.ulbsibiu.ro`) — live data is always more current than any index.

---

## System requirements

- **Docker Desktop** (Windows / macOS) or **Docker Engine + Compose** (Linux), v24+
- **8 GB RAM** available (16 GB recommended)
- **10 GB free disk space**
- **Internet connection** (for the OpenAI API and ULBS scraping)
- A valid **OpenAI API key** with credit for `gpt-4o-mini` and `text-embedding-3-small`

---

## Installation (5 steps, ~15 minutes)

### 1. Clone the project

```bash
git clone https://github.com/Carstea-Sebastian/Chatbot-BCETD
cd chatbot-bcetd
```

### 2. Configure credentials

```bash
cp .env.example .env
```

Edit `.env` and fill in:

```env
OPENAI_API_KEY=sk-...                    # OpenAI key
N8N_BASIC_AUTH_USER=admin                # n8n user
N8N_BASIC_AUTH_PASSWORD=securePassword    # n8n password
POSTGRES_PASSWORD=securePassword2         # database password
```

### 3. Start the services

```bash
docker compose up -d
docker compose -p bcetd-v2 up -d
docker compose stop
```

This starts 4 containers (Ollama and Grafana are optional compose profiles):

| Container | Port | Role |
|-----------|------|-----|
| `bcetd-frontend-v2` | 3000 | Web interface + admin dashboard |
| `bcetd-n8n-v2` | 5678 | Workflow engine (AI orchestration) |
| `bcetd-qdrant-v2` | 6333 | Vector database for documents |
| `bcetd-postgres-v2` | 5432 | Analytics |

Wait 30-60 seconds and check:

```bash
docker compose ps
```

All 4 containers must be `Up`.

### 4. Import the n8n workflows

On first install, the workflows must be imported once:

1. Open `http://localhost:5678` (user/password from `.env`)
2. **Workflows** → **Add workflow** (dropdown) → **Import from File**
3. Import the 4 workflows from `rag-pipeline/workflows/`:
   - `01_web_api_ingestion.json`
   - `02_insert_page_to_qdrant.json`
   - `03_student_query_pipeline.json`
   - `04_document_ingestion_pipeline.json`
4. Also import the analytics workflows from `analytics/workflows/`
5. For each workflow, configure the credentials:
   - **OpenAI** (key from `.env`)
   - **Qdrant** (URL: `http://qdrant:6333`)
   - **PostgreSQL** (host: `postgres`, credentials from `.env`)
6. **Activate** the `03_student_query_pipeline` workflow (Active toggle)

### 5. Index the ULBS documents

1. In n8n, open `01_web_api_ingestion` (website pages and news) and, for local files in `data/documents/`, `04_document_ingestion_pipeline`
2. Click **Execute workflow** on each (takes a few minutes)
3. Check the result:

```bash
curl http://localhost:6333/collections/ulbs_documents
```

The response should show a `points_count` between 150 and 300.

### Final test

Open `http://localhost:3000` and send: *"Care sunt specializările de master de la Inginerie?"* ("What are the master's specialisations at the Faculty of Engineering?")

If you get a coherent answer with the source cited as a clickable blue link — **the installation is complete**.

---

## Daily use

### For students

Go to `http://localhost:3000`. You can:
- Ask questions in Romanian
- Click the cited source to visit the official page
- Start a new conversation with the "Conversație nouă" (New conversation) button

### For administrators

**Analytics dashboard:** `http://localhost:3000/admin/`

Shows:
- Question volume (daily / weekly)
- Success rate
- Average response time
- Most accessed documents
- Question categories

**Health check:** `http://localhost:3000/api/health`

Returns a JSON with the status of all backend components.

---

## Maintenance

### Re-indexing content (monthly recommended)

The ULBS website is updated periodically. To keep the assistant up to date:

```bash
# 1. Delete the old collection
curl -X DELETE http://localhost:6333/collections/ulbs_documents

# 2. In n8n: run 01_web_api_ingestion and 04_document_ingestion_pipeline (Execute workflow)
```

The process takes 2-5 minutes. It does not affect active users.

### Database backup

Manual backup:

```bash
bash analytics/scripts/backup_database.sh
```

Backups are saved in `backups/postgres/` with automatic rotation (the last 7 days are kept).

### Updating the frontend code

If you change the code in `frontend-python/`:

```bash
docker compose up -d --build frontend
```

**Only the frontend container needs a rebuild.** n8n, Qdrant and Postgres are changed through persistent volumes without a rebuild — workflows via the UI, data via the API/SQL.

---

## Advanced configuration

### Changing the AI behaviour

The agent's behaviour is controlled by the **system message** in the `03_student_query_pipeline.json` workflow, node **AI Agent2**. Full details in `rag-pipeline/SYSTEM_PROMPT_DOCUMENTATION.md`.

Procedure:
1. n8n UI → open the workflow
2. Click the **AI Agent2** node → edit the **System Message** field
3. Save (Ctrl+S)
4. Export the updated JSON and overwrite the file in `rag-pipeline/workflows/`
5. Commit to Git

### Changing the OpenAI model

In the `03_student_query_pipeline` workflow → **OpenAI Chat Model2** node → **Model** field.

`gpt-4o-mini` is the default model (very good quality/price ratio). `gpt-4o` gives slightly richer answers but costs ~6× more.

### Tuning retrieval relevance

In the `03_student_query_pipeline` workflow → **university_documents_search1** node → **Limit** field:
- `3`: faster answers, focused on the top match
- `5` (default): better coverage for multi-source questions
- `6+`: richer answers, but higher token usage

---

## Troubleshooting

### "Nu se poate conecta la server" (cannot connect to the server) in chat

Check the health endpoint:

```bash
curl http://localhost:3000/api/health
```

- `n8n_reachable: true` → backend OK, the problem may be in the workflow
- `n8n_reachable: false` → restart n8n: `docker compose restart n8n`

### "Nu am găsit informații" (no information found) for clearly relevant questions

The Qdrant collection is probably empty or incomplete. Re-run ingestion (installation step 5).

Check:

```bash
curl http://localhost:6333/collections/ulbs_documents
```

`points_count` must be > 100.

### Changes in n8n are not active

- Make sure you pressed **Save** (Ctrl+S)
- Webhook workflows must be **deactivated and reactivated** after changes to the Chat Webhook node
- Check that you do NOT have two active workflows with the same webhook path

### How to stop the system completely

```bash
docker compose down                  # Stops, keeps the data
docker compose down -v               # Stops and DELETES all data (careful!)
```

---

## System architecture

```
Student (browser)
    │ HTTP
    ▼
Frontend Flask (port 3000)              ← chat interface + proxy to n8n
    │ HTTP proxy
    ▼
n8n Workflow Engine (port 5678)         ← RAG + analytics
    │
    ├──► OpenAI API (embeddings + chat)
    ├──► Qdrant Vector DB (port 6333)   — indexed documents
    └──► PostgreSQL (port 5432)         — anonymous analytics
```

---

## Security and GDPR

- **No personal data** about students is stored. Session IDs are rotating and anonymous.
- **API keys** are stored exclusively in `.env` (listed in `.gitignore`), never in code.
- **Conversations** are not persisted — only anonymous metadata (SHA-256 hash of the query, duration, category).
- **GDPR compliance**: details in `analytics/PRIVACY_DOCUMENTATION.md`.

For production deployment: configure HTTPS through a reverse proxy (Nginx / Caddy) and enable authentication on n8n.

---

## Module structure

The project is organised into 5 functional areas:

| # | Area | Folder | Role |
|---|------|--------|-----|
| 1 | **Infrastructure & DevOps** | `infrastructure/` | Docker, scripts, CI/CD, monitoring |
| 2 | **RAG Pipeline** | `rag-pipeline/` | n8n workflows, embeddings, retrieval, system prompt |
| 3 | **Ethics & Guardrails** | `ethics-guardrails/` | Blocklist, adversarial tests, fallback messages |
| 4 | **Analytics & Database** | `analytics/` | Postgres schema, dashboard, stats and API workflows |
| 5 | **Frontend & Integration** | `frontend-python/` | Flask app, UI, API integration |

Detailed technical documentation in each folder.

---

## Support

- **Detailed installation:** `docs/INSTALLATION_TUTORIAL.md`
- **How to prepare the documents:** `docs/DOCUMENT_CORPUS_GUIDE.md`
- **Git strategy and commit conventions:** `docs/BRANCHING_STRATEGY.md`
- **Repository:** https://github.com/Carstea-Sebastian/Chatbot-BCETD
- **Contact:** carstea.seby@gmail.com
