let captured = null;
let selectedTarget = "claude";
const $ = (id) => document.getElementById(id);
const status = $("status"), capture = $("capture"), transfer = $("transfer"), preview = $("preview");
const targets = { chatgpt:"https://chatgpt.com/", claude:"https://claude.ai/new", gemini:"https://gemini.google.com/app" };
const SUPPORTED_ORIGINS = [
  "https://chatgpt.com/*",
  "https://chat.openai.com/*",
  "https://claude.ai/*",
  "https://gemini.google.com/*"
];

document.querySelectorAll(".target").forEach(button=>button.addEventListener("click",()=>{
  selectedTarget=button.dataset.target;
  document.querySelectorAll(".target").forEach(x=>x.classList.toggle("active",x===button));
}));
document.querySelector('[data-target="claude"]').classList.add("active");

function providerFromUrl(url) {
  try {
    const host = new URL(url).hostname;
    if (host === "claude.ai" || host.endsWith(".claude.ai")) return "claude";
    if (host === "gemini.google.com") return "gemini";
    if (host === "chatgpt.com" || host === "chat.openai.com") return "chatgpt";
  } catch {}
  return null;
}

function showCapture(data, method) {
  if (!data.messages.length) throw new Error("No conversation messages were found in the page.");
  captured = data;
  chrome.storage.local.set({lastCapturedConversation:captured});
  $("provider").textContent=data.source.provider.toUpperCase();
  status.textContent="Captured "+data.messages.length+" messages. Review the preview below.";
  $("message-count").textContent=data.messages.length+" messages";
  preview.textContent=data.messages.slice(-8).map(m=>m.role.toUpperCase()+": "+m.content.map(c=>c.text||"").join(" ")).join("\n\n");
  $("preview-wrap").classList.remove("hidden");
  transfer.disabled=false;
  transfer.textContent="Copy context & open assistant ↗";
}

async function requestProviderAccess() {
  // This is called immediately from the user's Capture button gesture.
  const alreadyAllowed = await chrome.permissions.contains({origins:SUPPORTED_ORIGINS});
  if (alreadyAllowed) return true;
  return await chrome.permissions.request({origins:SUPPORTED_ORIGINS});
}

