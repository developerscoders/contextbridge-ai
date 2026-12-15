from datetime import datetime, timezone, timedelta
from typing import Any, Literal
from uuid import uuid4
import json, os, secrets, sqlite3

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

DB = os.getenv("DATABASE_PATH", "contextbridge.db")
app = FastAPI(title="ContextBridge API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["GET","POST"], allow_headers=["Content-Type"])

class Message(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid4()))
    role: Literal["system","developer","user","assistant","tool"]
    content: list[dict[str, Any]]
    created_at: datetime | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)

class Conversation(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    id: str = Field(default_factory=lambda: str(uuid4()))
    source: dict[str, Any]
    title: str = "Untitled conversation"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    messages: list[Message]
    attachments: list[dict[str, Any]] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)

def connect():
    c = sqlite3.connect(DB)
    c.execute("CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, payload TEXT NOT NULL)")
    c.execute("CREATE TABLE IF NOT EXISTS shares (token TEXT PRIMARY KEY, cid TEXT NOT NULL, expires TEXT)")
    c.commit()
    return c

def persist(conv: Conversation):
    with connect() as c:
        c.execute("INSERT OR REPLACE INTO conversations VALUES (?,?)", (conv.id, conv.model_dump_json()))

def fetch(cid: str):
    with connect() as c:
        row = c.execute("SELECT payload FROM conversations WHERE id=?", (cid,)).fetchone()
    if not row:
        raise HTTPException(404, "Conversation not found")
    return json.loads(row[0])

@app.get("/health")
def health():
    return {"status":"ok","service":"contextbridge-api","version":"0.1.0"}

@app.post("/v1/conversations", status_code=201)
def import_conversation(conv: Conversation):
    persist(conv)
    return {"id":conv.id,"message_count":len(conv.messages)}

@app.get("/v1/conversations/{cid}")
def get_conversation(cid: str):
    return fetch(cid)

@app.get("/v1/conversations/{cid}/export.md", response_class=PlainTextResponse)
def export_markdown(cid: str):
    data = fetch(cid)
    lines = [f"# {data['title']}", "", f"Source: {data['source'].get('provider','unknown')}", ""]
    for msg in data["messages"]:
        lines.extend([f"## {msg['role'].title()}", ""])
        lines.extend(part.get("text", "[attachment]") for part in msg["content"])
        lines.append("")
    return "\n".join(lines)

@app.post("/v1/shares", status_code=201)
def create_share(body: dict):
    conv = Conversation.model_validate(body["conversation"])
    hours = body.get("expires_in_hours", 168)
    if hours is not None and not 1 <= hours <= 8760:
        raise HTTPException(422, "expires_in_hours must be between 1 and 8760, or null")
    persist(conv)
    token = secrets.token_urlsafe(24)
    expiry = (datetime.now(timezone.utc)+timedelta(hours=hours)).isoformat() if hours else None
    with connect() as c:
        c.execute("INSERT INTO shares VALUES (?,?,?)", (token,conv.id,expiry))
    return {"token":token,"url":f"/v1/shares/{token}","expires_at":expiry}

@app.get("/v1/shares/{token}")
def resolve_share(token: str):
    with connect() as c:
        row = c.execute("SELECT cid,expires FROM shares WHERE token=?", (token,)).fetchone()
    if not row or (row[1] and datetime.fromisoformat(row[1]) < datetime.now(timezone.utc)):
        raise HTTPException(404, "Share link is invalid or expired")
    return fetch(row[0])
