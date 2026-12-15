import {captureActiveConversation, formatDiagnostics, requestCapturePermissions} from "./modules/capture.js";
import {transferConversation} from "./modules/transfer.js";

let capturedConversation = null;
let selectedTarget = "claude";
const $ = id => document.getElementById(id);
const captureButton = $("capture");
const transferButton = $("transfer");
const status = $("status");
const preview = $("preview");
const diagnostics = $("diagnostics");
const diagnosticsWrap = $("diagnostics-wrap");

document.querySelectorAll(".target").forEach(button => button.addEventListener("click", () => {
  selectedTarget = button.dataset.target;
  document.querySelectorAll(".target").forEach(item => item.classList.toggle("active", item === button));
}));
document.querySelector('[data-target="claude"]').classList.add("active");

function renderDiagnostics(report) {
  diagnostics.textContent = JSON.stringify(report, null, 2);
  diagnosticsWrap.classList.remove("hidden");
}

function renderConversation(conversation) {
  capturedConversation = conversation;
  chrome.storage.local.set({lastCapturedConversation:conversation});
  $("provider").textContent = conversation.source.provider.toUpperCase();
  $("message-count").textContent = conversation.messages.length + " messages";
  preview.textContent = conversation.messages.slice(-10).map(message =>
    message.role.toUpperCase() + ": " + message.content.map(part => part.text || "").join(" ")
  ).join("\n\n");
  $("preview-wrap").classList.remove("hidden");
  transferButton.disabled = false;
}

captureButton.addEventListener("click", async () => {
  captureButton.disabled = true;
  transferButton.disabled = true;
  status.textContent = "Requesting permission and inspecting the active AI tab…";
  diagnosticsWrap.classList.add("hidden");
  try {
    // Permission request starts synchronously within this click gesture.
    const permissionPromise = requestCapturePermissions();
    const granted = await permissionPromise;
    if (!granted) throw new Error("Site access was declined. Allow access to the supported AI sites in Chrome and try again.");

    status.textContent = "Scanning the conversation. Long chats may take several seconds…";
    const {tab, result} = await captureActiveConversation();
    renderDiagnostics(formatDiagnostics(result, tab));
    if (!result.ok || !result.messages?.length) {
      throw new Error("No messages were extracted. Expand Diagnostics below to see the page and selector results.");
    }
    renderConversation(result);
    status.textContent = "Captured " + result.messages.length + " messages from " + result.source.provider + ". Review the transcript before transferring.";
  } catch (error) {
    status.textContent = (error?.message || String(error)) + " No conversation text was uploaded.";
    if (!diagnosticsWrap.classList.contains("hidden")) {
      let report = {};
      try { report = JSON.parse(diagnostics.textContent); } catch {}
      report.captureError = error?.message || String(error);
      renderDiagnostics(report);
    } else {
      renderDiagnostics({captureError:error?.message || String(error), note:"No page result was returned. Check the active tab, site permission, and extension errors at chrome://extensions."});
    }
  } finally {
    captureButton.disabled = false;
    transferButton.disabled = !capturedConversation;
  }
});

transferButton.addEventListener("click", async () => {
  if (!capturedConversation) return;
  transferButton.disabled = true;
  status.textContent = "Copying context and opening " + selectedTarget + "…";
  try {
    const result = await transferConversation(capturedConversation, selectedTarget);
    status.textContent = result.copied
      ? "Context copied and " + selectedTarget + " opened. Paste it into the new chat."
      : selectedTarget + " opened, but Chrome blocked clipboard access. Your captured conversation remains available in this panel.";
  } catch (error) {
    status.textContent = "Transfer failed: " + (error?.message || String(error));
  } finally {
    transferButton.disabled = false;
  }
});