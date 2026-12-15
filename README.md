# ContextBridge AI

Free, user-controlled conversation portability for ChatGPT, Claude and Gemini.

ContextBridge has two connected surfaces:

- **Next.js workspace** — organize a local conversation vault, search saved conversations, import UCF JSON, preview context, export JSON, and prepare transfers.
- **Chrome side panel** — capture the visible conversation in the active ChatGPT, Claude, or Gemini tab and move its context to another assistant.

## Stack

- **Next.js 15 + React 19 + TypeScript** for the workspace and Node.js route handlers.
- **Chrome Extension Manifest V3** with the Chrome Side Panel API.
- **Local-first storage** using browser localStorage / Chrome storage and the clipboard.
- No paid model API or Python service is required for capture, import, export, or transfer.
- **Universal Conversation Format (UCF)** documented in `docs/UNIVERSAL-FORMAT.md`.

## Run the workspace

Requirements: Node.js 20.9+.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The Node API health endpoint is http://localhost:3000/api/conversations.

The workspace stores its vault in the browser's localStorage. It supports importing a UCF JSON conversation, reviewing recent messages, exporting the selected conversation, and copying a context prompt to ChatGPT, Claude, or Gemini.

## Load the Chrome side panel

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose the `apps/extension` folder.
4. Open a ChatGPT, Claude, or Gemini conversation in a tab.
5. Click the ContextBridge toolbar icon. The side panel opens beside the page.
6. Click **Capture conversation** and review the extracted messages.
7. Select ChatGPT, Claude, or Gemini, then click **Copy context & open assistant**.
8. Paste the copied context into the destination assistant.

## Privacy and limitations

- Capture is explicit and user-triggered; only the currently active supported tab is inspected.
- Captured extension content is stored in Chrome local extension storage. The web workspace uses localStorage.
- Transfer copies a reviewable prompt to the clipboard and opens the destination. The user performs the final paste.
- No account-wide history, hidden data, cookies, or authentication bypass is accessed.
- Provider DOM selectors are heuristic and may need updates as ChatGPT, Claude, and Gemini change their interfaces.
- The current Node route validates UCF payloads; it is not a hosted database or public sharing service.
- The current app has not yet completed end-to-end browser testing or production deployment.

## Development checks

GitHub Actions is configured to run the TypeScript check and Next.js production build on pushes and pull requests to `main`.

```bash
npm run lint
npm run build
```
