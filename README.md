# Portfólio de Juan Veronez

[Abrir o portfólio](https://juanblack1.github.io/)

Portfólio em português com um catálogo pesquisável, três ferramentas autorais e demonstrações dos dez repositórios públicos com software identificados em 30 de novembro de 2026. Na mesma data, [Juanblack1](https://github.com/Juanblack1/Juanblack1) era a apresentação profissional e [Projetos](https://github.com/Juanblack1/Projetos) estava vazio.

## Executar em casa

Na pasta que contém `index.html`, execute `python -m http.server 4178` ou `py -m http.server 4178` no Windows. Abra [o endereço local](http://localhost:4178). O site utiliza módulos JavaScript nativos. Os arquivos não precisam de compilação. Abrir o HTML diretamente por `file://` impede o carregamento de módulos em navegadores modernos.

## Testes de regressão

Com Node.js e Python instalados, execute `npm ci`, `npx playwright install chromium` e `npm test`. A suíte abre um servidor local e verifica o menu móvel, a busca, a exportação, as entradas longas e o envio simultâneo em duas abas. Para testar uma publicação, defina `PORTFOLIO_URL` com o endereço público antes de executar os testes.

## Ferramentas do laboratório

| Ferramenta                                                                 | O que testar                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Atlas de Rotas](https://juanblack1.github.io/#projeto/atlas-de-rotas)     | Selecione até seis paradas, otimize a ordem e baixe as distâncias por trecho. O algoritmo usa Dijkstra para a malha de ruas sintética e compara todas as permutações, com saída e retorno ao depósito.                                                                                            |
| [Pulso de Caixa](https://juanblack1.github.io/#projeto/pulso-de-caixa)     | Altere saldo inicial, receita, custos e crescimento. Fixe uma base, compare seis meses e exporte os dois cenários em CSV.                                                                                                                                                                         |
| [Brief de Produto](https://juanblack1.github.io/#projeto/brief-de-produto) | Descreva a ideia, ajuste o escopo e exporte Markdown. O CLI Proxy API da VJHTECH gerou as oito fichas de referência durante a criação do projeto. A identificação de temas e a composição das fichas ocorrem localmente por associação de termos. O site público não chama modelos em tempo real. |

## Projetos do GitHub

| Projeto           | Experiência no portfólio                                                                          | Projeto completo                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Motoboy Manager   | Despacho, coleta e confirmação de entrega em um pedido de demonstração                            | [Aplicação](https://motoboy-manager.vercel.app)                               |
| LumiKids          | Três temas com contas do minijogo original                                                        | [Aplicação](https://lumikids.vercel.app)                                      |
| AgentOps Platform | Consulta local com fonte identificada e revisão humana                                            | [Aplicação](https://agentops-platform-rho.vercel.app)                         |
| ProjectChat       | Conversa entre dois perfis, com armazenamento local e sincronização entre abas do mesmo navegador | [Aplicação](https://projectchat-demo.vercel.app)                              |
| AI Service Desk   | Abertura, priorização, atribuição e resolução em uma fila de demonstração                         | [Aplicação](https://chamados-ia-platform.vercel.app)                          |
| Five Projects Lab | Aplicação original incorporada com cinco módulos                                                  | [Aplicação](https://juanblack1.github.io/five-projects-lab/)                  |
| SquadsCLI         | Leitor original de cartões Markdown com exportação de JSON                                        | [CLI e cockpit](https://github.com/Juanblack1/squadscli)                      |
| AI Element Picker | Captura do DOM e formatador original da extensão sobre uma interface de teste                     | [Extensão](https://github.com/Juanblack1/ai-element-picker)                   |
| Pokémon Play      | Busca e atributos de 1.025 espécies do catálogo integrado ao launcher                             | [Launcher Windows](https://github.com/Juanblack1/pokemonplay/releases/latest) |
| Hellen Designer   | Vitrine de procedimentos com os dados de referência do projeto                                    | [Vitrine oficial](https://hellen-designer.vercel.app)                         |

As aplicações externas que permitem incorporação também abrem na aba **Aplicação original**. O projeto da Hellen restringe a incorporação de seu site oficial. Os dados de teste e as ações locais são independentes das contas e dos bancos dos projetos publicados. As aplicações originais e as consultas do GitHub Radar dependem de conectividade.

## Fonte e manutenção

`catalog.js` reúne os projetos, tecnologias e destinos oficiais. `labs/` contém as experiências e os conjuntos de dados locais. Os módulos do portfólio não dependem de cookies, analytics, CDNs ou credenciais. Os links individuais usam `#projeto/<identificador>`. O GitHub Pages serve o conteúdo da raiz da branch `main`.

Os módulos `vendor/picker.js` e `vendor/squads.js` são transcrições para JavaScript dos módulos TypeScript originais, com as licenças MIT correspondentes. O adaptador do inspetor troca a instrução de gravação via daemon pela indicação da captura no navegador. [Formatador do AI Element Picker](https://github.com/Juanblack1/ai-element-picker/blob/f29d776205cb21870fba8b9118c97b61618d284c/packages/shared/src/format.ts) · [Leitor de tarefas do SquadsCLI](https://github.com/Juanblack1/squadscli/blob/89b4069b46dc2d8144c51fb19617703e19be78b1/packages/artifact-engine/src/index.ts)

A Pokédex usa os campos de identificação, tipo, tamanho e atributos das formas padrão do catálogo público. Os procedimentos da vitrine vêm da lista padrão de serviços. As capturas de tela são dos projetos publicados ou de suas demonstrações. A maquete do Atlas de Rotas é uma ilustração original gerada para este portfólio. As fontes DM Sans e IBM Plex Mono estão incluídas com suas licenças. [Catálogo do Pokémon Play](https://github.com/Juanblack1/pokemonplay/blob/8826039683552608152cfe9502eae5d65aa0e353/integrations/pokeplaydex-bundle/assets/assets/data/catalog.json) · [Serviços da Hellen Designer](https://github.com/Juanblack1/hellen-designer/blob/55e6ebffe53ff6cf735f97334bde5fe133253ee3/src/domain.ts) · [Five Projects Lab](https://github.com/Juanblack1/five-projects-lab)
