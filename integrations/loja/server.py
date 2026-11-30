"""Isolated storefront sandbox. All monetary amounts are integer centavos."""

import hashlib
import hmac
import http.client
import ipaddress
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import urllib.error
import urllib.request
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CATALOG = json.loads(
    Path(os.getenv("CATALOG", ROOT / "../../loja/catalogo.json")).read_text(
        encoding="utf-8"
    )
)
ITEMS = {p["id"]: p for p in CATALOG}
DB = os.getenv("STORE_DB", "/data/loja.sqlite3")
ORIGINS = set(os.getenv("STORE_ORIGIN", "https://juanblack1.github.io").split(","))
LIMIT = 12
PREFIX = "/portfolio/loja-lab/"
MAX_AI = threading.BoundedSemaphore(3)
EDGE = [ipaddress.ip_network(n) for n in os.getenv("TRUSTED_CDN", "").split(",") if n]


def connect():
    db = sqlite3.connect(DB, timeout=6)
    db.row_factory = sqlite3.Row
    return db


def init():
    with closing(connect()) as db, db:
        db.execute("PRAGMA journal_mode=WAL")
        db.executescript("""
        CREATE TABLE IF NOT EXISTS visitors (id TEXT PRIMARY KEY, touched INTEGER);
        CREATE TABLE IF NOT EXISTS limits (day INTEGER, key TEXT, n INTEGER, PRIMARY KEY(day,key));
        CREATE TABLE IF NOT EXISTS orders (visitor TEXT, rid TEXT, body TEXT, PRIMARY KEY(visitor,rid));
        CREATE TABLE IF NOT EXISTS turns (visitor TEXT, rid TEXT, started INTEGER, question TEXT, answer TEXT, PRIMARY KEY(visitor,rid));
        CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, value TEXT);
        CREATE INDEX IF NOT EXISTS orders_by_visitor ON orders(visitor);
        """)
        db.execute(
            "INSERT OR IGNORE INTO settings VALUES('salt',?)", (secrets.token_hex(32),)
        )
        return bytes.fromhex(
            db.execute("SELECT value FROM settings WHERE id='salt'").fetchone()[0]
        )


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


class Problem(Exception):
    def __init__(self, status, msg):
        self.status, self.msg = status, msg


def count(db, day, key):
    row = db.execute(
        "SELECT n FROM limits WHERE day=? AND key=?", (day, key)
    ).fetchone()
    return row[0] if row else 0


def bump(db, day, key, amount=1):
    db.execute(
        "INSERT INTO limits VALUES(?,?,?) ON CONFLICT(day,key) DO UPDATE SET n=n+excluded.n",
        (day, key, amount),
    )


def budget(db, visitor, net):
    day = int(time.time()) // 86400
    remaining = max(
        0,
        min(
            LIMIT - count(db, day, visitor),
            96 - count(db, day, net),
            480 - count(db, day, "global"),
        ),
    )
    return {"remaining": remaining, "limit": LIMIT, "reset": (day + 1) * 86400}


def records(db, visitor):
    return [
        json.loads(r[0])
        for r in db.execute(
            "SELECT body FROM orders WHERE visitor=? ORDER BY rowid DESC", (visitor,)
        )
    ]


def stock(orders):
    available = {p["id"]: p["stock"] for p in CATALOG}
    for order in orders:
        if order["status"] != "Cancelado":
            for line in order["lines"]:
                available[line["id"]] -= line["qty"]
    return available


def state(db, visitor, net):
    orders = records(db, visitor)
    turns = db.execute(
        "SELECT question,answer FROM (SELECT rowid,question,answer FROM turns WHERE visitor=? AND answer IS NOT NULL ORDER BY rowid DESC LIMIT 5) ORDER BY rowid",
        (visitor,),
    )
    return {
        "orders": orders,
        "stock": stock(orders),
        "quota": budget(db, visitor, net),
        "history": [{"question": r[0], "answer": r[1]} for r in turns],
    }


def request_id(payload):
    rid = payload.get("requestId")
    if not isinstance(rid, str) or not re.fullmatch(r"[a-fA-F0-9-]{36}", rid):
        raise Problem(400, "Tente a operação novamente.")
    return rid


