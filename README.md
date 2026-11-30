# Portfólio de Juan Veronez

[Abrir o portfólio](https://juanblack1.github.io/)

Portfólio em português com um catálogo pesquisável, quatro ferramentas autorais e demonstrações dos dez repositórios públicos com software identificados em 30 de novembro de 2026. Na mesma data, [Juanblack1](https://github.com/Juanblack1/Juanblack1) era a apresentação profissional e [Projetos](https://github.com/Juanblack1/Projetos) estava vazio.

A [Órbita Supply](https://juanblack1.github.io/#projeto/orbita-supply) integra uma loja fictícia com o assistente de compras da VJHTECH. A cota da IA, o estoque e os pedidos simulados são validados no servidor. [Código e execução da loja](integrations/loja/README.md).

O [Ateliê do Lojista](https://juanblack1.github.io/#projeto/atelie-do-lojista) permite personalizar a vitrine e as condições de venda com IA. O catálogo inclui também o [site da VJHTECH](https://vjhtech.com.br/) e o [VJH Ofertas](https://ofertas.vjhtech.com.br/).

## Executar em casa

Na pasta que contém `index.html`, execute `python -m http.server 4178` ou `py -m http.server 4178` no Windows. Abra [o endereço local](http://localhost:4178). O site utiliza módulos JavaScript nativos. Os arquivos não precisam de compilação. Abrir o HTML diretamente por `file://` impede o carregamento de módulos em navegadores modernos.

## Testes de regressão

Com Node.js e Python instalados, execute `npm ci`, `npx playwright install chromium` e `npm test`. A suíte abre um servidor local e verifica o menu móvel, a busca, a exportação, as entradas longas e a conversa por convite entre dois navegadores independentes e o retorno ao catálogo. Para testar uma publicação, defina `PORTFOLIO_URL` com o endereço público antes de executar os testes.

## Ferramentas do laboratório

| Ferramenta                                                                 | O que testar                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Estúdio de formas](https://juanblack1.github.io/#projeto/estudio-de-formas) | Escolha uma geometria e um material, gire a peça e exporte um PNG transparente. As superfícies usam a geometria de nós do Three.js. |
| [Atlas de Rotas](https://juanblack1.github.io/#projeto/atlas-de-rotas)     | Selecione até seis paradas, otimize a ordem e baixe as distâncias por trecho. O algoritmo usa Dijkstra para a malha de ruas sintética e compara todas as permutações, com saída e retorno ao depósito.                                                                                            |
| [Pulso de Caixa](https://juanblack1.github.io/#projeto/pulso-de-caixa)     | Altere saldo inicial, receita, custos e crescimento. Fixe uma base, compare seis meses e exporte os dois cenários em CSV.                                                                                                                                                                         |
| [Brief de Produto](https://juanblack1.github.io/#projeto/brief-de-produto) | Descreva a ideia, ajuste o escopo e exporte Markdown. O CLI Proxy API da VJHTECH gerou as oito fichas de referência durante a criação do projeto. A identificação de temas e a composição das fichas ocorrem localmente por associação de termos. O site público não chama modelos em tempo real. |

## Projetos do GitHub

| Projeto           | Experiência no portfólio                                                                          | Projeto completo                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Motoboy Manager | Painéis originais, com o repositório local de demonstração do próprio produto. A entrada abre a central de operações. | [Fonte](https://github.com/Juanblack1/motoboy-manager) |
| LumiKids | Jogos e histórias originais, catálogo público incluído na compilação, favoritos e progresso de visitante no navegador. | [Fonte](https://github.com/Juanblack1/LumiKids) |
| AgentOps Platform | Frontend público hospedado pelo projeto. Os serviços conectados dependem da disponibilidade da aplicação original. | [Aplicação](https://agentops-platform-rho.vercel.app) |
| ProjectChat | Cliente Next.js original com acesso anônimo. O convite de uso único conecta uma segunda pessoa. Cada sala tem armazenamento próprio no servidor por 24 horas. | [Fonte](https://github.com/Juanblack1/ProjectChat) |
| AI Service Desk | Portal original do solicitante, triagem determinística e regras de prioridade do repositório. Os chamados do visitante ficam no navegador. | [Fonte](https://github.com/Juanblack1/chamados-ia-platform) |
| Five Projects Lab | Cinco módulos da aplicação original. | [Aplicação](https://juanblack1.github.io/five-projects-lab/) |
| SquadsCLI | Leitor Markdown original da CLI. | [Fonte](https://github.com/Juanblack1/squadscli) |
| AI Element Picker | Captura de DOM e formatador da extensão em uma página de teste. | [Fonte](https://github.com/Juanblack1/ai-element-picker) |
| Pokémon Play | Pokédex do launcher. A execução dos jogos requer o aplicativo Windows. | [Launcher](https://github.com/Juanblack1/pokemonplay/releases/latest) |
| Hellen Designer | Vitrine pública compilada do frontend original. | [Aplicação](https://hellen-designer.vercel.app) |

### Edições de visitante

A interface do catálogo usa componentes do Bootstrap 5.3.8 servidos pelo próprio site. Os aplicativos preservam as interfaces de seus respectivos repositórios. O Estúdio de formas carrega sob demanda a geometria TorusKnotGeometry do Three.js 0.180.0 e renderiza no Canvas 2D.

O serviço de visitantes do ProjectChat está em `integrations/projectchat/`. Execute `python build.py` nessa pasta e publique com `npx wrangler@4 deploy` na conta Cloudflare responsável pelo Worker. O build usa uma revisão fixa do cliente original. Um Durable Object por sala armazena as duas identidades, mensagens e anexos. A expiração é aplicada a cada acesso e um alarme remove os dados.

Para reconstruir Motoboy Manager, LumiKids ou Service Desk, use uma cópia descartável do repositório original na revisão indicada em `integrations/catalog/build.py`, instale as dependências com `npm ci` na raiz e execute `python integrations/catalog/build.py <motoboy|lumikids|desk> <checkout>`. O script prepara a integração na cópia descartável e gera os arquivos estáticos em `vendor/`.

## Fonte e manutenção

`catalog.js` reúne os projetos, tecnologias e destinos oficiais. `labs/` contém as experiências e os conjuntos de dados locais. Os módulos do portfólio não dependem de cookies, analytics, CDNs ou credenciais. Os links individuais usam `#projeto/<identificador>`. O GitHub Pages serve o conteúdo da raiz da branch `main`.

Os módulos `vendor/picker.js` e `vendor/squads.js` são transcrições para JavaScript dos módulos TypeScript originais, com as licenças MIT correspondentes. O adaptador do inspetor troca a instrução de gravação via daemon pela indicação da captura no navegador. [Formatador do AI Element Picker](https://github.com/Juanblack1/ai-element-picker/blob/f29d776205cb21870fba8b9118c97b61618d284c/packages/shared/src/format.ts) · [Leitor de tarefas do SquadsCLI](https://github.com/Juanblack1/squadscli/blob/89b4069b46dc2d8144c51fb19617703e19be78b1/packages/artifact-engine/src/index.ts)

A Pokédex usa os campos de identificação, tipo, tamanho e atributos das formas padrão do catálogo público. Os procedimentos da vitrine vêm da lista padrão de serviços. As capturas de tela são dos projetos publicados ou de suas demonstrações. A abertura exibe cinco objetos 3D em WebGL, com rotação e paralaxe controladas pelo ponteiro, toque ou teclado. A renderização em Canvas 2D mantém a interação em equipamentos sem WebGL. A maquete do Atlas de Rotas é uma ilustração original gerada para este portfólio. As fontes Instrument Serif, DM Sans e IBM Plex Mono estão incluídas com suas licenças. [Catálogo do Pokémon Play](https://github.com/Juanblack1/pokemonplay/blob/8826039683552608152cfe9502eae5d65aa0e353/integrations/pokeplaydex-bundle/assets/assets/data/catalog.json) · [Serviços da Hellen Designer](https://github.com/Juanblack1/hellen-designer/blob/55e6ebffe53ff6cf735f97334bde5fe133253ee3/src/domain.ts) · [Five Projects Lab](https://github.com/Juanblack1/five-projects-lab)
