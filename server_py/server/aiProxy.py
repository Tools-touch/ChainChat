# aiProxy.py
import os
import requests

DEEPSEEK_URL = "https://api.deepseek.com/chat/completions"

def callAI(arg=None, **kwargs):
    """
    兼容两种调用方式：
      1) callAI({"model": "...", "messages": [...]})
      2) callAI(model="...", messages=[...], max_tokens=..., temperature=...)
    返回上游 JSON。
    """
    # 组装 payload
    if isinstance(arg, dict):
        payload = dict(arg)  # 复制一份
        # 补默认值
        payload.setdefault("model", "deepseek-chat")
        payload.setdefault("messages", [])
        payload.setdefault("max_tokens", 1024)
        payload.setdefault("temperature", 0.7)
        payload.setdefault("stream", False)
    else:
        payload = {
            "model": kwargs.get("model", "deepseek-chat"),
            "messages": kwargs.get("messages", []) or [],
            "max_tokens": kwargs.get("max_tokens", 1024),
            "temperature": kwargs.get("temperature", 0.7),
            "stream": False,
        }

    key = os.getenv("DEEPSEEK_KEY")
    if not key:
        raise RuntimeError("DEEPSEEK_KEY missing in environment")

    r = requests.post(
        DEEPSEEK_URL,
        json=payload,
        headers={"Authorization": f"Bearer {key}"},
        timeout=60,
    )
    r.raise_for_status()
    return r.json()
