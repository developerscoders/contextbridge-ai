# ContextBridge AI

Free, user-controlled conversation portability for ChatGPT, Claude and Gemini.

ContextBridge is built around a **Chrome side panel**: keep your AI conversation open in the tab, open ContextBridge beside it, capture the visible chat on demand, review it, and transfer its context to another assistant.

## Stack

- **Next.js 15 + React 19 + TypeScript** for the web app and Node.js route handlers.
- **Chrome Extension Manifest V3** with the Chrome Side Panel API.
- **Local-first transfer** using browser storage and the clipboard. No paid model API is required.
- **Universal Conversation Format (UCF)** documented in `docs/UNIVERSAL-FORMAT.md`.

## Run the web app

Requirements: Node.js 20.9+.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The Node API health endpoint is http://localhost:3000/api/conversations.

## Load the Chrome side panel

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose the `apps/extension` folder.
4. Open a ChatGPT, Claude, or Gemini conversation.
5. Click the ContextBridge extension icon to open its side panel.
6. Click **Capture conversation**, review the extracted messages, choose a destination, and click **Transfer context**.
7. Paste the copied context into the destination assistant.

## Privacy and limitations

- Capture is explicit and user-triggered; only the currently open tab is inspected.
- Captured content is stored in Chrome local extension storage until replaced or cleared.
- Transfer copies a reviewable prompt to the clipboard and opens the destination. The user performs the final paste.
- No account-wide history, hidden data, cookies, or authentication bypass is accessed.
- Provider DOM selectors are heuristic and may need updates as ChatGPT, Claude, and Gemini change their interfaces.
- The current Node route validates the UCF payload; it is not yet a hosted database or public sharing service.
- The legacy FastAPI folder is retained temporarily for migration reference and is no longer part of the primary run path.

## Project status

Early prototype. The Next.js app and side-panel source have been added, but a real browser installation, provider-by-provider capture test, and production deployment still need to be run.
