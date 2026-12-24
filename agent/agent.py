"""
OfficeGuard Windows Agent v0.1.0 (PRD 2.1, 4.3)
- Outbound HTTPS only (no listening ports).
- No keyboard hook / keystroke logging.
- Records active app, window title, idle time, clipboard account-pattern events.
- Screenshots ONLY when a trigger is active (chat app, payment site, clipboard number, or watchlist).
- Offline SQLite queue if server is unreachable.
"""

import ctypes
import io
import json
import os
import re
import sqlite3
import sys
import threading
import time
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path

import mss
import pyperclip
import requests
from PIL import Image

AGENT_VERSION = "0.1.0"
APP_DIR = Path(os.environ.get("LOCALAPPDATA", ".")) / "OfficeGuard"
CONFIG_PATH = APP_DIR / "config.json"
QUEUE_DB = APP_DIR / "queue.db"

# Account/sensitive patterns (match server detect.ts)
CARD_RE = re.compile(r"\b(?:\d[ -]?){13,19}\b")
CNIC_RE = re.compile(r"\b\d{5}-?\d{7}-?\d\b")
ACCOUNT_HINT_RE = re.compile(
    r"(\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}\b|(?:\+92|0092|92|0)[\s-]?3\d{2}[\s-]?\d{7}\b|\b\d(?:[\s-]?\d){9,17}\b)",
    re.IGNORECASE,
)


def mask_sensitive(text: str) -> str:
    """Agent par hi card/CNIC mask — poora sensitive number kabhi server ko nahi jata (PRD 3.5)."""
    text = CARD_RE.sub(lambda m: f"[CARD ****{re.sub(r'\\D', '', m.group(0))[-4:]}]", text)
    text = CNIC_RE.sub(lambda m: f"[CNIC ****{re.sub(r'\\D', '', m.group(0))[-4:]}]", text)
    return text


def get_active_window() -> tuple[str, str]:
    """Active window title & process name via Win32 API."""
    if sys.platform != "win32":
        return ("unknown", "")
    user32 = ctypes.windll.user32
    hwnd = user32.GetForegroundWindow()
    if not hwnd:
        return ("", "")
    length = user32.GetWindowTextLengthW(hwnd)
    buf = ctypes.create_unicode_buffer(length + 1)
    user32.GetWindowTextW(hwnd, buf, length + 1)
    title = buf.value or ""

    pid = ctypes.c_ulong()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    app_name = f"pid:{pid.value}"
    try:
        import psutil  # optional
        app_name = psutil.Process(pid.value).name()
    except Exception:
        pass
    return (app_name, title)


def get_idle_seconds() -> int:
    if sys.platform != "win32":
        return 0

    class LASTINPUTINFO(ctypes.Structure):
        _fields_ = [("cbSize", ctypes.c_uint), ("dwTime", ctypes.c_uint)]

    lii = LASTINPUTINFO()
    lii.cbSize = ctypes.sizeof(LASTINPUTINFO)
    if ctypes.windll.user32.GetLastInputInfo(ctypes.byref(lii)):
        millis = ctypes.windll.kernel32.GetTickCount() - lii.dwTime
        return max(0, millis // 1000)
    return 0


def init_queue() -> sqlite3.Connection:
    APP_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(QUEUE_DB)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS pending_events (id INTEGER PRIMARY KEY AUTOINCREMENT, payload TEXT NOT NULL)"
    )
    conn.commit()
    return conn


def load_config() -> dict | None:
    if not CONFIG_PATH.exists():
        return None
    return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))


def save_config(cfg: dict) -> None:
    APP_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2), encoding="utf-8")


def register_interactive() -> dict:
    server = input("Server URL (e.g. https://officeguard.vercel.app): ").strip().rstrip("/")
    code = input("One-time Connect Code (e.g. OG-XXXX-XXXX): ").strip().upper()
    resp = requests.post(
        f"{server}/api/agent/register",
        json={"connectCode": code, "agentVersion": AGENT_VERSION},
        timeout=15,
    )
    resp.raise_for_status()
    data = resp.json()
    cfg = {
        "server": server,
        "laptopId": data["laptopId"],
        "token": data["token"],
        "mode": "SILENT",
        "watchlist": False,
        "screenshotIntervalSec": 60,
        "paymentDomains": [],
        "triggerApps": ["WhatsApp", "Telegram", "Slack", "Zoom", "Messenger"],
    }
    save_config(cfg)
    print(f"Registered laptop {data['name']} ({data['agentLabel']}).")
    return cfg


def capture_webp_bytes() -> bytes:
    with mss.mss() as sct:
        mon = sct.monitors[1]
        shot = sct.grab(mon)
        img = Image.frombytes("RGB", shot.size, shot.rgb)
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=75)
        return buf.getvalue()


def show_prevention_warning(message: str) -> None:
    """Prevention Mode (PRD 3.3): non-blocking Windows warning popup."""
    if sys.platform != "win32":
        print("[PREVENTION WARNING]", message)
        return
    threading.Thread(
        target=lambda: ctypes.windll.user32.MessageBoxW(0, message, "OfficeGuard Prevention Warning", 0x30),
        daemon=True,
    ).start()


