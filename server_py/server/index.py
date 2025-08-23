# index.py
import os
import json
import time
from collections import defaultdict, deque

from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

from chain import isActive
from aiProxy import callAI

# === DB ===
from db import db_session, engine
from models import init_db, Topic, Message, now_utc

init_db(engine)

app = Flask(__name__)
CORS(app)

# ===== 简单内存“日用量”统计（按地址） =====
_daily_usage = defaultdict(int)

def dayKey() -> str:
    d = time.gmtime()  # UTC
    return f"{d.tm_year}-{d.tm_mon}-{d.tm_mday}"

def addUsage(addr: str, chars: int) -> int:
    key = f"{dayKey()}:{(addr or '').lower()}"
    _daily_usage[key] += int(chars or 0)
    return _daily_usage[key]

# ===== IP 级限流（每分钟），等效 express-rate-limit =====
_RPM = int(os.getenv("RPM", "60"))
_WINDOW = 60.0
_ip_hits = defaultdict(deque)

def _check_rate(ip: str) -> bool:
    now = time.time()
    dq = _ip_hits[ip]
    while dq and now - dq[0] > _WINDOW:
        dq.popleft()
    if len(dq) >= _RPM:
        return False
    dq.append(now)
    return True

@app.before_request
def _limit_chat():
    if request.path == "/chat":
        ip = (request.headers.get("x-forwarded-for") or request.remote_addr or "unknown").split(",")[0].strip()
        if not _check_rate(ip):
            return jsonify({"ok": False, "msg": "Too many requests"}), 429

# ===== 健康检查 =====
@app.get("/health")
def health():
    return jsonify({"ok": True})

# ===== 查询访问状态（链上 Active 与当日已用） =====
@app.get("/access/status")
def access_status():
    address = str(request.args.get("address", "")).lower()
    if not address:
        return jsonify({"ok": False, "msg": "address required"}), 400
    active = isActive(address)
    used = _daily_usage.get(f"{dayKey()}:{address}", 0)
    daily_limit = int(os.getenv("DAILY_TOKENS", "20000"))
    return jsonify({"ok": True, "data": {"active": active, "used": used, "daily_limit": daily_limit}})

# ===== 主题：创建 / 列表 / 重命名 / 归档 =====

@app.post("/topics")
def create_topic():
    """
    创建主题：
    - Header: x-address: 0x...
    - Body: { "title": "xxx" }  可选；为空时用 "新的对话"
    """
    addr = str(request.headers.get("x-address", "")).lower()
    if not addr:
        return jsonify({"ok": False, "msg": "x-address required"}), 401

    body = request.get_json(silent=True) or {}
    title = (body.get("title") or "新的对话").strip()[:255]

    with db_session() as s:
        topic = Topic(wallet_address=addr, title=title)
        s.add(topic)
        s.flush()
        return jsonify({"ok": True, "data": {"topic_id": topic.id, "title": topic.title}})

@app.get("/topics")
def list_topics():
    """
    列出当前地址的主题（侧边栏用）：
    - Query: address=0x...
    - 返回按 updated_at desc 排序
    """
    addr = str(request.args.get("address", "")).lower()
    if not addr:
        return jsonify({"ok": False, "msg": "address required"}), 400

    with db_session() as s:
        rows = (
            s.query(Topic)
            .filter(Topic.wallet_address == addr, Topic.archived == False)
            .order_by(Topic.updated_at.desc())
            .all()
        )
        data = [
            {
                "id": t.id,
                "title": t.title,
                "updated_at": t.updated_at.isoformat() + "Z",
                "last_message_preview": t.last_message_preview,
            }
            for t in rows
        ]
        return jsonify({"ok": True, "data": data})

@app.patch("/topics/<int:topic_id>")
def rename_or_archive_topic(topic_id: int):
    """
    重命名或归档主题：
    - Header: x-address
    - Body: { "title": "...", "archived": true/false }
    """
    addr = str(request.headers.get("x-address", "")).lower()
    if not addr:
        return jsonify({"ok": False, "msg": "x-address required"}), 401

    body = request.get_json(silent=True) or {}
    with db_session() as s:
        t = s.get(Topic, topic_id)
        if not t or t.wallet_address != addr:
            return jsonify({"ok": False, "msg": "not found"}), 404
        if "title" in body and body["title"]:
            t.title = str(body["title"])[:255]
        if "archived" in body:
            t.archived = bool(body["archived"])
        t.updated_at = now_utc()
        return jsonify({"ok": True})

@app.delete("/topics/<int:topic_id>")
def delete_topic(topic_id: int):
    """
    软删除（归档）主题
    """
    addr = str(request.headers.get("x-address", "")).lower()
    if not addr:
        return jsonify({"ok": False, "msg": "x-address required"}), 401

    with db_session() as s:
        t = s.get(Topic, topic_id)
        if not t or t.wallet_address != addr:
            return jsonify({"ok": False, "msg": "not found"}), 404
        t.archived = True
        t.updated_at = now_utc()
        return jsonify({"ok": True})

