import { NextRequest, NextResponse } from "next/server";

type Message = { role: "system" | "developer" | "user" | "assistant" | "tool"; content: Array<{ type: string; text?: string }> };
type Conversation = { schema_version: "1.0"; source: { provider: string; url?: string }; title: string; created_at: string; messages: Message[]; attachments?: unknown[]; metadata?: Record<string, unknown> };

export async function POST(request: NextRequest) {
  let input: Conversation;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  if (input?.schema_version !== "1.0" || !Array.isArray(input.messages) || input.messages.length === 0) {
    return NextResponse.json({ error: "A version 1.0 conversation with at least one message is required." }, { status: 422 });
  }
  const allowed = new Set(["system", "developer", "user", "assistant", "tool"]);
  if (input.messages.some((m) => !allowed.has(m.role) || !Array.isArray(m.content))) {
    return NextResponse.json({ error: "One or more messages have an invalid role or content shape." }, { status: 422 });
  }
  return NextResponse.json({ conversation: { ...input, attachments: input.attachments ?? [], metadata: input.metadata ?? {} }, message_count: input.messages.length });
}

export async function GET() {
  return NextResponse.json({ service: "contextbridge-next-api", status: "ok", version: "0.2.0" });
}
