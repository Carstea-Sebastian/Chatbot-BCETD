
# Git Branching Strategy
## Repository Management

---

## Branch Structure

```
main ──────────────────────────────────────────── Production-ready code
  │
  └── develop ─────────────────────────────────── Integration branch
        │
        ├── feature/infra-docker-compose ───────── Infrastructure work
        ├── feature/rag-pipeline ───────────────── RAG pipeline work
        ├── feature/guardrails ─────────────────── Ethics & guardrails work
        ├── feature/analytics ──────────────────── Analytics work
        └── feature/frontend ───────────────────── Frontend work
```

One branch per area keeps each change small and easy to revert, even with a single developer.

---

## Rules

### `main` Branch
- Only receives merges from `develop` (via Pull Request, so the CI checks run first)
- Must pass CI checks (GitHub Actions)
- Always deployable — if it's on `main`, it works

### `develop` Branch
- Integration branch where all features merge first
- May have temporary issues as features integrate
- Merged into `main` when stable

### `feature/*` Branches
- One per task: `feature/rag-pipeline`, `feature/guardrails`
- Branch from `develop`, merge back into `develop`
- Delete after merge

---

## Daily Workflow

```bash
# 1. Start your day — sync with develop
git checkout develop
git pull origin develop

# 2. Create or switch to your feature branch
git checkout -b feature/rag-pipeline  # first time
git checkout feature/rag-pipeline      # subsequent times

# 3. Work, commit frequently
git add .
git commit -m "feat(rag): add relevance threshold check to query pipeline"

# 4. Push your branch
git push origin feature/rag-pipeline

# 5. When ready — merge into develop (directly or via Pull Request)
#    develop ← feature/rag-pipeline
```

---

## Commit Message Format

```
type(scope): short description

Scopes: infra, rag, guardrails, analytics, frontend

Examples:
  feat(infra): add health checks to docker-compose
  feat(rag): implement Qdrant vector search in query pipeline
  fix(guardrails): regex false positive on 'system' in academic queries
  docs(analytics): add privacy compliance documentation
  style(frontend): improve mobile responsiveness of chat UI
  test(guardrails): add 10 new adversarial test cases
  chore(infra): update .gitignore for IDE files
```

Types: `feat`, `fix`, `docs`, `style`, `test`, `chore`, `refactor`

---

## Conflict Resolution

When two branches edit overlapping files:

1. Pull the latest `develop` before merging
2. If conflicts arise, resolve locally and test before pushing
3. n8n workflow JSON conflicts: re-export the workflow from n8n (don't manually merge JSON)

---

## Release Process

1. All features merged into `develop`
2. Full test suite passes (`test_guardrails.sh` + `test_e2e.sh`)
3. Create PR: `main ← develop` and wait for the CI checks to pass
4. Merge and tag: `git tag v1.0.0`
