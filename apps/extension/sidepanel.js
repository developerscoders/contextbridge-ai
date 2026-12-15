let captured = null;
let selectedTarget = "claude";
const $ = (id) => document.getElementById(id);
const status = $("status"), capture = $("capture"), transfer = $("transfer"), preview = $("preview");
const targets = { chatgpt:"https://chatgpt.com/", claude:"https://claude.ai/new", gemini:"https://gemini.google.com/app" };
document.querySelectorAll(".target").forEach(button=>button.addEventListener("click",()=>{
  selectedTarget=button.dataset.target;
  document.querySelectorAll(".target").forEach(x=>x.classList.toggle("active",x===button));
}));
document.querySelector('[data-target="claude"]').classList.add("active");

capture.addEventListener("click", async () => {
  capture.disabled = true; status.textContent = "Reading the visible conversation…";
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.id||!tab.url) throw new Error("No active tab found.");
    const host=new URL(tab.url).hostname;
    const provider=host.includes("claude.ai")?"claude":host.includes("gemini.google.com")?"gemini":(host.includes("chatgpt.com")||host.includes("chat.openai.com"))?"chatgpt":null;
    if(!provider) throw new Error("Open a ChatGPT, Claude, or Gemini conversation tab first.");
    const [{result}] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
      const host=location.hostname;
      const provider=host.includes("claude")?"claude":host.includes("gemini")?"gemini":"chatgpt";
      const selectors={chatgpt:'[data-message-author-role="user"],[data-message-author-role="assistant"]',claude:'[data-testid*="human"],[data-testid*="assistant"]',gemini:"user-query,model-response"};
      const nodes=[...document.querySelectorAll(selectors[provider])];
      const messages=nodes.map(node=>{
        const role=provider==="chatgpt"?node.getAttribute("data-message-author-role"):provider==="claude"?(node.matches('[data-testid*="human"]')?"user":"assistant"):(node.matches("user-query")?"user":"assistant");
        return {role,content:[{type:"text",text:(node.innerText||node.textContent||"").trim()}],metadata:{}};
      }).filter(m=>m.content[0].text);
      return {schema_version:"1.0",source:{provider,url:location.href},title:document.title||"Captured conversation",created_at:new Date().toISOString(),messages,attachments:[],metadata:{capture_method:"explicit_user_action"}};
    }});
    if(!result?.messages?.length) throw new Error("No messages found. The provider may have changed its page layout.");
    captured=result; await chrome.storage.local.set({lastCapturedConversation:captured});
    $("provider").textContent=provider.toUpperCase();
    status.textContent="Captured "+captured.messages.length+" messages. Review the preview below.";
    $("message-count").textContent=captured.messages.length+" messages";
    preview.textContent=captured.messages.slice(-8).map(m=>m.role.toUpperCase()+": "+m.content[0].text).join("\n\n");
    $("preview-wrap").classList.remove("hidden"); transfer.disabled=false;
  } catch(error) { status.textContent=error instanceof Error?error.message:"Capture failed."; }
  finally { capture.disabled=false; }
});
transfer.addEventListener("click",async()=>{
  if(!captured) return;
  const transcript=captured.messages.map(m=>m.role.toUpperCase()+":\n"+m.content.map(c=>c.text||"[non-text content]").join("\n")).join("\n\n");
  const prompt="Continue this conversation with full awareness of its prior context. Preserve user preferences, decisions, constraints, terminology, and unresolved tasks. Do not claim to have seen the original chat; treat this as supplied context.\n\nSOURCE: "+captured.source.provider+"\nTITLE: "+captured.title+"\n\n--- CONVERSATION ---\n"+transcript+"\n\n--- END CONTEXT ---\nPlease briefly confirm the context you understood, then continue with the user's latest request.";
  try { await navigator.clipboard.writeText(prompt); await chrome.tabs.create({url:targets[selectedTarget]}); status.textContent="Context copied and "+selectedTarget+" opened. Paste it into the new chat to continue."; }
  catch { status.textContent="Clipboard access failed. Check Chrome permissions and try again."; }
});