async function captureActiveTab() {
  const [tab] = await chrome.tabs.query({active:true,lastFocusedWindow:true});
  if (!tab?.id || !tab.url) throw new Error("I could not identify the active tab. Keep the AI conversation tab focused and try again.");
  const provider = providerFromUrl(tab.url);
  if (!provider) throw new Error("Open a ChatGPT, Claude, or Gemini conversation tab first.");
  const permitted = await chrome.permissions.contains({origins:SUPPORTED_ORIGINS});
  if (!permitted) throw new Error("Site access was not granted. Click Capture conversation and allow ContextBridge access to the supported AI sites.");
  const injected = await chrome.scripting.executeScript({
    target:{tabId:tab.id},
    func: async () => {
      const host = location.hostname;
      const provider = host === "claude.ai" || host.endsWith(".claude.ai") ? "claude" :
        host === "gemini.google.com" ? "gemini" : "chatgpt";
      const selectors = {
        chatgpt: [
          '[data-message-author-role="user"]',
          '[data-message-author-role="assistant"]'
        ],
        claude: [
          '[data-testid*="human"]',
          '[data-testid*="user-message"]',
          '[data-testid*="assistant"]',
          '[data-testid*="message"]'
        ],
        gemini: [
          "user-query",
          "model-response",
          '[data-message-author-role="user"]',
          '[data-message-author-role="assistant"]'
        ]
      };
      const unique = new Set();
      let candidates = [];
      for (const selector of selectors[provider]) {
        for (const node of document.querySelectorAll(selector)) {
          if (!unique.has(node)) { unique.add(node); candidates.push(node); }
        }
      }

      function roleFor(node) {
        if (provider === "gemini") {
          if (node.matches("user-query")) return "user";
          if (node.matches("model-response")) return "assistant";
        }
        let current = node;
        for (let depth = 0; current && depth < 5; depth++, current = current.parentElement) {
          const hints = [
            current.getAttribute?.("data-message-author-role"),
            current.getAttribute?.("data-testid"),
            current.getAttribute?.("aria-label"),
            current.getAttribute?.("data-role"),
            current.className?.toString?.()
          ].filter(Boolean).join(" ");
          if (/\b(user|human)\b/i.test(hints)) return "user";
          if (/\b(assistant|model|claude)\b/i.test(hints)) return "assistant";
        }
        return null;
      }

      // Prefer outer message containers so text is not fragmented into nested
      // buttons, paragraphs, and formatting spans.
      candidates = candidates.filter(node =>
        !candidates.some(other => other !== node && other.contains(node))
      );
      const messages = [];
      const seen = new Set();
      for (const node of candidates) {
        const role = roleFor(node);
        const text = (node.innerText || node.textContent || "")
          .replaceAll(String.fromCharCode(160), " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (!role || !text || text.length < 2) continue;
        const key = role + "|" + text;
        if (seen.has(key)) continue;
        seen.add(key);
        messages.push({role, content:[{type:"text",text}], metadata:{}});
      }

      // Last-resort provider-neutral pass for interfaces that have changed
      // their test IDs but still expose semantic message roles.
      if (!messages.length) {
        const semantic = [...document.querySelectorAll(
          '[data-message-author-role], [data-role="user"], [data-role="assistant"]'
        )];
        for (const node of semantic) {
          const role = roleFor(node);
          const text = (node.innerText || node.textContent || "").trim();
          const key = role + "|" + text;
          if (role && text && !seen.has(key)) {
            seen.add(key);
            messages.push({role,content:[{type:"text",text}],metadata:{}});
          }
        }
      }
      return {
        schema_version:"1.0",
        source:{provider,url:location.href},
        title:document.title || "Captured conversation",
        created_at:new Date().toISOString(),
        messages,
        attachments:[],
        metadata:{
          capture_method:"provider_dom",
          capture_scope:"messages_present_in_loaded_page_dom",
          matched_message_nodes:candidates.length,
          note:"Only messages currently present in the page DOM can be captured. Virtualized older messages may need to be loaded by scrolling the conversation."
        }
      };
    }
  });
  const result = injected?.[0]?.result;
  if (!result?.messages?.length) {
    throw new Error("Access was granted, but the page exposed 0 recognizable message blocks. Refresh the AI conversation, wait until it finishes loading, and try again. If it still fails, send the Diagnostics details shown here.");
  }
  return {result, tab, provider};
}

capture.addEventListener("click", async () => {
  capture.disabled=true;
  status.textContent="Requesting permission to read supported AI conversation pages…";
  try {
    // Permission prompt is initiated by this explicit button click.
    const accessGranted = await requestProviderAccess();
    if (!accessGranted) throw new Error("Permission was declined. ContextBridge needs site access to read the conversation you choose.");
    status.textContent="Reading the active AI conversation…";
    const {result,tab,provider} = await captureActiveTab();
    showCapture(result,"local page capture");
    status.textContent="Captured "+result.messages.length+" messages from "+provider+". Page diagnostics: "+result.metadata.matched_message_nodes+" matching message containers. Review the preview below.";
  } catch(error) {
    status.textContent=(error instanceof Error?error.message:"Capture failed.")+" No conversation text was uploaded.";
  } finally { capture.disabled=false; }
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API may reject in an extension side panel after an async step.
    const field=document.createElement("textarea");
    field.value=text;
    field.setAttribute("readonly","");
    field.style.position="fixed";
    field.style.opacity="0";
    field.style.pointerEvents="none";
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0,field.value.length);
    let copied=false;
    try { copied=document.execCommand("copy"); } catch {}
    field.remove();
    return copied;
  }
}

transfer.addEventListener("click",async()=>{
  if(!captured) return;
  transfer.disabled=true;
  const nl=String.fromCharCode(10);
  const transcript=captured.messages.map(m=>m.role.toUpperCase()+":"+nl+m.content.map(c=>c.text||"[non-text content]").join(nl)).join(nl+nl);
  const prompt=[
    "Continue this conversation with full awareness of its prior context. Preserve user preferences, decisions, constraints, terminology, and unresolved tasks. Treat the following as supplied context; do not claim you personally saw the original chat.",
    "",
    "SOURCE: "+captured.source.provider,
    "TITLE: "+captured.title,
    "CAPTURED MESSAGES: "+captured.messages.length,
    "",
    "--- CONVERSATION ---",
    transcript,
    "",
    "--- END CONTEXT ---",
    "Briefly confirm the context you understood, then continue with the user's latest request."
  ].join(nl);
  try {
    const copied=await copyText(prompt);
    // Open the selected destination even if clipboard access fails, so the
    // user is never left with a button that appears to do nothing.
    await chrome.tabs.create({url:targets[selectedTarget]});
    status.textContent=copied
      ? "Context copied. "+selectedTarget+" opened in a new tab — paste the context to continue."
      : selectedTarget+" opened, but Chrome blocked clipboard access. Use the Copy context button again or copy the preview manually.";
  } catch(error) {
    status.textContent="Could not open the destination tab: "+(error?.message||"unknown error")+". Your captured context is still available in this panel.";
  } finally { transfer.disabled=false; }
});
