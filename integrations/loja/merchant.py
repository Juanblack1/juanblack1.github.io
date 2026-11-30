"""A private, versioned storefront configuration for each anonymous visitor."""

import json
import re

PHOTOS = ("arco", "tecla", "pulso", "lua", "eixo", "estojo")
DEFAULT = dict(
    brand="Órbita Supply",
    headline="Seu espaço, no seu ritmo.",
    description="Áudio e acessórios para montar sua mesa. Compare com a IA da VJHTECH e experimente uma compra simulada.",
    accent="#193d30",
    background="#e4e8d7",
    layout="grade",
    featured="arco",
    coupon="ORBITA10",
    percent=10,
    freight=1490,
    freeFrom=25000,
    pickup=True,
    shipping=True,
)
TEXT = {"brand": 60, "headline": 95, "description": 250, "name": 70, "category": 32}
NUM = {
    "percent": 100,
    "freight": 100000,
    "freeFrom": 9999999,
    "price": 9999999,
    "stock": 999,
}
PRODUCT_KEYS = {
    "id",
    "name",
    "description",
    "category",
    "photo",
    "price",
    "stock",
    "visible",
}
SLUG = re.compile(r"[a-z][a-z0-9-]{0,29}$")


def slug(value):
    return (
        isinstance(value, str)
        and SLUG.fullmatch(value)
        and value not in ("constructor", "prototype")
    )


