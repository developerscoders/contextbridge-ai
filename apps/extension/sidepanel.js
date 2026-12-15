let captured = null;
let selectedTarget = "claude";
let screenStream = null;
const $ = (id) => document.getElementById(id);
const status = $("status"), capture = $("capture"), transfer = $("transfer"), preview = $("preview");
const screenCapture = $("screen-capture");
const targets = { chatgpt:"https://chatgpt.com/", claude:"https://claude.ai/new", gemini:"https://gemini.google.com/app" };

document.querySelectorAll(".target").forEach(button=>button.addEventListener("click",()=>{
  selectedTarget=button.dataset.target;
  document.querySelectorAll(".target").forEach(x=>x.classList.toggle("active",x===button));
}));
document.querySelector('[data-target="claude"]').classList.add("active");

function providerFromUrl(url) {
  const host = new URL(url).hostname;
  if (host.includes("claude.ai")) return "claude";
  if (host.includes("gemini.google.com")) return "gemini";
  if (host.includes("chatgpt.com") || host.includes("chat.openai.com")) return "chatgpt";
  return null;
}
function showCapture(data, method) {
  if (!data.messages.length) throw new Error("No conversation text was detected.");
  captured = data;
  chrome.storage.local.set({lastCapturedConversation:captured});
  $("provider").textContent=data.source.provider.toUpperCase();
  status.textContent="Captured "+data.messages.length+" messages using "+method+". Review the preview below.";
  $("message-count").textContent=data.messages.length+" messages";
  preview.textContent=data.messages.slice(-8).map(m=>m.role.toUpperCase()+": "+m.content[0].text).join("\n\n");
  $("preview-wrap").classList.remove("hidden");
  transfer.disabled=false;
}
function cleanText(value) { return (value||"").replaceAll(String.fromCharCode(160)," ").replace(/\s+/g," ").trim(); }

capture.addEventListener("click", async () => {
  capture.disabled=true; status.textContent="Reading the active AI conversation…";
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.id||!tab.url) throw new Error("No active tab found.");
    const provider=providerFromUrl(tab.url);
    if(!provider) throw new Error("Open a ChatGPT, Claude, or Gemini conversation tab first.");
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
      const host=location.hostname;
      const provider=host.includes("claude")?"claude":host.includes("gemini.google.com")?"gemini":"chatgpt";
      const selectors={
        chatgpt:'[data-message-author-role="user"],[data-message-author-role="assistant"]',
        claude:'[data-testid*="human"],[data-testid*="assistant"],[data-testid*="message"]',
        gemini:"user-query,model-response"
      };
      const candidates=[...document.querySelectorAll(selectors[provider])];
      const nodes=candidates.filter(node=>!candidates.some(other=>other!==node&&node.contains(other)&&other.innerText?.trim()));
      const seen=new Set();
      const messages=nodes.map(node=>{
        let role;
        if(provider==="chatgpt") role=node.getAttribute("data-message-author-role");
        else if(provider==="claude") {
          const label=(node.getAttribute("data-testid")||"")+" "+(node.getAttribute("aria-label")||"");
          role=/human|user/i.test(label)?"user":"assistant";
        } else role=node.matches("user-query")?"user":"assistant";
        const text=(node.innerText||node.textContent||"").replace(/\\u00a0/g," ").trim();
        const key=role+"|"+text;
        if(!text||seen.has(key)) return null;
        seen.add(key);
        return {role,content:[{type:"text",text}],metadata:{}};
      }).filter(Boolean);
      return {schema_version:"1.0",source:{provider,url:location.href},title:document.title||"Captured conversation",created_at:new Date().toISOString(),messages,attachments:[],metadata:{capture_method:"direct_dom",capture_scope:"messages_available_in_page"}};
    }});
    if(!result?.messages?.length) throw new Error("Direct capture found no messages. Try the screen-sharing option below.");
    showCapture(result,"direct capture");
  } catch(error) { status.textContent=(error instanceof Error?error.message:"Capture failed.")+" You can try screen sharing below."; }
  finally { capture.disabled=false; }
});

