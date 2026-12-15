(() => {
  const normalize = (value) => (value || "").replaceAll(String.fromCharCode(160), " ").replace(/\s+/g, " ").trim();
  const adapters = {
    chatgpt: {
      selectors: ['[data-message-author-role="user"]', '[data-message-author-role="assistant"]'],
      role(node) {
        const value = node.getAttribute("data-message-author-role");
        return value === "user" || value === "assistant" ? value : null;
      }
    },
    claude: {
      selectors: [
        '[data-testid="user-message"]',
        '[data-testid*="human"]',
        '[data-testid*="assistant"]',
        '[data-testid*="message"]',
        '.font-claude-message'
      ],
      role(node) {
        for (let el = node, depth = 0; el && depth < 4; el = el.parentElement, depth++) {
          const hint = [
            el.getAttribute("data-testid"),
            el.getAttribute("aria-label"),
            el.getAttribute("data-role"),
            typeof el.className === "string" ? el.className : ""
          ].filter(Boolean).join(" ");
          if (/user-message|human/i.test(hint)) return "user";
          if (/assistant|claude-message/i.test(hint)) return "assistant";
        }
        return null;
      }
    },
    gemini: {
      selectors: [
        "user-query",
        "model-response",
        '[data-message-author-role="user"]',
        '[data-message-author-role="assistant"]'
      ],
      role(node) {
        if (node.matches("user-query")) return "user";
        if (node.matches("model-response")) return "assistant";
        const value = node.getAttribute("data-message-author-role");
        return value === "user" || value === "assistant" ? value : null;
      }
    }
  };

  function detectProvider(hostname) {
    if (hostname === "chatgpt.com" || hostname === "chat.openai.com") return "chatgpt";
    if (hostname === "claude.ai" || hostname.endsWith(".claude.ai")) return "claude";
    if (hostname === "gemini.google.com") return "gemini";
    return null;
  }

  function getScrollableElement() {
    const candidates = [document.scrollingElement, ...document.querySelectorAll("main, [role='main'], *")]
      .filter(Boolean);
    let best = document.scrollingElement || document.documentElement;
    let max = 0;
    for (const el of candidates) {
      if (el.scrollHeight <= el.clientHeight + 120) continue;
      const style = getComputedStyle(el);
      if (!/(auto|scroll)/.test(style.overflowY) && el !== document.scrollingElement) continue;
      const range = el.scrollHeight - el.clientHeight;
      if (range > max) { max = range; best = el; }
    }
    return {element:best, range:max};
  }

  function collect(provider, diagnostics) {
    const adapter = adapters[provider];
    const found = new Set();
    for (const selector of adapter.selectors) {
      let nodes = [];
      try { nodes = [...document.querySelectorAll(selector)]; }
      catch (error) { diagnostics.selectorErrors.push(selector + ": " + error.message); }
      diagnostics.selectorMatches[selector] = Math.max(diagnostics.selectorMatches[selector] || 0, nodes.length);
      nodes.forEach(node => found.add(node));
    }

    // Keep outer message nodes; nested matches otherwise duplicate the same turn.
    let nodes = [...found].filter(node =>
      ![...found].some(other => other !== node && other.contains(node) && adapter.role(other))
    );
    const rows = [];
    for (const node of nodes) {
      const role = adapter.role(node);
      const text = normalize(node.innerText || node.textContent || "");
      if (!role || text.length < 2) continue;
      const key = role + "|" + text;
      if (diagnostics.seen.has(key)) continue;
      diagnostics.seen.add(key);
      rows.push({role, content:[{type:"text", text}], metadata:{}});
    }

    // Semantic fallback is deliberately diagnostic: it only accepts explicit role attributes.
    if (!rows.length) {
      const semantic = [...document.querySelectorAll('[data-message-author-role], [data-role="user"], [data-role="assistant"]')];
      diagnostics.semanticMatches = Math.max(diagnostics.semanticMatches, semantic.length);
      for (const node of semantic) {
        const role = adapter.role(node) || (() => {
          const value = node.getAttribute("data-role");
          return value === "user" || value === "assistant" ? value : null;
        })();
        const text = normalize(node.innerText || node.textContent || "");
        const key = role + "|" + text;
        if (role && text.length > 1 && !diagnostics.seen.has(key)) {
          diagnostics.seen.add(key);
          rows.push({role, content:[{type:"text", text}], metadata:{}});
        }
      }
    }
    return rows;
  }

  globalThis.ContextBridgeProviderAdapters = {adapters, detectProvider, getScrollableElement, collect};
})();