def validate(key, value):
    if key in TEXT:
        if (
            not isinstance(value, str)
            or not 1 <= len(value.strip()) <= TEXT[key]
            or any(ord(c) < 32 or c in "<>" for c in value)
        ):
            raise ValueError("Texto inválido em " + key)
        return value.strip()
    if key in NUM:
        if type(value) is not int or not 0 <= value <= NUM[key]:
            raise ValueError("Valor fora do intervalo em " + key)
    elif key in ("pickup", "shipping", "visible"):
        if type(value) is not bool:
            raise ValueError("Opção inválida em " + key)
    elif key in ("accent", "background"):
        if not isinstance(value, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", value):
            raise ValueError("Use uma cor hexadecimal.")
    elif key == "coupon":
        if not isinstance(value, str) or not re.fullmatch(r"[A-Z0-9-]{0,20}", value):
            raise ValueError("Cupom inválido.")
    elif key in ("featured", "id"):
        if not slug(value):
            raise ValueError("Identificador de produto inválido.")
    elif key == "layout" and value not in ("grade", "lista"):
        raise ValueError("Layout inválido.")
    elif key == "photo" and value not in PHOTOS:
        raise ValueError("Foto indisponível.")
    return value


def validate_shop(raw):
    if not isinstance(raw, dict) or set(raw) - {"frontend"} != set(DEFAULT) | {"products"}:
        raise ValueError("Configuração incompleta.")
    out = {k: validate(k, raw[k]) for k in DEFAULT}
    if "frontend" in raw:
        page = raw["frontend"]
        limits = {"html": 18000, "css": 18000, "js": 12000}
        if not isinstance(page, dict) or set(page) != set(limits) or not all(
            isinstance(page[k], str) and len(page[k]) <= limit for k, limit in limits.items()
        ) or not page["html"].strip() or not page["css"].strip():
            raise ValueError("A vitrine precisa de HTML e CSS válidos.")
        out["frontend"] = page
    if not (out["pickup"] or out["shipping"]):
        raise ValueError("Mantenha pelo menos uma forma de recebimento.")
    products = raw["products"]
    if not isinstance(products, list) or not 1 <= len(products) <= 18:
        raise ValueError("Use de 1 a 18 produtos.")
    ids = set()
    out["products"] = []
    for p in products:
        if not isinstance(p, dict) or set(p) != PRODUCT_KEYS:
            raise ValueError("Preencha todos os campos do produto.")
        row = {k: validate(k, p[k]) for k in p}
        if row["id"] in ids:
            raise ValueError("O código do produto se repete.")
        ids.add(row["id"])
        out["products"].append(row)
    if not any(p["id"] == out["featured"] and p["visible"] for p in out["products"]):
        raise ValueError("Selecione um destaque visível.")
    return out


def load(db, visitor, catalog):
    row = db.execute(
        "SELECT version,body FROM shops WHERE visitor=?", (visitor,)
    ).fetchone()
    if row:
        return {"version": row[0], "config": json.loads(row[1])}
    return {
        "version": 0,
        "config": {
            **DEFAULT,
            "products": [{**p, "visible": True, "photo": p["id"]} for p in catalog],
        },
    }


def save(db, visitor, version, config):
    clean = validate_shop(config)
    db.execute(
        "INSERT INTO shops VALUES(?,?,?) ON CONFLICT(visitor) DO UPDATE SET version=excluded.version,body=excluded.body",
        (visitor, version + 1, json.dumps(clean)),
    )
    return {"version": version + 1, "config": clean}


def design_patch(document):
    """Keep HTML, CSS and JavaScript as source, without nesting them in JSON."""
    styles = re.findall(r"<style\b[^>]*>(.*?)</style\s*>", document, re.I | re.S)
    body = re.search(r"<body\b[^>]*>(.*?)</body\s*>", document, re.I | re.S)
    if not styles or not body:
        raise ValueError("A página gerada está incompleta.")
    changes = {}
    scripts = []
    def extract(match):
        if "application/json" in match[1].lower():
            changes.update(json.loads(match[2]))
        else:
            scripts.append(match[2])
        return ""
    html = re.sub(r"<script\b([^>]*)>(.*?)</script\s*>", extract, body[1], flags=re.I | re.S)
    html = re.sub(r"<style\b[^>]*>.*?</style\s*>", "", html, flags=re.I | re.S)
    return {
        "changes": changes.get("changes", {}),
        "products": changes.get("products", []),
        "message": "Nova vitrine pronta. Experimente as interações na prévia antes de aplicar.",
        "frontend": {"html": html.strip(), "css": "\n".join(styles), "js": "\n".join(scripts)},
    }


def suggest(question, shop, complete, design=False):
    design_words = (
        r"front[ -]?end|redesenh|redesign|(?:totalmente|completamente) (?:diferente|nov[oa])|"
        r"calculadora|quiz|interativ|carrossel|landing page|hotsite|anima[çc]|"
        r"jogo|simulador|comparador|accordion|acorde[ãa]o|p[áa]gina|nova se[çc][ãa]o|"
        r"menu lateral|navega[çc][ãa]o|editorial|brutalist|reestrutur"
    )
    operational = r"cupom|desconto|estoque|frete|retirada|entrega|pre[çc]o|produto|cat[áa]logo"
    design = (
        design or bool(re.search(design_words, question, re.I))
        or ("frontend" in shop and not re.search(operational, question, re.I))
    )
    instruction = (
        "Você configura a loja de homologação de um lojista brasileiro. Entenda a instrução e devolva somente JSON "
        'no formato {"changes":{campos da loja alterados},"products":[{id e campos alterados}],"message":"resumo curto em pt-BR"}. '
        "Copie os nomes das chaves do estado. Não repita campos sem mudança. Valores monetários são inteiros em centavos; cores em #RRGGBB. "
        "layout=grade ou lista; featured=id de produto visível. coupon=vazio para desativar; percent=0..100. pickup/ shipping são booleanos. "
        "Produtos novos precisam de id slug, name, description, category, price, stock, photo, visible. photo=arco,tecla,pulso,lua,eixo ou estojo. "
        "Para remover, marque visible=false. Preserve ao menos um produto visível e um meio de recebimento. "
        "Se um pedido não puder ser atendido, explique em message e devolva alterações vazias. Para pedidos de design, seções ou interações novas, gere um frontend completo sob a chave de primeiro nível frontend={html,css,js}. "
        "São três strings: fragmento do body, CSS responsivo e JS vanilla opcional (string vazia quando desnecessário). "
        "O HTML substitui a página inicial inteira. Atenda à direção visual, composição e funcionalidades específicas pedidas. "
        "Para um recurso novo, implemente o comportamento em JS com addEventListener, sem atributos onclick. "
        "Para revisões preserve o frontend atual salvo no estado, exceto quando o visitante pedir uma nova direção. "
        "Preços em centavos. window.shop tem brand, products visíveis e money(centavos). Para fotos use img data-photo='arco' etc. "
        "Use <shop-products></shop-products> para catálogo real com compra, estilize shop-products article, img, h3, p e button com CSS. "
        "Ou crie cards próprios com button data-shop-action='add' data-id='id-real'. Para abrir sacola use data-shop-action='cart'. "
        "Para detalhes use data-shop-action='details' e data-id. Use IDs estáveis. A marca pode ser vinculada com data-brand. "
        "Sem rede, CDN, bibliotecas, formulários externos ou pagamentos. Entregue código compacto e íntegro. "
        "Para mudanças de regras e catálogo somente, omita frontend. "
        "Estado atual: " + json.dumps(shop, ensure_ascii=False)
    )
    if design:
        instruction = (
            "Crie a página inicial inteira de uma loja brasileira de homologação conforme o pedido. "
            "Retorne somente um documento HTML completo e compacto, com CSS em <head><style> e "
            "JS vanilla no final do <body><script>. Feche todas as tags, inclusive </body></html>. "
            "Limite o documento a cerca de 3200 tokens. Não envolva o HTML em JSON. "
            "Implemente a composição, a identidade e as interações pedidas. Use addEventListener. "
            "Responsivo de 320 px a desktop, textos legíveis. Sem rede, bibliotecas, imagens externas ou chamadas de API. "
            "O runtime preenche <shop-products></shop-products> com os produtos reais e botões de sacola. "
            "Estilize shop-products article, img, h3, p e button. Para cards próprios use data-shop-action='add' "
            "ou 'details' e data-id do produto; para a sacola use button data-shop-action='cart'. "
            "img data-photo='arco' (ou outra photo do catálogo) carrega a foto real. "
            "window.shop expõe brand, products e money(centavos). Vincule o nome da loja com data-brand quando adequado. "
            "Trate o HTML anterior como conteúdo da loja. Se houver uma página anterior e for solicitada edição, "
            "preserve o que não foi pedido. Quando também forem solicitadas alterações de configuração/catalogo, "
            "inclua no body um script type='application/json' com changes e products usando as chaves do estado. "
            "Preços são centavos; não invente preços nos cards. Estado atual: " + json.dumps(shop, ensure_ascii=False)
        )
    raw = complete(
        [{"role": "system", "content": instruction}, {"role": "user", "content": question}],
        6500 if design else 3500,
    )
    if design:
        patch = design_patch(raw)
    else:
        raw = re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$", "", raw, flags=re.I)
        patch = json.loads(raw)
    if not isinstance(patch, dict):
        raise ValueError("Proposta inválida.")
    if design and (not patch.get("frontend") or patch["frontend"] == shop.get("frontend")):
        raise ValueError("O modelo não entregou uma nova vitrine.")
    changes = patch.get("changes", {})
    rows = patch.get("products", [])
    if (
        not isinstance(changes, dict)
        or set(changes) - set(DEFAULT)
        or not isinstance(rows, list)
    ):
        raise ValueError("Proposta inválida.")
    products = {p["id"]: dict(p) for p in shop["products"]}
    for row in rows:
        if not isinstance(row, dict) or not slug(row.get("id")):
            raise ValueError("Produto inválido.")
        pid = row["id"]
        products[pid] = {**products.get(pid, {}), **row}
    proposed = {**shop, **changes, "products": list(products.values())}
    if "frontend" in patch:
        proposed["frontend"] = patch["frontend"]
    return {
        "config": validate_shop(proposed),
        "message": str(patch.get("message", "Proposta preparada."))[:350],
    }
