# Codice News Bot

> 🚧 **Em desenvolvimento** — projeto de estudo (Node.js/Express/Sequelize), construído aos poucos.

Ferramenta pra gerar carrosséis de notícias de tecnologia prontos pro Instagram:
busca notícias em feeds RSS, permite filtrar por data, você escolhe 4, e ela gera
os 6 slides em PNG prontos pra postar.

Não é uma ferramenta amarrada a um perfil específico — é genérica, pra qualquer
pessoa usar e personalizar com a própria marca (nome, @, cor, logo).

> Já existe uma versão funcional rodando localmente, com a paleta e identidade
> visual do [Codice Genesini](https://instagram.com/codicegenesini) (minha marca)
> aplicadas como exemplo padrão — mas trocar pra outra identidade é só editar um
> arquivo de configuração. Esse repositório é a versão "de aprendizado", construída
> peça por peça, mirando a mesma arquitetura da versão final. Pretendo incluir o
> projeto no meu portfólio quando estiver pronto.

## A ideia (visão completa do projeto)

1. O backend busca notícias de tecnologia em feeds RSS automaticamente
2. É possível buscar/filtrar as notícias por data
3. Um painel web lista o que foi encontrado
4. Você seleciona 4 notícias
5. O sistema gera 6 slides em PNG prontos pro carrossel (capa + 4 notícias + fechamento)
6. Você baixa o ZIP e posta manualmente no Instagram

## Status atual

As **Milestones 0 (Construção)** e **1 (Backend)** foram concluídas. O próximo passo é a **Milestone 2 (Gerador de imagens)**. O que já funciona hoje:

- Servidor Express com rotas separadas por arquivo, todas sob o prefixo `/api`
  (`/api/news` e `/api/carousel`)
- Banco SQLite com Sequelize; a tabela `articles` é criada ao subir o servidor
- Modelo `Article` pensado para os feeds RSS: `guid` único (para não repetir
  notícia), título, resumo, link, fonte, categoria, imagem e data de publicação
- Leitura automática de 3 feeds RSS (TabNews, Tecnoblog e Ars Technica) com o
  `rss-parser`
- Resumo limpo: o texto que vem do feed é tratado antes de salvar. Espaços e
  quebras de linha sobrando são removidos, e o título repetido no fim do resumo
  (como no Tecnoblog) é cortado. O TabNews já entrega o resumo cortado em cerca de
  200 caracteres, e isso é mantido como veio
- Categoria por feed: cada feed tem uma categoria fixa na lista `FEEDS` (`DEV`
  para o TabNews e `TECH` para o Tecnoblog e a Ars Technica), em vez das tags
  soltas do RSS, que mudam a cada notícia
- Imagem da notícia: quando o feed traz `media:content` (Tecnoblog e Ars Technica),
  a URL da imagem é salva em `imageUrl`. O TabNews não traz imagem, então fica
  `null`
- Salvamento sem repetir: cada notícia é procurada pelo `guid` e só é criada se
  ainda não existir (`findOrCreate`). Rodar a busca de novo não duplica nada
- Rota `POST /api/news/fetch`, que lê os 3 feeds, salva as notícias novas e
  responde com quantas entraram e quais feeds falharam. Se um feed falhar, os
  outros continuam sendo buscados
- Rota `GET /api/news`, que lista as notícias salvas no banco, da mais nova para a
  mais antiga, com filtro opcional por data (`from` e `to`)

O que ainda **não** existe nesta versão: geração de imagens (Playwright), painel web
(frontend) e modo de IA opcional.

## Stack

- **Node.js + Express** — servidor/API
- **Sequelize + SQLite** — banco de dados
- **rss-parser** — leitura dos feeds RSS
- _(planejado)_ **Playwright** — renderizar HTML → PNG pros slides
- _(planejado)_ **HTML/CSS/JS puro** — painel web

## Como rodar

Pré-requisito: Node.js 24 (definido no `.nvmrc`; com nvm, rode `nvm install`).

```bash
# 1. instalar dependências
npm install

# 2. iniciar o servidor
npm run dev
```

O servidor sobe em `http://localhost:3000`.

**No ar:** ainda não publicado. O deploy está previsto para a Milestone 4.

## Endpoints disponíveis hoje

| Método | Rota              | O que faz                                                                                                                       |
| ------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/`               | Teste rápido: responde "Hello World!"                                                                                           |
| `GET`  | `/api/news`       | Lista as notícias salvas (JSON), da mais nova para a mais antiga. Aceita filtro por data: `?from=YYYY-MM-DD` e `?to=YYYY-MM-DD` |
| `POST` | `/api/news/fetch` | Lê os feeds RSS e salva as notícias novas. Responde `{ "created": <novas>, "failed": [<feeds que falharam>] }`                  |
| `GET`  | `/api/carousel`   | Rota reservada para o carrossel; por enquanto só confirma que está funcionando                                                  |

### Exemplo de uso

Com o servidor rodando, em outro terminal:

```bash
# buscar e salvar as notícias novas dos feeds
curl -X POST http://localhost:3000/api/news/fetch
# resposta: {"created":94,"failed":[]}

# listar o que está salvo
curl http://localhost:3000/api/news

# listar só as notícias publicadas em um período (datas em UTC)
curl "http://localhost:3000/api/news?from=2026-12-10&to=2026-12-15"
```

Os dois parâmetros de data são opcionais e podem ser usados sozinhos. O `to`
inclui o dia inteiro. Uma data inválida responde `400`.

Rodar o `POST` de novo logo em seguida responde `{"created":0,"failed":[]}`: as notícias já
estão no banco e não são duplicadas.

## Estrutura do projeto

```
index.js                      # cria o servidor e monta as rotas
src/
  database.js                 # conexão com o SQLite (Sequelize)
  models/Article.js           # tabela articles
  routes/                     # endereços da API (news, carousel)
  controllers/newsController.js  # o que cada rota faz
  services/newsFetcher.js     # lê os feeds RSS e salva as notícias
```

O caminho de um pedido é: **rota → controller → service/model**. A rota só liga o
endereço à função, o controller responde ao pedido e o service faz o trabalho de
ler e salvar.

## Roadmap

O planejamento fica nas [Milestones do GitHub](https://github.com/auyber/codice_news_bot/milestones), com uma issue por tarefa. Resumo:

- [x] **Milestone 0: Construção** — base do projeto, scripts de execução e padronização de código (EditorConfig + Prettier)
- [x] **Milestone 1: Backend** — busca automática nos feeds RSS (com filtro por data, resumo limpo, categoria e imagem) e rotas `/api/news`
- [ ] **Milestone 2: Gerador de imagens** — template do carrossel e HTML → PNG com Playwright
- [ ] **Milestone 3: Painel** — listar as notícias, escolher 4 e gerar o carrossel
- [ ] **Milestone 4: Melhorias** — preview dos slides, histórico, busca automática agendada, modo de IA opcional e deploy

## Uso de IA neste projeto

Este é um projeto de aprendizado, e o uso de IA é aberto:

- O código foi **escrito à mão pelo autor**, assim como os commits e as mudanças
  no GitHub.
- O **Claude (Anthropic)** foi usado como mentor e revisor: explicou conceitos
  passo a passo, ajudou a organizar milestones e issues, revisou o andamento e
  **escreveu e atualizou a documentação deste README**.
- Também foram criadas aulas em vídeo explicando o código, a partir do próprio
  projeto, para reforçar o aprendizado.

---

Projeto de estudo e portfólio, por [@auyber](https://github.com/auyber).
