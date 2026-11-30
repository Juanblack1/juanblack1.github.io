import tempfile
import unittest
import uuid
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

import server


class StoreTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        server.DB = str(Path(self.temp.name) / "test.sqlite")
        server.SALT = server.init()
        self.visitor = "teste"
        self.net = "ip:teste"

    def ask(self):
        return server.chat(
            self.visitor,
            self.net,
            {"requestId": str(uuid.uuid4()), "question": "Qual é o preço?", "cart": []},
        )

    def test_daily_limit_and_reset(self):
        with patch.object(server, "ask_model", return_value="R$ 89,90"):
            for i in range(12):
                with patch("server.time.time", return_value=86400 * 100 + i * 4):
                    self.assertEqual(self.ask()["quota"]["remaining"], 11 - i)
            with patch("server.time.time", return_value=86400 * 100 + 60):
                with self.assertRaises(server.Problem) as problem:
                    self.ask()
                self.assertEqual(problem.exception.status, 429)
            with patch("server.time.time", return_value=86400 * 101):
                self.assertEqual(self.ask()["quota"]["remaining"], 11)

    def test_network_limit_survives_new_visitor(self):
        with closing(server.connect()) as db, db:
            server.bump(db, int(server.time.time()) // 86400, self.net, 96)
        with self.assertRaises(server.Problem) as p:
            self.ask()
        self.assertEqual(p.exception.status, 429)

    def test_failure_restores_limit(self):
        with (
            patch.object(server, "ask_model", side_effect=TimeoutError),
            self.assertRaises(server.Problem),
        ):
            self.ask()
        with closing(server.connect()) as db:
            self.assertEqual(server.budget(db, self.visitor, self.net)["remaining"], 12)

    def test_checkout_is_idempotent_and_stock_is_private(self):
        pay = {
            "requestId": str(uuid.uuid4()),
            "cart": [{"id": "eixo", "qty": 2}],
            "coupon": "ORBITA10",
            "delivery": "entrega",
            "payment": "aprovar",
        }
        with closing(server.connect()) as db, db:
            o = server.checkout(db, self.visitor, pay)
            self.assertEqual(o["total"], 17672)
            self.assertEqual(server.checkout(db, self.visitor, pay)["id"], o["id"])
            self.assertEqual(len(server.records(db, self.visitor)), 1)
            self.assertEqual(server.stock(server.records(db, self.visitor))["eixo"], 6)
            self.assertEqual(server.stock(server.records(db, "outro"))["eixo"], 8)
            with self.assertRaises(server.Problem):
                server.update_order(db, "outro", {"id": o["id"], "action": "cancelar"})
            server.update_order(db, self.visitor, {"id": o["id"], "action": "cancelar"})
            self.assertEqual(server.stock(server.records(db, self.visitor))["eixo"], 8)

    def test_merchant_proposal_is_private_and_requires_application(self):
        payload = {
            "version": 0,
            "requestId": str(uuid.uuid4()),
            "question": "Mude a loja para Casa Solar.",
        }
        with patch.object(
            server,
            "complete",
            return_value='{"changes":{"brand":"Casa Solar"},"products":[],"message":"Nome atualizado na prévia."}',
        ):
            proposal = server.chat(self.visitor, self.net, payload, editing=True)
            replay = server.chat(self.visitor, self.net, payload, editing=True)
            self.assertEqual(proposal, replay)
        with closing(server.connect()) as db, db:
            before = server.state(db, self.visitor, self.net)
            self.assertEqual(before["shop"]["version"], 0)
            self.assertFalse(before["history"])
            self.assertEqual(before["quota"]["remaining"], 11)
            server.merchant.save(db, self.visitor, 0, proposal["config"])
            self.assertEqual(
                server.state(db, self.visitor, self.net)["shop"]["config"]["brand"],
                "Casa Solar",
            )
            self.assertEqual(
                server.state(db, "outro", self.net)["shop"]["config"]["brand"],
                "Órbita Supply",
            )

    def test_generated_frontend_survives_apply_and_operational_edits(self):
        from merchant import load, save, suggest

        page = """<!doctype html><head><style>.grid{display:grid}</style></head>
        <body><button id="quiz">Quiz</button><shop-products></shop-products>
        <script>document.querySelector('#quiz').addEventListener('click', () => {});</script>
        </body></html>"""
        with closing(server.connect()) as db, db:
            initial = load(db, self.visitor, server.CATALOG)["config"]
            generated = suggest("Quero uma página inicial totalmente diferente", initial, lambda *_: page)["config"]
            self.assertIn("addEventListener", generated["frontend"]["js"])
            self.assertNotIn("<script", generated["frontend"]["html"])
            self.assertIn("<shop-products>", generated["frontend"]["html"])
            save(db, self.visitor, 0, generated)
            saved = load(db, self.visitor, server.CATALOG)["config"]
            self.assertEqual(saved, generated)
            self.assertNotIn("frontend", load(db, "outro", server.CATALOG)["config"])
            rule = suggest("Mude o frete", saved, lambda *_: '{"changes":{"freight":790}}')["config"]
            self.assertEqual(rule["frontend"], saved["frontend"])
            self.assertEqual(rule["freight"], 790)
            with self.assertRaises(ValueError):
                suggest("Redesenhe toda a vitrine", saved, lambda *_: '{"changes":{"brand":"Exemplo"}}')

    def test_full_design_and_independent_checkout_revision(self):
        from merchant import load, suggest
        def document(pages):
            sections = "".join(f'<template data-page="{k}"><h1>{title}</h1></template>' for k, title in pages.items())
            return "<html><head><style>h1{color:navy}</style></head><body>" + sections + "</body></html>"
        with closing(server.connect()) as db:
            shop = load(db, self.visitor, server.CATALOG)["config"]
        bundle = document({k:k for k in ("home","product","cart","checkout")})
        shop = suggest("Redesenhe a loja inteira", shop, lambda *_: bundle)["config"]
        self.assertEqual(set(shop["pages"]), {"product","cart","checkout"})
        for key, slot in [("product","buy"),("cart","lines"),("checkout","confirm")]:
            self.assertIn("<shop-" + slot + ">",shop["pages"][key]["html"])
        revision = document({"checkout":"Novo checkout"})
        updated = suggest("Mude o visual do checkout",shop,lambda *_:revision)["config"]
        self.assertIn("Novo checkout",updated["pages"]["checkout"]["html"])
        self.assertEqual(updated["pages"]["cart"],shop["pages"]["cart"])
        self.assertEqual(updated["frontend"],shop["frontend"])
        with self.assertRaises(ValueError):
            suggest("Redesenhe toda a loja",shop,lambda *_:revision)

    def test_invalid_merchant_response_refunds_prompt(self):
        with (
            patch.object(
                server,
                "complete",
                return_value='{"changes":{"accent":"x"},"products":[]}',
            ),
            self.assertRaises(server.Problem),
        ):
            server.chat(
                self.visitor,
                self.net,
                {
                    "version": 0,
                    "requestId": str(uuid.uuid4()),
                    "question": "Use cores claras.",
                },
                editing=True,
            )
        with closing(server.connect()) as db:
            self.assertEqual(server.budget(db, self.visitor, self.net)["remaining"], 12)


if __name__ == "__main__":
    unittest.main()
