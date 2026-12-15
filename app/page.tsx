"use client";

const providers = ["ChatGPT", "Claude", "Gemini"];

export default function Home() {
  return <main className="shell">
    <header className="top">
      <div className="brand"><div className="logo">C</div>ContextBridge AI</div>
      <span className="pill">Free · Local-first · Open source</span>
    </header>
    <section className="hero">
      <div className="eyebrow">Your AI conversations. Without borders.</div>
      <h1>Take your context<br/>wherever you think.</h1>
      <p>Move useful conversations between AI assistants. Capture only what you choose, keep control of your data, and continue in the tool you prefer.</p>
    </section>
    <section className="grid">
      <article className="panel">
        <h2>Start with the Chrome side panel</h2>
        <p className="sub">Open the extension while you're on an AI chat. ContextBridge reads the visible conversation only after you press Capture.</p>
        <div className="steps">
          <div className="step"><div className="num">1</div><div><b>Open a conversation</b><span>Use ChatGPT, Claude, or Gemini in your current tab.</span></div></div>
          <div className="step"><div className="num">2</div><div><b>Capture what matters</b><span>Review the extracted messages before transferring. Nothing is uploaded automatically.</span></div></div>
          <div className="step"><div className="num">3</div><div><b>Continue with another AI</b><span>Choose a destination. We prepare a context prompt and open the destination for you.</span></div></div>
        </div>
        <div className="actions"><a className="primary" href="https://github.com/developerscoders/contextbridge-ai">View source on GitHub ↗</a><a className="secondary" href="https://github.com/developerscoders/contextbridge-ai#local-setup">Installation guide</a></div>
      </article>
      <aside className="panel">
        <h2>Supported assistants</h2>
        <p className="sub">Initial provider support</p>
        {providers.map((p)=><div className="provider" key={p}><span>{p}</span><span><i className="dot"/>Capture & transfer</span></div>)}
        <div className="callout">No paid model API is required for capture or transfer. ContextBridge packages the conversation into a portable prompt; the destination assistant handles the next response.</div>
      </aside>
    </section>
    <div className="footer">ContextBridge AI · User-controlled conversation portability · Provider page layouts may change.</div>
  </main>;
}
