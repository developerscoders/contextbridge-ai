# ContextBridge AI

Free, user-controlled conversation portability for ChatGPT, Claude and Gemini.

## Chrome extension architecture

The extension is organized by responsibility:

- `sidepanel.js` — UI state and event orchestration only.
- `modules/capture.js` — permission checks, script injection, and capture result handling.
- `capture/provider-adapters.js` — provider-specific selectors and speaker-role detection.
- `capture/content.js` — page scanning, incremental scrolling, message de-duplication, and diagnostics.
- `modules/transfer.js` — transcript formatting, clipboard fallback, and destination tab opening.

## Load the Chrome side panel

1. Open `chrome://extensions` and enable Developer mode.
2. Click **Reload** on ContextBridge AI (or remove the old unpacked copy and load `apps/extension` again).
3. Open a ChatGPT, Claude, or Gemini conversation.
4. Open the ContextBridge side panel and click **Request access & capture**.
5. Approve the site permissions in Chrome.
6. Wait for the scan to finish. Open **Capture diagnostics** if extraction fails.
7. Select the destination assistant and click **Copy context & open assistant**. Paste the copied context into the new chat.

## Capture behavior and limits

- Capture is user-triggered and runs locally in the active supported tab.
- The scanner checks provider-specific message containers, then scrolls the conversation container in increments to let lazy-loaded turns enter the DOM. It de-duplicates messages as it scans and restores the original scroll position.
- The Diagnostics panel reports the provider, page title, selector match counts, semantic role matches, scroll container, scan passes, extracted message count, duration, warnings, and errors.
- A provider can change its DOM at any time. If diagnostics show zero selector matches, the adapter for that provider needs updating.
- Extremely long chats may still be virtualized or load older turns only after additional user scrolling. The scanner uses a bounded scan to avoid endlessly scrolling dynamic pages.
- The extension does not access account-wide history or bypass provider permissions. It reads only text rendered in the page DOM.
- Transfer uses the clipboard and opens the chosen destination. The user performs the final paste.
- No conversation text or screenshot is uploaded to ContextBridge servers.

## Workspace

The Next.js 15 / React 19 workspace runs with Node.js 20.9+:

```bash
npm install
npm run dev
```
