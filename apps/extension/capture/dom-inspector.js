(() => {
  const clean = value => (value || "").replace(/\\s+/g, " ").trim();
  function inspect() {
    const tagCounts = {};
    const customElements = [];
    const frames = [];
    const candidates = [];
    const visitedRoots = new Set();

    function walk(root, depth = 0) {
      if (!root || visitedRoots.has(root) || depth > 5) return;
      visitedRoots.add(root);
      const elements = root.querySelectorAll ? root.querySelectorAll("*") : [];
      for (const el of elements) {
        const tag = el.tagName.toLowerCase();
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        if (tag.includes("-") && customElements.length < 30) customElements.push(tag);
        if (tag === "iframe" && frames.length < 10) frames.push({
          title:el.title || "", name:el.name || "", src:el.getAttribute("src") || ""
        });
        const text = clean(el.innerText || "");
        if (text.length >= 80 && el.children.length <= 8) {
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          if (rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none") {
            candidates.push({
              tag,
              role:el.getAttribute("role"),
              testId:el.getAttribute("data-testid"),
              ariaLabel:el.getAttribute("aria-label"),
              dataRole:el.getAttribute("data-role"),
              className:typeof el.className === "string" ? el.className.slice(0,160) : "",
              childCount:el.children.length,
              textLength:text.length,
              textPreview:text.slice(0,180)
            });
          }
        }
        if (el.shadowRoot) walk(el.shadowRoot, depth + 1);
      }
    }

    walk(document);
    candidates.sort((a,b) => b.textLength - a.textLength);
    return {
      bodyTextLength:clean(document.body?.innerText || "").length,
      documentElementCount:document.querySelectorAll("*").length,
      shadowRootsInspected:visitedRoots.size - 1,
      topTextContainers:candidates.slice(0,15),
      customElements:[...new Set(customElements)],
      iframeSamples:frames,
      commonTags:Object.entries(tagCounts).sort((a,b) => b[1]-a[1]).slice(0,20)
    };
  }
  globalThis.ContextBridgeDomInspector = {inspect};
})();
