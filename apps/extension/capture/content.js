globalThis.ContextBridgeCapturePromise = (async () => {
  const startedAt = Date.now();
  const diagnostics = {
    provider: null,
    pageTitle: document.title || "",
    pageUrl: location.href,
    readyState: document.readyState,
    selectorMatches: {},
    selectorErrors: [],
    semanticMatches: 0,
    scrollPasses: 0,
    scrollContainer: "not detected",
    messages: 0,
    durationMs: 0,
    warnings: [],
    fallbackCandidates: 0,
    fallbackCandidateSamples: [],
    fallbackUsed: null,
    roleInferenceUsed: false,
    domInventory: null
  };
  Object.defineProperty(diagnostics, "seen", {value:new Set(), enumerable:false});

  try {
    const api = globalThis.ContextBridgeProviderAdapters;
    if (!api) throw new Error("Provider adapters did not load in the page execution context.");
    const provider = api.detectProvider(location.hostname);
    diagnostics.provider = provider;
    if (!provider) throw new Error("Unsupported page host: " + location.hostname);

    const allMessages = new Map();
    const addVisibleMessages = () => {
      const batch = api.collect(provider, diagnostics);
      for (const message of batch) {
        const text = message.content[0].text;
        allMessages.set(message.role + "|" + text, message);
      }
    };

    // Scan the conversation's scroll container in small increments. This lets
    // lazy/virtualized pages mount older turns while preserving a deduplicated transcript.
    const {element, range} = api.getScrollableElement();
    diagnostics.scrollContainer = element === document.scrollingElement ? "document" :
      (element.tagName.toLowerCase() + (element.id ? "#" + element.id : "") +
      (element.className && typeof element.className === "string" ? "." + element.className.trim().split(/\s+/).slice(0,2).join(".") : ""));
    const originalTop = element.scrollTop;
    const viewport = Math.max(400, element.clientHeight || window.innerHeight || 800);
    const maxPasses = Math.min(80, Math.max(1, Math.ceil(range / (viewport * 0.72)) + 1));

    if (range > 0) element.scrollTop = 0;
    await new Promise(resolve => setTimeout(resolve, 350));
    for (let pass = 0; pass < maxPasses; pass++) {
      diagnostics.scrollPasses++;
      addVisibleMessages();
      const nextTop = Math.min(element.scrollTop + Math.round(viewport * 0.72), element.scrollHeight);
      if (nextTop <= element.scrollTop + 2) break;
      element.scrollTop = nextTop;
      await new Promise(resolve => setTimeout(resolve, 220));
    }
    addVisibleMessages();
    // Restore the user's reading position even if the page was scanned.
    element.scrollTop = originalTop;

    diagnostics.messages = allMessages.size;
    try { diagnostics.domInventory = globalThis.ContextBridgeDomInspector?.inspect() || {error:'DOM inspector did not load'}; }
    catch (error) { diagnostics.domInventory = {error:error.message || String(error)}; }
    diagnostics.durationMs = Date.now() - startedAt;
    console.info("[ContextBridge Capture] scan complete", {...diagnostics, messages:allMessages.size});
    if (!allMessages.size) {
      diagnostics.warnings.push("No provider message selectors yielded role-labelled text. The provider may have changed its DOM or the conversation may not be loaded.");
    }
    return {
      ok: allMessages.size > 0,
      schema_version:"1.0",
      source:{provider, url:location.href},
      title:document.title || "Captured conversation",
      created_at:new Date().toISOString(),
      messages:[...allMessages.values()],
      attachments:[],
      metadata:{
        capture_method:"provider_dom_scroll_scan",
        capture_scope:"message nodes mounted during the scan",
        diagnostics:{...diagnostics}
      }
    };
  } catch (error) {
    diagnostics.durationMs = Date.now() - startedAt;
    diagnostics.fatalError = error && error.message ? error.message : String(error);
    console.error("[ContextBridge Capture] scan failed", diagnostics.fatalError, diagnostics);
    return {ok:false, messages:[], metadata:{diagnostics}};
  }
})();