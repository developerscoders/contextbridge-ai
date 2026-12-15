(() => {
  const normalize = (value) => (value || "").replaceAll(String.fromCharCode(160), " ").replace(/\s+/g, " ").trim();
  const adapters = {
    chatgpt: {
      selectors: [
        '[data-message-author-role="user"]',
        '[data-message-author-role="assistant"]',
        '[data-testid^="conversation-turn-"]',
        '[data-message-id]'
      ],
      role(node) {
        for (let el = node, depth = 0; el && depth < 5; el = el.parentElement, depth++) {
          const value = el.getAttribute("data-message-author-role") || el.getAttribute("data-role");
          if (value === "user" || value === "assistant") return value;
          const hint = [
            el.getAttribute("data-testid"),
            el.getAttribute("aria-label"),
            el.getAttribute("data-author"),
            typeof el.className === "string" ? el.className : ""
          ].filter(Boolean).join(" ");
          if (/\b(user|human)\b/i.test(hint) || /user-message/i.test(hint)) return "user";
          if (/\b(assistant|chatgpt|bot)\b/i.test(hint) || /assistant-message/i.test(hint)) return "assistant";
        }
        const nested = node.querySelector?.('[data-message-author-role="user"], [data-message-author-role="assistant"], [data-role="user"], [data-role="assistant"]');
        if (nested) {
          const value = nested.getAttribute("data-message-author-role") || nested.getAttribute("data-role");
          if (value === "user" || value === "assistant") return value;
        }
        return null;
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
    const candidates = [document.scrollingElement, ...document.querySelectorAll("main, [role='main'], *")].filter(Boolean);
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

  function pushRow(rows, role, node, diagnostics, source) {
    const text = normalize(node.innerText || node.textContent || "");
    if (!role || text.length < 2) return;
    const key = role + "|" + text;
    if (diagnostics.seen.has(key)) return;
    diagnostics.seen.add(key);
    rows.push({role, content:[{type:"text", text}], metadata:{capture_source:source}});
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

    const rows = [];
    let nodes = [...found].filter(node =>
      ![...found].some(other => other !== node && other.contains(node) && adapter.role(other))
    );
    for (const node of nodes) pushRow(rows, adapter.role(node), node, diagnostics, "provider_selector");

    // ChatGPT has been changing its message markup. Its turn wrappers can remain
    // stable even when the old author-role attributes disappear.
    if (provider === "chatgpt") {
      const turns = [...document.querySelectorAll('[data-testid^="conversation-turn-"], main article, [data-message-id]')]
        .filter((node, index, all) =>
          normalize(node.innerText || node.textContent || "").length > 1 &&
          !all.some(other => other !== node && other.contains(node) &&
            other.matches('[data-testid^="conversation-turn-"], main article, [data-message-id]'))
        );
      diagnostics.fallbackCandidates = Math.max(diagnostics.fallbackCandidates || 0, turns.length);
      diagnostics.fallbackCandidateSamples = turns.slice(0, 3).map(node => ({
        testId:node.getAttribute("data-testid"),
        textLength:normalize(node.innerText || node.textContent || "").length,
        textPreview:normalize(node.innerText || node.textContent || "").slice(0, 100)
      }));
      const roleRowsBefore = rows.length;
      turns.forEach((node, index) => {
        let role = adapter.role(node);
        if (!role) {
          const hintNode = node.querySelector('[data-message-author-role], [data-role], [aria-label*="user" i], [aria-label*="assistant" i]');
          if (hintNode) role = adapter.role(hintNode);
        }
        // Only use positional inference for explicit ChatGPT turn wrappers.
        // ChatGPT renders conversation turns in transcript order, starting with the user.
        if (!role) {
          const turnId = node.getAttribute("data-testid") || "";
          const numericId = turnId.match(/conversation-turn-(\d+)/);
          if (numericId) {
            const turnNumber = Number(numericId[1]);
            role = turnNumber % 2 === 1 ? "user" : "assistant";
            diagnostics.roleInferenceUsed = true;
          }
        }
        pushRow(rows, role, node, diagnostics, diagnostics.roleInferenceUsed ? "chatgpt_turn_order_inference" : "chatgpt_turn_fallback");
      });
      if (rows.length > roleRowsBefore) diagnostics.fallbackUsed = "chatgpt_turn_or_article_fallback";
    }

    if (!rows.length) {
      const semantic = [...document.querySelectorAll('[data-message-author-role], [data-role="user"], [data-role="assistant"]')];
      diagnostics.semanticMatches = Math.max(diagnostics.semanticMatches, semantic.length);
      for (const node of semantic) {
        const role = adapter.role(node) || (() => {
          const value = node.getAttribute("data-role");
          return value === "user" || value === "assistant" ? value : null;
        })();
        pushRow(rows, role, node, diagnostics, "semantic_fallback");
      }
    }
    return rows;
  }

  globalThis.ContextBridgeProviderAdapters = {adapters, detectProvider, getScrollableElement, collect};
})();
