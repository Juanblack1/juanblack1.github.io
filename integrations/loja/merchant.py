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


def validate_feature(feature):
    def short(value, limit):
        return isinstance(value, str) and 0 < len(value.strip()) <= limit and not re.search(r"[<>]",value)
    if not isinstance(feature,dict) or set(feature) != {"page","title","blocks"} or feature["page"] not in ("product","cart","checkout") or not short(feature["title"],100):
        raise ValueError("Ferramenta de página inválida.")
    blocks = feature["blocks"]
    if not isinstance(blocks,list) or not 1 <= len(blocks) <= 8:
        raise ValueError("Blocos de ferramenta inválidos.")
    for b in blocks:
        if not isinstance(b,dict) or set(b)-{"type","label","items"} or b.get("type") not in ("note","checklist","catalog","total","add") or not short(b.get("label"),180):
            raise ValueError("Bloco de ferramenta inválido.")
        if b["type"]=="checklist" and (not isinstance(b.get("items"),list) or not 1<=len(b["items"])<=8 or not all(short(x,100) for x in b["items"])):
            raise ValueError("Checklist inválido.")
        if "items" in b and b["type"]!="checklist": raise ValueError("Itens inesperados.")
    kinds=[b["type"] for b in blocks]
    if kinds.count("catalog")>1 or (("add" in kinds or "total" in kinds) and "catalog" not in kinds):
        raise ValueError("Seleção de produtos inválida.")
    return feature


def validate_shop(raw):
    if not isinstance(raw, dict) or set(raw) - {"frontend", "pages", "pageFeatures"} != set(DEFAULT) | {"products"}:
        raise ValueError("Configuração incompleta.")
    out = {k: validate(k, raw[k]) for k in DEFAULT}
    if "pageFeatures" in raw:
        features = raw["pageFeatures"]
        if not isinstance(features, list) or len(features) > 6:
            raise ValueError("Use até seis ferramentas.")
        out["pageFeatures"] = [validate_feature(f) for f in features]
    if "frontend" in raw:
        page = raw["frontend"]
        limits = {"html": 18000, "css": 18000, "js": 12000}
        if not isinstance(page, dict) or set(page) != set(limits) or not all(
            isinstance(page[k], str) and len(page[k]) <= limit for k, limit in limits.items()
        ) or not page["html"].strip() or not page["css"].strip():
            raise ValueError("A vitrine precisa de HTML e CSS válidos.")
        out["frontend"] = page
    if "pages" in raw:
        pages = raw["pages"]
        if not isinstance(pages, dict) or set(pages) - set(SLOTS):
            raise ValueError("Página desconhecida.")
        for key, page in pages.items():
            if not isinstance(page, dict) or set(page) != {"html", "css"} or not all(
                isinstance(v, str) and 0 < len(v) <= 18000 for v in page.values()
            ) or not all(re.search(fr"<shop-{slot}\b", page["html"], re.I) for slot in SLOTS[key]):
                raise ValueError("Estrutura incompleta na página " + key)
        out["pages"] = pages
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


SLOTS = {
    "product": ("name", "photo", "description", "price", "buy"),
    "cart": ("lines", "totals", "continue"),
    "checkout": ("coupon", "delivery", "payment", "totals", "confirm"),
}


def design_targets(question, full):
    if full or re.search(r"(loja (inteira|toda|completa)|toda a loja|todas as (páginas|telas)|fluxo (inteiro|completo))", question, re.I):
        return ["home", *SLOTS]
    patterns = {"home": r"vitrine|inicial|home", "product": r"(?:página|tela|detalhe)s? (?:d[eo]s? )?produtos?|pdp",
                "cart": r"sacola|carrinho", "checkout": r"checkout|finalização"}
    named = [k for k, pattern in patterns.items() if re.search(pattern, question, re.I)]
    if named:
        return named
    if re.search(r"front[ -]?end|redesign|redesenh|(?:visual|layout|tema|design) (?:da|minha|de toda a) loja", question, re.I):
        return ["home", *SLOTS]
    return ["home"]


def page_bundle(raw, targets):
    base = design_patch(raw)
    document = base["frontend"]
    parts = {name.lower(): html.strip() for name, html in re.findall(
        r"""<template\s+data-page\s*=\s*["'](home|product|cart|checkout)["']\s*>(.*?)</template\s*>""",
        document["html"], re.I | re.S)}
    if any(not parts.get(key) for key in targets):
        raise ValueError("O modelo entregou uma loja incompleta.")
    patch = {k: v for k, v in base.items() if k != "frontend"}
    if "home" in targets:
        patch["frontend"] = {**document, "html": parts["home"]}
    patch["pages"] = {}
    for key in targets:
        if key == "home":
            continue
        html = re.sub(r"<(shop-[a-z]+)\s*/>", r"<\1></\1>", parts[key], flags=re.I)
        for slot in SLOTS[key]:
            if not re.search(fr"<shop-{slot}\b", html, re.I):
                html += f"<shop-{slot}></shop-{slot}>"
        patch["pages"][key] = {"html": html, "css": document["css"]}
    patch["message"] = "Design pronto. Confira cada página na prévia antes de aplicar."
    return patch


