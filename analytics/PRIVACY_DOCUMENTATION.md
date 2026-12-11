# BCETD Privacy Compliance Documentation
## Data Protection & GDPR Alignment

---

## 1. Data Classification

### Data We STORE (Anonymized Analytics)

| Field | Example | PII Risk | Justification |
|-------|---------|----------|---------------|
| query_hash | `a3f2b8c1d4...` (SHA-256) | **None** — irreversible one-way hash | Detect repeated questions without storing text |
| category | `ACADEMIC` | **None** | Understand query distribution |
| match_score | `0.84` | **None** | Monitor retrieval quality |
| response_ms | `1230` | **None** | Performance monitoring |
| docs_matched | `["Calendar.pdf"]` | **None** | Track document usefulness |
| was_answered | `true` | **None** | Measure failure rate |
| session_id | `uuid-v4` (rotates hourly) | **Minimal** — cannot track individuals | Group related queries in a session |
| rejection_layer | `L1_INJECTION` | **None** | Security monitoring |
| created_at | `2026-03-25T14:30:00Z` | **None** | Usage patterns by time |

### Data We NEVER Store

| Data Type | Why We Exclude It |
|-----------|-------------------|
| Student names | Not collected at any pipeline stage |
| Email addresses | Not collected; no authentication required |
| Student IDs (nr. matricol) | Not collected; chatbot is anonymous |
| IP addresses | Not logged by n8n webhook or frontend |
| Device identifiers | Not collected; no fingerprinting |
| Raw query text | Only SHA-256 hash stored; original text discarded |
| Chat conversation history | Stored only client-side in browser; never sent to server |
| Cookies / tracking pixels | Not used; frontend has no tracking |
| Location data | Not collected |

---

## 2. Data Lifecycle

```
Query arrives → Process → Hash → Log anonymized record → Answer student
                                      │
                              ┌───────┴───────┐
                              │   Retention   │
                              │   90 days     │
                              └───────┬───────┘
                                      │
                              Auto-purge via
                              purge_old_data()
```

| Stage | Retention | Mechanism |
|-------|-----------|-----------|
| Raw query text | **0 seconds** — never stored | Hashed in-memory, discarded |
| query_logs records | 90 days | `purge_old_data(90)` via daily scheduled workflow |
| daily_stats aggregates | Indefinite | Fully anonymized aggregates; no individual data |
| document_usage counts | Indefinite | Contains only document names and counts |
| hourly_session_map | 90 days | Purged alongside query_logs |
| Database backups | 30 days | `backup_database.sh` retention policy |

---

## 3. GDPR Alignment

This system was designed with EU data protection principles in mind, even though it stores no personal data.

### Principle: Data Minimization (Art. 5(1)(c))
We collect only what is strictly necessary for system monitoring. No PII is collected at any stage.

### Principle: Purpose Limitation (Art. 5(1)(b))
Analytics data is used exclusively for: monitoring system health, improving document coverage, detecting misuse patterns, and measuring performance.

### Principle: Storage Limitation (Art. 5(1)(e))
Raw analytics are auto-deleted after 90 days. Only aggregated statistics survive.

### Principle: Privacy by Design (Art. 25)
- SHA-256 hashing is applied before storage, not after
- Session IDs rotate hourly to prevent behavioral profiling
- No authentication = no identity data exists to protect
- Frontend stores conversation history only in the browser's memory (lost on page close)

### Right to Access / Erasure (Art. 15, 17)
Since we store no PII, there is no personal data to access or erase. A student cannot be identified from any stored record. If a student requests their data, we can truthfully respond: "We do not store any information that could identify you."

### Data Breach Impact
In the event of a database breach, the exposed data would contain: query hashes (irreversible), performance metrics, and document names. **No student identities, queries, or personal information would be compromised.**

---

## 4. Session ID Rotation Mechanism

The `session_id` uses a rotating UUID mechanism:

1. The PostgreSQL function `get_hourly_session()` generates a new UUID for each calendar hour
2. All queries within the same hour share the same session UUID
3. After the hour ends, a new UUID is generated
4. Old session mappings are purged after 90 days

This allows grouping related queries (a student asking follow-up questions) without enabling long-term tracking of individuals.

---

## 5. Security Controls

| Control | Implementation |
|---------|---------------|
| Database access | PostgreSQL role-based access; n8n uses a dedicated `n8n_user` role with INSERT/SELECT only |
| Grafana access | Grafana connects with a read-only `grafana_user` role; SELECT only on views |
| API keys | Stored in n8n credentials vault and Docker `.env` file; never committed to Git |
| Network | All services on isolated Docker network; PostgreSQL not exposed externally |
| Backups | Encrypted at rest via filesystem encryption; retained 30 days |
| SQL injection | All queries use parameterized statements (`$1, $2, ...`) |

---

## 6. Compliance Contacts

For data protection inquiries, contact:
- **Technical & System Admin**: project author: carstea.seby@gmail.com

---

*Document Version: 1.0 | Last Updated: March 2026*
