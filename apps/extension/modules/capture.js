const SUPPORTED_ORIGINS = [
  "https://chatgpt.com/*",
  "https://chat.openai.com/*",
  "https://claude.ai/*",
  "https://gemini.google.com/*"
];

export function requestCapturePermissions() {
  // Must be invoked directly inside the click handler to preserve Chrome's user gesture.
  return chrome.permissions.request({origins:SUPPORTED_ORIGINS});
}

export async function captureActiveConversation() {
  const [tab] = await chrome.tabs.query({active:true, lastFocusedWindow:true});
  if (!tab?.id || !tab.url) throw new Error("No active browser tab was found.");
  const permitted = await chrome.permissions.contains({origins:SUPPORTED_ORIGINS});
  if (!permitted) throw new Error("Site permission is missing. Click capture and approve the Chrome permission prompt.");

  await chrome.scripting.executeScript({
    target:{tabId:tab.id},
    files:["capture/provider-adapters.js","capture/dom-inspector.js","capture/content.js"]
  });
  const [captureFrame] = await chrome.scripting.executeScript({
    target:{tabId:tab.id},
    func: async () => await globalThis.ContextBridgeCapturePromise
  });
  const result = captureFrame?.result;
  if (!result) throw new Error("Capture script ran but returned no result. Check the extension service worker and page access.");
  return {tab, result};
}

export function formatDiagnostics(result, tab) {
  const d = result?.metadata?.diagnostics || {};
  return {
    tabUrl:tab?.url || "unknown",
    pageTitle:d.pageTitle || result?.title || "unknown",
    provider:d.provider || result?.source?.provider || "not detected",
    readyState:d.readyState || "unknown",
    selectorMatches:d.selectorMatches || {},
    semanticMatches:d.semanticMatches ?? 0,
    scrollContainer:d.scrollContainer || "unknown",
    scrollPasses:d.scrollPasses ?? 0,
    extractedMessages:result?.messages?.length ?? 0,
    durationMs:d.durationMs ?? 0,
    warnings:d.warnings || [],
    selectorErrors:d.selectorErrors || [],
    fallbackCandidates:d.fallbackCandidates ?? 0,
    fallbackCandidateSamples:d.fallbackCandidateSamples || [],
    fallbackUsed:d.fallbackUsed || null,
    roleInferenceUsed:d.roleInferenceUsed ?? false,
    domInventory:d.domInventory || null,
    fatalError:d.fatalError || null
  };
}