def lines(raw, available=None):
    if not isinstance(raw, list) or len(raw) > len(ITEMS):
        raise Problem(400, "Confira os itens da sacola.")
    result, seen = [], set()
    for entry in raw:
        if not isinstance(entry, dict):
            raise Problem(400, "Item inválido.")
        pid, qty = entry.get("id"), entry.get("qty")
        if (
            not isinstance(pid, str)
            or pid not in ITEMS
            or pid in seen
            or type(qty) is not int
            or not 1 <= qty <= ITEMS[pid]["stock"]
        ):
            raise Problem(400, "Quantidade ou produto inválido.")
        if available is not None and qty > available[pid]:
            raise Problem(409, "O estoque mudou. Atualize as quantidades da sacola.")
        result.append({"id": pid, "qty": qty})
        seen.add(pid)
    return result


def checkout(db, visitor, payload):
    rid = request_id(payload)
    existing = db.execute(
        "SELECT body FROM orders WHERE visitor=? AND rid=?", (visitor, rid)
    ).fetchone()
    if existing:
        return json.loads(existing[0])
    prior = records(db, visitor)
    if len(prior) >= 50:
        raise Problem(429, "Este visitante atingiu 50 pedidos de teste.")
    cart = lines(payload.get("cart"), stock(prior))
    if not cart:
        raise Problem(400, "Adicione um item antes de finalizar.")
    coupon, delivery, payment = (
        payload.get("coupon"),
        payload.get("delivery"),
        payload.get("payment"),
    )
    if (
        coupon not in ("", "ORBITA10")
        or delivery not in ("retirada", "entrega")
        or payment not in ("aprovar", "recusar")
    ):
        raise Problem(400, "Confira cupom, entrega e pagamento de teste.")
    if payment == "recusar":
        raise Problem(
            422,
            "Pagamento de teste recusado. A sacola foi preservada. Escolha aprovação para tentar novamente.",
        )
    subtotal = sum(ITEMS[r["id"]]["price"] * r["qty"] for r in cart)
    discount = (subtotal + 5) // 10 if coupon else 0
    shipping = 1490 if delivery == "entrega" and subtotal < 25000 else 0
    order = {
        "id": "OS-" + secrets.token_hex(5).upper(),
        "at": int(time.time()),
        "status": "Confirmado",
        "lines": cart,
        "subtotal": subtotal,
        "discount": discount,
        "shipping": shipping,
        "total": subtotal - discount + shipping,
        "delivery": delivery,
    }
    db.execute("INSERT INTO orders VALUES(?,?,?)", (visitor, rid, json.dumps(order)))
    return order


def update_order(db, visitor, payload):
    oid, action = payload.get("id"), payload.get("action")
    if not isinstance(oid, str) or action not in ("enviar", "cancelar"):
        raise Problem(400, "Ação inválida.")
    for row in db.execute("SELECT rid,body FROM orders WHERE visitor=?", (visitor,)):
        o = json.loads(row["body"])
        if o["id"] == oid:
            if o["status"] != "Confirmado":
                raise Problem(409, "O pedido já foi atualizado.")
            o["status"] = (
                (
                    "Disponível para retirada"
                    if o["delivery"] == "retirada"
                    else "Enviado"
                )
                if action == "enviar"
                else "Cancelado"
            )
            db.execute(
                "UPDATE orders SET body=? WHERE visitor=? AND rid=?",
                (json.dumps(o), visitor, row["rid"]),
            )
            return
    raise Problem(404, "Pedido não encontrado.")