# ===== 消息：按主题拉取 =====

@app.get("/messages")
def list_messages():
    """
    获取主题消息：
    - Query: topic_id=123
    - Header: x-address: 0x...
    - 可加分页: limit, before_id
    """
    addr = str(request.headers.get("x-address", "")).lower()
    topic_id = int(request.args.get("topic_id", "0"))
    if not addr:
        return jsonify({"ok": False, "msg": "x-address required"}), 401
    if not topic_id:
        return jsonify({"ok": False, "msg": "topic_id required"}), 400

    limit = min(int(request.args.get("limit", "100")), 200)
    before_id = int(request.args.get("before_id", "0"))

    with db_session() as s:
        t = s.get(Topic, topic_id)
        if not t or t.wallet_address != addr:
            return jsonify({"ok": False, "msg": "not found"}), 404

        q = s.query(Message).filter(Message.topic_id == topic_id)
        if before_id:
            q = q.filter(Message.id < before_id)
        q = q.order_by(Message.id.asc()).limit(limit)

        rows = q.all()
        data = [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "created_at": m.created_at.isoformat() + "Z",
            }
            for m in rows
        ]
        return jsonify({"ok": True, "data": data})

# ===== 聊天：校验地址→链上资格→配额→存库→转发 DeepSeek =====

@app.post("/chat")
def chat():
    try:
        addr = str(request.headers.get("x-address", "")).lower()
        if not addr:
            return jsonify({"ok": False, "msg": "x-address required"}), 401

        # 链上资格
        active = isActive(addr)
        if not active:
            return jsonify({"ok": False, "msg": "not active"}), 403

        body = request.get_json(silent=True) or {}
        messages = body.get("messages")
        messages = messages if isinstance(messages, list) else []
        topic_id = body.get("topic_id")  # 可为空：首次聊天自动创建主题
        model = body.get("model") or "deepseek-chat"
        max_tokens = body.get("max_tokens") or 1024
        temperature = 0.7 if body.get("temperature") is None else body.get("temperature")

        # —— 估算用量
        est_chars = len(json.dumps(messages, ensure_ascii=False))
        used = addUsage(addr, est_chars)
        limit_ = int(os.getenv("DAILY_TOKENS", "20000"))
        if used > limit_:
            return jsonify({"ok": False, "msg": "daily limit exceeded"}), 429

        # —— 持久化：创建主题（如无）
        with db_session() as s:
            if not topic_id:
                # 取用户最新一句作为默认标题
                title = "新的对话"
                for m in reversed(messages):
                    if isinstance(m, dict) and m.get("role") == "user" and m.get("content"):
                        title = str(m["content"]).strip().splitlines()[0][:40] or "新的对话"
                        break
                t = Topic(wallet_address=addr, title=title)
                s.add(t)
                s.flush()
                topic_id = t.id
            else:
                t = s.get(Topic, int(topic_id))
                if not t or t.wallet_address != addr:
                    return jsonify({"ok": False, "msg": "topic not found"}), 404

            # 写入用户消息
            for m in messages:
                if not isinstance(m, dict):
                    continue
                role = m.get("role")
                content = m.get("content")
                if role in ("user", "system") and content:
                    s.add(Message(topic_id=topic_id, role=role, content=str(content), char_count=len(str(content))))
            t.updated_at = now_utc()
            if messages:
                last_user = None
                for m in reversed(messages):
                    if m.get("role") == "user" and m.get("content"):
                        last_user = m["content"]
                        break
                if last_user:
                    t.last_message_preview = str(last_user)[:200]

        # —— 调用上游
        data = callAI(model=model, messages=messages, max_tokens=max_tokens, temperature=temperature)
        reply = ""
        try:
            # 兼容 OpenAI 格式
            reply = data["choices"][0]["message"]["content"]
        except Exception:
            pass

        # —— 持久化：写入助手消息
        if reply:
            with db_session() as s:
                t = s.get(Topic, int(topic_id))
                if t and t.wallet_address == addr:
                    s.add(Message(topic_id=topic_id, role="assistant", content=reply, char_count=len(reply)))
                    t.updated_at = now_utc()
                    t.last_message_preview = reply[:200]

        return jsonify({"ok": True, "data": {"topic_id": topic_id, "reply": reply, "raw": data}})
    except Exception as e:
        detail = getattr(getattr(e, "response", None), "text", None) or getattr(e, "args", [str(e)])[0]
        print("[chat error]", detail)
        return jsonify({"ok": False, "msg": "upstream error"}), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8787"))
    app.run(host="0.0.0.0", port=port)
