"use client";

import { useEffect, useMemo, useState } from "react";

type Message = { role: string; content: Array<{ type: string; text?: string }> };
type Conversation = { schema_version?: string; source?: { provider?: string; url?: string }; title?: string; created_at?: string; messages: Message[] };

const samples: Conversation[] = [
  { schema_version:"1.0", source:{provider:"chatgpt"}, title:"Product strategy — ContextBridge", created_at:new Date().toISOString(), messages:[{role:"user",content:[{type:"text",text:"Help me design a privacy-first way to move my AI conversations."}]},{role:"assistant",content:[{type:"text",text:"Start with explicit capture, a universal format, and user-reviewed transfer. Keep the workflow local-first."}]}] },
  { schema_version:"1.0", source:{provider:"claude"}, title:"Architecture notes", created_at:new Date().toISOString(), messages:[{role:"user",content:[{type:"text",text:"Compare a Chrome side panel with a standalone dashboard."}]},{role:"assistant",content:[{type:"text",text:"Use the side panel for in-context actions and the dashboard for organizing, searching, and exporting."}]}] },
];

const providerName = (p?:string) => ({chatgpt:"ChatGPT",claude:"Claude",gemini:"Gemini"}[p || ""] || "Imported");

export default function Home() {
  const [items,setItems] = useState<Conversation[]>([]);
  const [active,setActive] = useState(0);
  const [query,setQuery] = useState("");
  const [notice,setNotice] = useState("Your workspace is stored locally in this browser.");
  const [importText,setImportText] = useState("");
  const [showImport,setShowImport] = useState(false);\n  const [hydrated,setHydrated] = useState(false);

  useEffect(() => {
    try { const raw=localStorage.getItem("contextbridge.vault.v1"); setItems(raw ? JSON.parse(raw) : samples); }
    catch { setItems(samples); }
  },[]);
  useEffect(() => { if(hydrated) localStorage.setItem("contextbridge.vault.v1",JSON.stringify(items)); },[items,hydrated]);

  const filtered = useMemo(()=>items.filter(x=>(x.title||"Untitled conversation").toLowerCase().includes(query.toLowerCase()) || providerName(x.source?.provider).toLowerCase().includes(query.toLowerCase())),[items,query]);
  const current = filtered[Math.min(active,Math.max(0,filtered.length-1))];
  const totalMessages = items.reduce((n,c)=>n+c.messages.length,0);
  const transfer = async (target:string) => {
    if(!current) return;
    const transcript=current.messages.map(m=>m.role.toUpperCase()+":\n"+m.content.map(c=>c.text||"[attachment]").join("\n")).join("\n\n");
    const prompt="Continue this conversation with full awareness of the context below. Preserve decisions, preferences, constraints, and unresolved tasks. Treat this as user-provided context; do not claim to have seen the original chat.\n\nSOURCE: "+providerName(current.source?.provider)+"\nTITLE: "+(current.title||"Untitled conversation")+"\n\n--- CONTEXT ---\n"+transcript+"\n--- END CONTEXT ---\n\nFirst briefly confirm what you understood, then continue.";
    await navigator.clipboard.writeText(prompt);
    window.open(({chatgpt:"https://chatgpt.com/",claude:"https://claude.ai/new",gemini:"https://gemini.google.com/app"} as Record<string,string>)[target],"_blank","noopener,noreferrer");
    setNotice("Context copied. "+providerName(target)+" opened in a new tab — paste to continue.");
  };
  const importConversation=()=>{
    try {
      const parsed=JSON.parse(importText) as Conversation;
      if(!Array.isArray(parsed.messages)||!parsed.messages.length) throw new Error("The file must contain a non-empty messages array.");
      setItems(prev=>[{...parsed,title:parsed.title||"Imported conversation"},...prev]); setActive(0); setImportText(""); setShowImport(false); setNotice("Conversation imported into your local vault.");
    } catch(e) { setNotice(e instanceof Error?e.message:"Could not import this conversation."); }
  };
  const exportCurrent=()=>{
    if(!current) return;
    const blob=new Blob([JSON.stringify(current,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=(current.title||"conversation").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".json"; a.click(); URL.revokeObjectURL(url);
    setNotice("Conversation exported as Universal Conversation Format JSON.");
  };

  return <main className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-mark">C</span><span>contextbridge<span className="brand-ai">AI</span><small>CONVERSATION WORKSPACE</small></span></a>
      <div className="nav-label">WORKSPACE</div>
      <button className="nav-item active"><span>▦</span> Overview</button>
      <button className="nav-item" onClick={()=>setNotice("Your conversation vault is shown in the center panel.")}><span>▤</span> Conversation vault <em>{items.length}</em></button>
      <button className="nav-item" onClick={()=>setShowImport(true)}><span>⇧</span> Import conversation</button>
      <div className="nav-label nav-gap">TOOLS</div>
      <button className="nav-item" onClick={()=>setNotice("Choose a conversation, then select a destination assistant to transfer.")}><span>⇄</span> Context transfer</button>
      <button className="nav-item" onClick={()=>setNotice("The Chrome side panel is the fastest way to capture the active AI tab.")}><span>⌘</span> Browser extension</button>
      <div className="sidebar-bottom"><div className="privacy-icon">◈</div><b>Private by default</b><p>Your vault stays in this browser. Nothing syncs to a server.</p><a href="https://github.com/developerscoders/contextbridge-ai" target="_blank" rel="noreferrer">Open-source project ↗</a></div>
      <div className="profile"><div className="avatar">CB</div><div><b>Personal workspace</b><small>Local session</small></div><span className="online-dot"/></div>
    </aside>

    <section className="main-area">
      <header className="topbar"><div className="breadcrumbs">Workspace <span>/</span> <b>Overview</b></div><div className="top-actions"><span className="local-status"><i/> LOCAL STORAGE</span><button className="outline-btn" onClick={()=>setShowImport(true)}>＋ Import</button><a className="github-btn" href="https://github.com/developerscoders/contextbridge-ai" target="_blank" rel="noreferrer">GitHub ↗</a></div></header>
      <div className="content">
        <section className="welcome"><div><div className="kicker">YOUR AI, YOUR CONTEXT</div><h1>Good thinking should<br/><span>travel with you.</span></h1><p>Keep your conversations portable. Capture from one assistant, review what matters, and continue anywhere.</p></div><div className="hero-orbit"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core">C</div><span className="orbit-node node-chat">✳</span><span className="orbit-node node-claude">✦</span><span className="orbit-node node-gem">✧</span></div></section>

        <section className="stats">
          <article className="stat-card"><span className="stat-icon violet">▤</span><div><small>SAVED CONVERSATIONS</small><strong>{items.length}</strong><span>In your local vault</span></div></article>
          <article className="stat-card"><span className="stat-icon blue">☷</span><div><small>MESSAGES CAPTURED</small><strong>{totalMessages}</strong><span>Across all conversations</span></div></article>
          <article className="stat-card"><span className="stat-icon green">⇄</span><div><small>SUPPORTED ASSISTANTS</small><strong>03</strong><span>ChatGPT · Claude · Gemini</span></div></article>
        </section>

        <section className="workspace-grid">
          <article className="surface vault">
            <div className="surface-heading"><div><h2>Conversation vault</h2><p>Your recent conversations, all in one place.</p></div><button className="text-btn" onClick={()=>setShowImport(true)}>＋ Add conversation</button></div>
            <div className="searchbox"><span>⌕</span><input value={query} onChange={e=>{setQuery(e.target.value);setActive(0)}} placeholder="Search conversations or assistants…"/></div>
            <div className="conversation-list">{filtered.length?filtered.map((item,i)=><button key={i} className={"conversation-row "+(current===item?"selected":"")} onClick={()=>setActive(i)}><span className={"provider-icon "+(item.source?.provider||"other")}>{item.source?.provider==="chatgpt"?"✳":item.source?.provider==="claude"?"✦":"✧"}</span><span className="conversation-meta"><b>{item.title||"Untitled conversation"}</b><small>{providerName(item.source?.provider)} <i>·</i> {item.messages.length} messages</small></span><span className="row-arrow">›</span></button>):<div className="empty-state">No conversations yet. Import a UCF JSON file or capture one from the browser side panel.</div>}</div>
            <div className="vault-footer"><span>Showing {filtered.length} of {items.length} conversations</span><button onClick={()=>setItems([])}>Clear local vault</button></div>
          </article>

          <article className="surface detail">
            <div className="surface-heading"><div><h2>Context preview</h2><p>Review before you move it.</p></div><span className="review-tag"><i/> READY</span></div>
            {current?<><div className="detail-title"><span className={"provider-icon large "+(current.source?.provider||"other")}>{current.source?.provider==="chatgpt"?"✳":current.source?.provider==="claude"?"✦":"✧"}</span><div><b>{current.title||"Untitled conversation"}</b><small>{providerName(current.source?.provider)} · {current.messages.length} messages</small></div></div><div className="message-preview">{current.messages.slice(-3).map((m,i)=><div className="message" key={i}><span className={m.role==="user"?"role-user":"role-ai"}>{m.role==="user"?"YOU":"ASSISTANT"}</span><p>{m.content.map(c=>c.text||"").join(" ").slice(0,210)}{m.content.map(c=>c.text||"").join(" ").length>210?"…":""}</p></div>)}</div><button className="export-btn" onClick={exportCurrent}>↓ Export UCF JSON</button><div className="transfer-block"><div><b>Continue this conversation</b><small>Choose your next assistant</small></div><div className="target-buttons"><button onClick={()=>transfer("chatgpt")}><span className="mini-chat">✳</span> ChatGPT ↗</button><button onClick={()=>transfer("claude")}><span className="mini-claude">✦</span> Claude ↗</button><button onClick={()=>transfer("gemini")}><span className="mini-gem">✧</span> Gemini ↗</button></div></div></>:<div className="empty-state">Select a conversation to preview and transfer it.</div>}
          </article>
        </section>
        <div className="notice"><span>◈</span>{notice}</div>
        <footer className="app-footer"><span>ContextBridge AI · Built for conversation portability</span><span>Free forever · Local-first · Open source</span></footer>
      </div>
    </section>
    {showImport&&<div className="modal-backdrop" onClick={()=>setShowImport(false)}><section className="import-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowImport(false)}>×</button><div className="kicker">UNIVERSAL CONVERSATION FORMAT</div><h2>Import a conversation</h2><p>Paste a ContextBridge JSON export. Your content stays in this browser.</p><textarea value={importText} onChange={e=>setImportText(e.target.value)} placeholder={'{ "schema_version": "1.0", "messages": [...] }'}/><div className="modal-actions"><button className="outline-btn" onClick={()=>setShowImport(false)}>Cancel</button><button className="github-btn" onClick={importConversation}>Import to vault</button></div></section></div>}
  </main>;
}
