let captured = null;
const status = document.getElementById("status");
const transfer = document.getElementById("transfer");

document.getElementById("capture").addEventListener("click", async () => {
  status.textContent = "Capturing active conversation…";
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  try {
    const [{result}] = await chrome.scripting.executeScript({
      target:{tabId:tab.id},
      func:() => {
        const host = location.hostname;
        const provider = host.includes("claude") ? "claude" : host.includes("gemini") ? "gemini" : "chatgpt";
        const selectors = {
          chatgpt:'[data-message-author-role="user"],[data-message-author-role="assistant"]',
          claude:'[data-testid*="human"],[data-testid*="assistant"]',
          gemini:'user-query,model-response'
        };
        const nodes = [...document.querySelectorAll(selectors[provider])];
        const messages = nodes.map(n => {
          const role = provider === "chatgpt" ? n.getAttribute("data-message-author-role")
            : provider === "claude" ? (n.matches('[data-testid*="human"]') ? "user" : "assistant")
            : (n.matches("user-query") ? "user" : "assistant");
          return {role,content:[{type:"text",text:(n.innerText || n.textContent || "").trim()}],metadata:{}};
        }).filter(m => m.content[0].text);
        return {schema_version:"1.0",source:{provider,url:location.href},title:document.title || "Captured conversation",created_at:new Date().toISOString(),messages,attachments:[],metadata:{capture_method:"explicit_user_action"}};
      }
    });
    if (!result || !result.messages.length) throw new Error("No messages found; provider page structure may have changed.");
    captured = result;
    status.textContent = `Captured ${result.messages.length} messages from ${result.source.provider}.`;
    transfer.disabled = false;
  } catch (e) { status.textContent = e.message; }
});

transfer.addEventListener("click", async () => {
  if (!captured) return;
  const target = document.getElementById("target").value;
  const urls = {ChatGPT:"https://chatgpt.com/",Claude:"https://claude.ai/new",Gemini:"https://gemini.google.com/app"};
  const transcript = captured.messages.map(m => m.role.toUpperCase()+":\n"+m.content.map(c=>c.text||"").join("\n")).join("\n\n");
  const prompt = `Continue this conversation using the context below. Preserve decisions, constraints and unresolved tasks.\n\nSOURCE: ${captured.source.provider}\nTITLE: ${captured.title}\n\n${transcript}`;
  await navigator.clipboard.writeText(prompt);
  await chrome.tabs.create({url:urls[target]});
  status.textContent = `Context copied. ${target} opened; paste the reviewed context to continue.`;
});