def suggest(question, shop, complete, design=False):
    if re.search(r"\bkit(?:s)?\b|checklist|lista de verifica[çc][ãa]o|montador|selecionar v[áa]rios produtos", question,re.I):
        instruction = ("Projete uma funcionalidade de loja em JSON puro com page (product, cart ou checkout), title e blocks. "
            "Componha os tipos note, checklist, catalog (selecionar produtos e quantidades), total e add (incluir todos atomicamente). "
            "Cada bloco tem type e label. Checklist também exige items com 1 a 8 textos. Até 8 blocos. Texto em português. "
            "Para kits inclua catalog, total e add. Não crie SKUs ou preços; o catálogo é dinâmico. "
            "Contexto de ferramentas atuais: "+json.dumps(shop.get("pageFeatures",[]),ensure_ascii=False))
        raw=complete([{"role":"system","content":instruction},{"role":"user","content":question}],1000)
        feature=validate_feature(json.loads(re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$","",raw.strip(),flags=re.I)))
        if re.search(r"\bkits?\b",question,re.I) and not {"catalog","total","add"} <= {b["type"] for b in feature["blocks"]}:
            raise ValueError("O kit precisa de seleção, total e inclusão na sacola.")
        key=feature["page"]
        proposed={**shop,"pageFeatures":[f for f in shop.get("pageFeatures",[]) if f["page"]!=key or
            (f["title"]!=feature["title"] and not ("catalog" in [b["type"] for b in feature["blocks"]] and "catalog" in [b["type"] for b in f["blocks"]]))]+[feature]}
        if key not in shop.get("pages",{}):
            proposed["pages"]={**shop.get("pages",{}),key:{"html":"<article>"+"".join(f"<shop-{slot}></shop-{slot}>" for slot in SLOTS[key])+"</article>",
                "css":"article{max-width:64rem;margin:auto;padding:2rem;font:1rem/1.5 system-ui}shop-name{font-size:2rem;font-weight:650}shop-photo img{max-height:18rem}shop-buy button,shop-continue button,shop-confirm button{padding:.65rem 1rem}"}}
        return {"config":validate_shop(proposed),"message":feature["title"]+" disponível na prévia."}
    design_words = (
        r"front[ -]?end|redesenh|redesign|(?:totalmente|completamente) (?:diferente|nov[oa])|"
        r"calculadora|quiz|interativ|carrossel|landing page|hotsite|anima[çc]|"
        r"jogo|simulador|comparador|accordion|acorde[ãa]o|p[áa]gina|nova se[çc][ãa]o|"
        r"menu lateral|navega[çc][ãa]o|editorial|brutalist|reestrutur"
    )
    operational = r"cupom|desconto|estoque|frete|retirada|entrega|pre[çc]o|produto|cat[áa]logo"
    targets = design_targets(question, design)
    design = (
        design or len(targets) > 1 or (targets != ["home"] and re.search(r"visual|estilo|tema|layout|cor|fundo|deixe|coluna|azul|escuro|claro", question, re.I)) or bool(re.search(design_words, question, re.I))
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
    multiple = design and targets != ["home"]
    if multiple:
        instruction = (
            "Desenhe as páginas solicitadas de uma loja real de homologação brasileira. Entregue um documento HTML "
            "com head/style CSS compartilhado, body e um <template data-page='NOME'> por página pedida. "
            "Nomes obrigatórios: " + ", ".join(targets) + ". Escreva layouts realmente distintos para cada função, "
            "com a mesma direção de arte, tipografia, navegação e responsividade a partir de 320px. "
            "Use HTML semântico e estilos específicos. Em home use <shop-products></shop-products> para o catálogo. "
            "Nas demais páginas componha a estrutura em torno destes elementos obrigatórios preenchidos pelo sistema: "
            "product: shop-photo, shop-name, shop-description, shop-price, shop-buy. "
            "cart: shop-lines, shop-totals, shop-continue. checkout: shop-coupon, shop-delivery, shop-payment, "
            "shop-totals, shop-confirm. Escreva sempre a tag de fechamento (ex.: <shop-price></shop-price>). "
            "Estilize os componentes e seus filhos img, label, button, article, select, input, dl. "
            "Não fixe produtos, valores ou totais. Cada página renderiza sozinha; não use templates aninhados nem "
            "código JS nas páginas de compra. Para recursos pedidos na home use JS ao fim do body. "
            "Não peça cartão, nome, endereço ou CPF. Os controles nativos fazem a compra de homologação. "
            "Para navegar use button data-shop-action='home' ou 'cart'. Se alterar regras/catálogo inclua "
            "script type='application/json' com changes/products ao fim do body. Seja conciso: mire 1600 a 2200 tokens no total. Reutilize o CSS entre páginas. Feche o documento. "
            "Configuração atual: " + json.dumps(shop, ensure_ascii=False)
        )
    messages = [{"role": "system", "content": instruction}, {"role": "user", "content": question}]
    if multiple:
        # Long designs occasionally arrive truncated. Regenerate in the same metered turn.
        for attempt in range(2):
            try:
                patch = page_bundle(complete(messages, 6500), targets)
                break
            except (ValueError, TimeoutError) as exc:
                if attempt:
                    raise
                print("Retrying incomplete shop design:", type(exc).__name__, flush=True)
                messages = [*messages, {"role":"system","content":
                    "Entregue um HTML conciso com todos os templates solicitados e as tags de fechamento. "
                    "Omita JSON de configuração quando o pedido for apenas visual."}]
    else:
        raw = complete(messages, 6500 if design else 3500)
        if design:
            patch = design_patch(raw)
        else:
            raw = re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$", "", raw, flags=re.I)
            patch = json.loads(raw)
    if not isinstance(patch, dict):
        raise ValueError("Proposta inválida.")
    if design and not patch.get("pages") and (not patch.get("frontend") or patch["frontend"] == shop.get("frontend")):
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
    if patch.get("pages"):
        proposed["pages"] = {**shop.get("pages", {}), **patch["pages"]}
    if "frontend" in patch:
        proposed["frontend"] = patch["frontend"]
    return {
        "config": validate_shop(proposed),
        "message": str(patch.get("message", "Proposta preparada."))[:350],
    }