screenCapture.addEventListener("click", async()=>{
  screenCapture.disabled=true;
  status.textContent="Opening Chrome’s screen-sharing picker…";
  try {
    stopScreenShare();
    screenStream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:"browser"},audio:false});
    const video=$("screen-preview");
    video.srcObject=screenStream;
    $("screen-preview-wrap").classList.remove("hidden");
    screenStream.getVideoTracks()[0].addEventListener("ended",stopScreenShare,{once:true});
    await new Promise(resolve=>{video.onloadedmetadata=resolve;});
    await video.play();
    // When the user chooses a browser tab in Chrome's picker, try reading that
    // tab's DOM as well. This preserves message roles and full page text where
    // the selected tab is exposed as the active tab.
    const [sharedTab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
    const sharedProvider=sharedTab?.url?providerFromUrl(sharedTab.url):null;
    if(sharedTab?.id && sharedProvider) {
      try {
        const [{result}]=await chrome.scripting.executeScript({target:{tabId:sharedTab.id},func:()=>{
          const host=location.hostname;
          const provider=host.includes("claude")?"claude":host.includes("gemini.google.com")?"gemini":"chatgpt";
          const selectors={chatgpt:'[data-message-author-role="user"],[data-message-author-role="assistant"]',claude:'[data-testid*="human"],[data-testid*="assistant"],[data-testid*="message"]',gemini:"user-query,model-response"};
          const candidates=[...document.querySelectorAll(selectors[provider])];
          const nodes=candidates.filter(node=>!candidates.some(other=>other!==node&&node.contains(other)&&other.innerText?.trim()));
          const seen=new Set();
          const messages=nodes.map(node=>{
            let role;
            if(provider==="chatgpt") role=node.getAttribute("data-message-author-role");
            else if(provider==="claude") { const label=(node.getAttribute("data-testid")||"")+" "+(node.getAttribute("aria-label")||""); role=/human|user/i.test(label)?"user":"assistant"; }
            else role=node.matches("user-query")?"user":"assistant";
            const text=(node.innerText||node.textContent||"").replaceAll(String.fromCharCode(160)," ").trim();
            const key=role+"|"+text;
            if(!text||seen.has(key)) return null;
            seen.add(key);
            return {role,content:[{type:"text",text}],metadata:{}};
          }).filter(Boolean);
          return {schema_version:"1.0",source:{provider,url:location.href},title:document.title||"Captured conversation",created_at:new Date().toISOString(),messages,attachments:[],metadata:{capture_method:"screen_share_assisted_dom",capture_scope:"messages_available_in_selected_tab"}};
        }});
        if(result?.messages?.length) {
          showCapture(result,"screen-share assisted capture");
          return;
        }
      } catch(e) { /* Continue to OCR fallback when tab DOM access is unavailable. */ }
    }
    const Detector=window.TextDetector;
    if(typeof Detector!=="function") {
      status.textContent="Screen sharing is active, but this Chrome build does not expose built-in OCR. Stop sharing and use direct capture, or copy the conversation text manually. No screenshot has been uploaded.";
      return;
    }
    status.textContent="Reading text from the shared tab…";
    const detector=new Detector();
    const canvas=document.createElement("canvas");
    canvas.width=video.videoWidth; canvas.height=video.videoHeight;
    canvas.getContext("2d").drawImage(video,0,0);
    const blocks=await detector.detect(canvas);
    const lines=blocks.map(b=>({text:cleanText(b.rawValue),y:b.boundingBox?.y??0,x:b.boundingBox?.x??0}))
      .filter(b=>b.text).sort((a,b)=>a.y-b.y||a.x-b.x);
    const text=lines.map(b=>b.text).join("\n");
    if(!text) throw new Error("OCR did not find readable text in the shared screen.");
    const messages=[{role:"user",content:[{type:"text",text:"Screen-captured conversation (visible text; speaker labels may be incomplete):\n"+text}],metadata:{}}];
    showCapture({schema_version:"1.0",source:{provider:"screen-share",url:"",},title:"Screen-shared conversation",created_at:new Date().toISOString(),messages,attachments:[],metadata:{capture_method:"screen_share_ocr",capture_scope:"visible_screen_only"}},"screen-share OCR");
  } catch(error) {
    status.textContent=error instanceof Error?error.message:"Screen sharing was cancelled or failed.";
    stopScreenShare();
  } finally { screenCapture.disabled=false; }
});
function stopScreenShare() {
  if(screenStream) screenStream.getTracks().forEach(track=>track.stop());
  screenStream=null;
  const video=$("screen-preview");
  if(video) video.srcObject=null;
  $("screen-preview-wrap").classList.add("hidden");
}
$("stop-screen").addEventListener("click",()=>{stopScreenShare();status.textContent="Screen sharing stopped.";});

transfer.addEventListener("click",async()=>{
  if(!captured) return;
  const nl=String.fromCharCode(10);
  const transcript=captured.messages.map(m=>m.role.toUpperCase()+":"+nl+m.content.map(c=>c.text||"[non-text content]").join(nl)).join(nl+nl);
  const prompt=[
    "Continue this conversation with full awareness of its prior context. Preserve user preferences, decisions, constraints, terminology, and unresolved tasks. Do not claim to have seen the original chat; treat this as supplied context.",
    "",
    "SOURCE: "+captured.source.provider,
    "TITLE: "+captured.title,
    "",
    "--- CONVERSATION ---",
    transcript,
    "",
    "--- END CONTEXT ---",
    "Please briefly confirm the context you understood, then continue with the user's latest request."
  ].join(nl);
  try { await navigator.clipboard.writeText(prompt); await chrome.tabs.create({url:targets[selectedTarget]}); status.textContent="Context copied and "+selectedTarget+" opened. Paste it into the new chat to continue."; }
  catch { status.textContent="Clipboard access failed. Check Chrome permissions and try again."; }
});