def matches_any(haystack: str, needles: list[str]) -> bool:
    low = haystack.lower()
    return any(n.lower() in low for n in needles)


def run_agent() -> None:
    cfg = load_config()
    if not cfg:
        cfg = register_interactive()

    conn = init_queue()
    headers = {
        "Authorization": f"Bearer {cfg['token']}",
        "X-Agent-Version": AGENT_VERSION,
    }
    server = cfg["server"]

    last_heartbeat = 0.0
    last_config = 0.0
    last_shot = 0.0
    last_clip = ""
    last_window = ("", "")

    while True:
        now = time.time()
        iso_now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        # Refresh server config every 60s
        if now - last_config >= 60:
            try:
                r = requests.get(f"{server}/api/agent/config", headers=headers, timeout=10)
                if r.status_code == 200:
                    srv = r.json()
                    cfg.update(srv)
                    save_config(cfg)
                last_config = now
            except Exception:
                pass

        # Heartbeat every 45s
        if now - last_heartbeat >= 45:
            try:
                requests.post(f"{server}/api/agent/heartbeat", headers=headers, timeout=10)
                last_heartbeat = now
            except Exception:
                pass

        app_name, title = get_active_window()
        combined = f"{app_name} {title}"
        is_payment = matches_any(combined, cfg.get("paymentDomains", []))
        is_chat = matches_any(combined, cfg.get("triggerApps", []))

        queued_events = []
        if (app_name, title) != last_window:
            last_window = (app_name, title)
            queued_events.append(
                {
                    "type": "PAYMENT_SITE" if is_payment else "APP_SWITCH",
                    "appName": app_name[:200],
                    "windowTitle": mask_sensitive(title)[:500],
                    "startedAt": iso_now,
                }
            )

        # Clipboard check (no keyboard hook!)
        clip_trigger = False
        try:
            clip = pyperclip.paste() or ""
            if clip != last_clip and len(clip) <= 1000:
                last_clip = clip
                if ACCOUNT_HINT_RE.search(clip):
                    clip_trigger = True
                    queued_events.append(
                        {
                            "type": "CLIPBOARD",
                            "appName": app_name[:200],
                            "clipboardText": mask_sensitive(clip)[:1000],
                            "startedAt": iso_now,
                        }
                    )
        except Exception:
            pass

        # Enqueue locally first (offline-safe)
        for ev in queued_events:
            conn.execute("INSERT INTO pending_events (payload) VALUES (?)", (json.dumps(ev),))
        if queued_events:
            conn.commit()

        # Flush pending events batch
        rows = conn.execute("SELECT id, payload FROM pending_events ORDER BY id ASC LIMIT 50").fetchall()
        if rows:
            try:
                batch = [json.loads(r[1]) for r in rows]
                resp = requests.post(
                    f"{server}/api/agent/events",
                    headers=headers,
                    json={"events": batch},
                    timeout=10,
                )
                if resp.status_code == 200:
                    ids = [(r[0],) for r in rows]
                    conn.executemany("DELETE FROM pending_events WHERE id = ?", ids)
                    conn.commit()
                    data = resp.json()
                    for w in data.get("preventionWarnings", []):
                        show_prevention_warning(w.get("message", "Unrecognized payment account!"))
            except Exception:
                pass

        # Screenshot ONLY when trigger is active (PRD 2.1)
        trigger: str | None = None
        interval = max(15, int(cfg.get("screenshotIntervalSec", 60)))
        if clip_trigger:
            trigger = "CLIPBOARD"
        elif now - last_shot >= interval:
            if is_payment:
                trigger = "PAYMENT"
            elif is_chat:
                trigger = "CHAT_APP"
            elif cfg.get("watchlist"):
                trigger = "WATCHLIST"

        if trigger:
            last_shot = now
            try:
                img_bytes = capture_webp_bytes()
                u_resp = requests.post(
                    f"{server}/api/agent/screenshots/upload-url",
                    headers=headers,
                    json={
                        "trigger": trigger,
                        "contentType": "image/webp",
                        "capturedAt": iso_now,
                        "isPayment": is_payment,
                    },
                    timeout=10,
                )
                if u_resp.status_code == 200:
                    u_data = u_resp.json()
                    put_resp = requests.put(
                        u_data["uploadUrl"],
                        data=img_bytes,
                        headers={"Content-Type": "image/webp", "Connection": "close"},
                        timeout=30,
                    )
                    if put_resp.status_code in (200, 201, 204):
                        c_resp = requests.post(
                            f"{server}/api/agent/screenshots/complete",
                            headers=headers,
                            json={"screenshotId": u_data["screenshotId"]},
                            timeout=45,
                        )
                        print(f"[agent] screenshot ({trigger}) -> {c_resp.status_code}")
                    else:
                        print(f"[agent] upload failed: {put_resp.status_code} {put_resp.text[:120]}")
                else:
                    print(f"[agent] upload-url failed: {u_resp.status_code}")
            except Exception as exc:
                print(f"[agent] screenshot error: {exc}")

        time.sleep(2)


if __name__ == "__main__":
    run_agent()
