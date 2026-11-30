# Órbita Supply

[Loja no portfólio](https://juanblack1.github.io/#projeto/orbita-supply) · [Vitrine em tela cheia](https://juanblack1.github.io/loja/)

A vitrine oferece seis produtos fictícios. Cada visitante recebe um estoque próprio e uma sessão anônima que o navegador guarda para futuras visitas. A API calcula preços, frete e cupom em centavos e guarda pedidos no SQLite. Cancelar um pedido confirmado repõe as unidades. O checkout aceita simulações de aprovação e recusa. Nenhuma operação usa pagamentos, clientes ou pedidos reais.

O assistente consulta o CLI Proxy API da VJHTECH com o catálogo, a sacola, o último pedido e até três trocas anteriores. A chave fica no servidor. O visitante tem 12 perguntas de até 600 caracteres por dia UTC. Há limites adicionais por rede e para a loja inteira. A API reserva a cota antes da inferência, devolve a mensagem se o provedor falhar e reconhece reenvios com o mesmo identificador. Consultar o catálogo e operar pedidos dispensa a IA.

## Ateliê do Lojista

O [painel do lojista](https://juanblack1.github.io/#projeto/atelie-do-lojista) e a vitrine compartilham a sessão anônima deste navegador e a cota diária de 12 mensagens. O visitante descreve uma mudança, confere os valores na prévia e escolhe aplicar ou descartar. A IA pode alterar identidade, cores, layout, produto em destaque, catálogo de até 18 itens, estoque, cupom, desconto, entrega e retirada. O editor oferece seis imagens de produto. A configuração aplicada é versionada no SQLite; cada sessão tem uma loja independente. O lojista pode liberar ou cancelar pedidos confirmados.

## Executar localmente

A partir da raiz do repositório, inicie os dois processos em terminais separados:

```sh
python -m http.server 4178 --bind 127.0.0.1
python integrations/loja/local.py
```

Abra [a loja local](http://127.0.0.1:4178/loja/). A API de desenvolvimento usa Python 3.10 ou superior e um banco temporário. Para habilitar a inferência, forneça `AI_URL` com o endpoint compatível terminado em `/v1`, `AI_MODEL` e `AI_KEY` no ambiente da API. Com o provedor indisponível, a interface informa a falha e o restante da loja continua utilizável.

## Serviço publicado

O Dockerfile usa a raiz do repositório como contexto. Monte um diretório persistente em `/data` com escrita para o UID 65532. O processo atende na porta interna 8080. A rota pública `/portfolio/loja-lab/*` no Caddy encaminha apenas esse prefixo e sobrescreve `X-Lab-Peer` com o IP do cliente. O serviço usa uma rede interna para o Caddy e outra para o CLI Proxy API. Ao recriar o contêiner do Caddy, reconecte-o à rede da loja. A API aceita a origem pública do portfólio; no ambiente local, o inicializador configura as origens de loopback. A limpeza dos dados de sessões inativas após sete dias ocorre na abertura de novas sessões.

## Verificar

```sh
python integrations/loja/test_server.py
npm test -- tests/loja.spec.mjs
```

Os testes de servidor cobrem cota diária e renovação, cota por rede, restituição em falha do provedor, pedidos idempotentes, isolamento e reposição de estoque. O teste de navegador que consulta o modelo real roda com `PORTFOLIO_URL=https://juanblack1.github.io`.
