const DESTINATIONS = {
  chatgpt:"https://chatgpt.com/",
  claude:"https://claude.ai/new",
  gemini:"https://gemini.google.com/app"
};

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    input.setSelectionRange(0, input.value.length);
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    input.remove();
    return copied;
  }
}

export function buildTransferPrompt(conversation) {
  const nl = "\n";
  const transcript = conversation.messages.map(message =>
    message.role.toUpperCase() + ":" + nl +
    message.content.map(part => part.text || "[non-text content]").join(nl)
  ).join(nl + nl);

  return [
    "Continue this conversation with full awareness of its prior context. Preserve preferences, decisions, constraints, terminology, and unresolved tasks. Treat the following as supplied context; do not claim you personally saw the original chat.",
    "",
    "SOURCE: " + conversation.source.provider,
    "TITLE: " + conversation.title,
    "CAPTURED MESSAGES: " + conversation.messages.length,
    "",
    "--- CONVERSATION ---",
    transcript,
    "",
    "--- END CONTEXT ---",
    "Briefly confirm the context you understood, then continue with the user's latest request."
  ].join(nl);
}

export async function transferConversation(conversation, destination) {
  if (!DESTINATIONS[destination]) throw new Error("Unknown destination assistant.");
  const prompt = buildTransferPrompt(conversation);
  const copied = await copyToClipboard(prompt);
  const tab = await chrome.tabs.create({url:DESTINATIONS[destination]});
  return {copied, tabId:tab.id};
}