def ask_model(question, history, context):
    system = (
        "Você é a assistente de compras da loja fictícia Órbita Supply, uma homologação da VJHTECH. "
        "Responda em português brasileiro, sem Markdown complexo, até 90 palavras. Use só os dados fornecidos. "
        "Preço em centavos. Cupom ORBITA10 dá 10% nos itens. Retirada grátis; entrega R$ 14,90, grátis a partir de R$ 250 de subtotal antes do cupom. "
        "Na Sacola pode simular aprovação ou recusa, sem cartão, cobrança ou envio real. Em Pedidos pode simular envio/retirada ou cancelar pedido confirmado. "
        "Ajude a comparar produtos e testar estes fluxos. Você só orienta: nunca alegue alterar carrinho ou pedido. "
        "Não solicite dados pessoais. Redirecione outros assuntos à loja. Contexto da loja: "
        + json.dumps(context, ensure_ascii=False)
    )
    msgs = [{"role": "system", "content": system}]
    for turn in history:
        msgs.extend(
            [
                {"role": "user", "content": turn["question"]},
                {"role": "assistant", "content": turn["answer"]},
            ]
        )
    msgs.append({"role": "user", "content": question})
    data = {
        "model": os.environ["AI_MODEL"],
        "messages": msgs,
        "max_tokens": 480,
        "reasoning_effort": "low",
        "stream": False,
    }
    req = urllib.request.Request(
        os.environ["AI_URL"].rstrip("/") + "/chat/completions",
        data=json.dumps(data).encode(),
        headers={
            "Authorization": "Bearer " + os.environ["AI_KEY"],
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=42) as resp:
        message = json.loads(resp.read(96000))["choices"][0]["message"]["content"]
    if not isinstance(message, str) or not message.strip():
        raise ValueError("empty answer")
    return message.strip()[:3500]


def chat(visitor, net, payload):
    q = payload.get("question")
    if not isinstance(q, str) or not 2 <= len(q.strip()) <= 600:
        raise Problem(400, "Escreva uma pergunta de 2 a 600 caracteres.")
    q = q.strip()
    cart = lines(payload.get("cart", []))
    rid = request_id(payload)
    day, now = int(time.time()) // 86400, int(time.time())
    if not MAX_AI.acquire(blocking=False):
        raise Problem(429, "A IA está atendendo outros visitantes. Tente em instantes.")
    try:
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            old = db.execute(
                "SELECT answer FROM turns WHERE visitor=? AND rid=?", (visitor, rid)
            ).fetchone()
            if old and old[0]:
                return {"answer": old[0], "quota": budget(db, visitor, net)}
            if not budget(db, visitor, net)["remaining"]:
                raise Problem(
                    429, "Cota de IA esgotada por hoje. A loja continua disponível."
                )
            recent = db.execute(
                "SELECT 1 FROM turns WHERE visitor=? AND (started>? OR (answer IS NULL AND started>?))",
                (visitor, now - 3, now - 55),
            ).fetchone()
            if recent or old:
                raise Problem(
                    429, "Aguarde a sua resposta antes de perguntar novamente."
                )
            if count(db, day, "attempt:" + net) >= 160:
                raise Problem(429, "Limite de tentativas desta rede atingido hoje.")
            snapshot = state(db, visitor, net)
            for k in (visitor, net, "global", "attempt:" + net):
                bump(db, day, k)
            db.execute("INSERT INTO turns VALUES(?,?,?,?,NULL)", (visitor, rid, now, q))
        try:
            answer = ask_model(
                q,
                snapshot["history"][-3:],
                {
                    "catalogo": CATALOG,
                    "estoque": snapshot["stock"],
                    "sacola": cart,
                    "ultimoPedido": next(iter(snapshot["orders"]), None),
                },
            )
        except (
            OSError,
            http.client.HTTPException,
            ValueError,
            KeyError,
            IndexError,
            TypeError,
        ) as ex:
            print(
                "upstream failed:",
                type(ex).__name__,
                getattr(ex, "code", ""),
                flush=True,
            )
            with closing(connect()) as db, db:
                db.execute(
                    "DELETE FROM turns WHERE visitor=? AND rid=?", (visitor, rid)
                )
                for k in (visitor, net, "global"):
                    bump(db, day, k, -1)
            raise Problem(
                503,
                "A IA da VJHTECH está indisponível neste momento. Sua mensagem foi devolvida à cota.",
            )
        with closing(connect()) as db, db:
            db.execute(
                "UPDATE turns SET answer=? WHERE visitor=? AND rid=?",
                (answer, visitor, rid),
            )
            return {"answer": answer, "quota": budget(db, visitor, net)}
    finally:
        MAX_AI.release()


class Store(BaseHTTPRequestHandler):
    server_version = "Orbita"
    timeout = 16

    def log_message(self, *args):
        pass

    def reply(self, status, data=None):
        body = (
            json.dumps(data, ensure_ascii=False).encode() if data is not None else b""
        )
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Vary", "Origin")
        if self.headers.get("Origin") in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if body:
            self.wfile.write(body)

    def do_OPTIONS(self):
        self.reply(204)

    def run_route(self):
        if not self.path.startswith(PREFIX):
            raise Problem(404, "Rota não encontrada.")
        op = self.path[len(PREFIX) :]
        if self.command == "GET" and op == "health":
            return {"ok": True}
        if self.headers.get("Origin") and self.headers["Origin"] not in ORIGINS:
            raise Problem(403, "Origem inválida.")
        # This header is overwritten by our Caddy route. Trust CDN headers only from known edges.
        peer = ipaddress.ip_address(
            self.headers.get("X-Lab-Peer", self.client_address[0])
        )
        if any(peer in n for n in EDGE):
            try:
                peer = ipaddress.ip_address(self.headers.get("CF-Connecting-IP", ""))
            except ValueError:
                pass
        network = (
            ipaddress.ip_network(f"{peer}/64", strict=False).network_address
            if peer.version == 6
            else peer
        )
        net = "ip:" + hmac.new(SALT, str(network).encode(), hashlib.sha256).hexdigest()
        payload = {}
        if self.command == "POST":
            if self.headers.get_content_type() != "application/json":
                raise Problem(415, "Envie JSON.")
            size = int(self.headers.get("Content-Length", 0))
            if not 1 <= size <= 8192:
                raise Problem(413, "Solicitação muito grande ou vazia.")
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict):
                raise Problem(400, "Dados inválidos.")
        now = int(time.time())
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if self.command == "POST" and op == "session":
                day = now // 86400
                if (
                    count(db, day, "new:" + net) >= 60
                    or count(db, day, "new:all") >= 2000
                ):
                    raise Problem(
                        429, "Limite de novos visitantes atingido. Tente amanhã."
                    )
                for key in ("new:" + net, "new:all"):
                    bump(db, day, key)
                db.execute("DELETE FROM turns WHERE started<?", (now - 7 * 86400,))
                db.execute("DELETE FROM limits WHERE day<?", (day - 2,))
                for table in ("orders", "turns"):
                    db.execute(
                        "DELETE FROM "
                        + table
                        + " WHERE visitor IN (SELECT id FROM visitors WHERE touched<?)",
                        (now - 7 * 86400,),
                    )
                db.execute("DELETE FROM visitors WHERE touched<?", (now - 7 * 86400,))
                token = secrets.token_urlsafe(32)
                visitor = digest(token)
                db.execute("INSERT INTO visitors VALUES(?,?)", (visitor, now))
                return {"token": token, **state(db, visitor, net)}
            auth = self.headers.get("Authorization", "")
            if not re.fullmatch(r"Bearer [A-Za-z0-9_-]{43}", auth):
                raise Problem(401, "Sessão expirada.")
            visitor = digest(auth[7:])
            if not db.execute(
                "UPDATE visitors SET touched=? WHERE id=? AND touched>=?",
                (now, visitor, now - 7 * 86400),
            ).rowcount:
                raise Problem(401, "Sessão expirada.")
            if self.command == "GET" and op == "state":
                return state(db, visitor, net)
            if self.command == "POST" and op == "orders":
                order = checkout(db, visitor, payload)
                return {"order": order, **state(db, visitor, net)}
            if self.command == "POST" and op == "order-action":
                update_order(db, visitor, payload)
                return state(db, visitor, net)
            if self.command != "POST" or op != "chat":
                raise Problem(404, "Rota não encontrada.")
        return chat(visitor, net, payload)

    def serve(self):
        try:
            self.reply(200, self.run_route())
        except Problem as err:
            self.reply(err.status, {"error": err.msg})
        except (ValueError, UnicodeError):
            self.reply(400, {"error": "Dados inválidos."})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (OSError, sqlite3.Error, RuntimeError) as err:
            print("store failed:", type(err).__name__, flush=True)
            self.reply(500, {"error": "Falha ao processar. Tente novamente."})

    do_GET = serve
    do_POST = serve


if __name__ == "__main__":
    SALT = init()
    ThreadingHTTPServer(
        (os.getenv("STORE_BIND", "0.0.0.0"), int(os.getenv("STORE_PORT", "8080"))),
        Store,
    ).serve_forever()
