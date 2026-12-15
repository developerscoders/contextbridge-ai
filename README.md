# ContextBridge AI

Free, user-controlled conversation portability for ChatGPT, Claude and Gemini.

## Monorepo
- `apps/api`: FastAPI service for normalized conversation import, retrieval, Markdown export and expiring share links.
- `apps/extension`: Chrome Manifest V3 extension for explicit, user-triggered capture and cross-provider transfer.
- `docs/KNOWN-LIMITATIONS.md`: platform and security constraints.

## Local setup
```bash
cd apps/api
python -m venv .venv
# Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Load `apps/extension` as an unpacked extension from `chrome://extensions`.

## Important
The extension captures only the currently open page after the user clicks Capture. It does not bypass authentication or access account-wide history. Provider DOM selectors can change. Transfer opens the destination and copies a reviewable prompt; the user pastes it. Core transfer requires no paid AI API.
