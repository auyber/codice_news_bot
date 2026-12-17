# Codice News Bot

> 🚧 **Em desenvolvimento** — projeto de estudo (Node.js/Express/Sequelize), construído aos poucos.

Ferramenta pra gerar carrosséis de notícias de tecnologia prontos pro Instagram:
busca notícias em feeds RSS, permite filtrar por data, você escolhe de 1 a 18 e
ela gera os slides em PNG (capa, notícias e fechamento) no template
**Tech News da Semana**. Dá pra revisar os textos, atualizar as imagens e baixar
tudo em ZIP.

Não é uma ferramenta amarrada a um perfil específico: o template é o padrão pra
todos, e o nome, o @, o logo e a cor de destaque ficam em um arquivo de
configuração. O padrão vem com a marca
[Codice Genesini](https://instagram.com/codicegenesini) (minha marca) como
exemplo.

## O fluxo

1. O backend busca notícias de tecnologia em feeds RSS
2. O painel web lista o que foi encontrado, com filtro por data
3. Você seleciona de 1 a 18 notícias
4. O sistema gera os slides: capa, uma lâmina por notícia e fechamento
5. Você amplia a prévia, ajusta os textos e atualiza os slides
6. Baixa o ZIP e posta manualmente no Instagram

## Status atual

As **Milestones 0 (Construção)**, **1 (Backend)**, **2 (Gerador de imagens)** e
**3 (Painel)** foram concluídas. O que já funciona hoje:

### Notícias

- Leitura de 3 feeds RSS (TabNews, Tecnoblog e Ars Technica) com o `rss-parser`
- Resumo limpo: espaços e quebras de linha sobrando são removidos, e o título
  repetido no fim do resumo (como no Tecnoblog) é cortado
- Categoria fixa por feed (`DEV` para o TabNews e `TECH` para o Tecnoblog e a Ars
  Technica)
- Imagem da notícia: procurada no `enclosure`, no `media:content`, no
  `media:thumbnail` e, por último, na primeira imagem do texto do post, ignorando
  logos e ícones do tema do site. Os posts do TabNews costumam não ter imagem
- Salvamento sem repetir: cada notícia é identificada pelo `guid`. Se ela já
  existe, só o endereço da imagem é atualizado

### Painel

- Botão para buscar notícias novas e filtro por data
- Seleção de 1 a 18 notícias (o carrossel do Instagram vai até 20 slides)
- Prévia dos slides, que amplia ao clicar
- Revisão dos textos: edição e período da capa e, em cada notícia, título, resumo,
  categoria, fonte e URL da imagem. As mudanças valem só para aquele carrossel, o
  banco não é alterado
- Download em ZIP, desativado enquanto houver mudança que não está nos slides

### Slides

- Templates HTML/CSS de capa, notícia e fechamento, com campos `{{...}}`
  preenchidos com os dados. O texto é escapado, então símbolos como `<` e `&` não
  quebram o slide
- O Playwright abre cada HTML em um Chromium sem janela e salva um PNG de
  1080x1350 na pasta `output/` (que não vai para o Git)
- Slide de notícia sem imagem (ou com imagem que não carrega) é gerado sem o
  quadro da foto

O que ainda **não** existe: histórico de carrosséis, busca automática agendada,
modo de IA opcional e deploy.

## Stack

- **Node.js + Express**: servidor e API
- **Sequelize + SQLite**: banco de dados
- **rss-parser**: leitura dos feeds RSS
- **Playwright**: HTML para PNG
- **archiver**: ZIP com os slides
- **HTML, CSS e JavaScript puro**: painel web e templates dos slides

## Como rodar

Pré-requisito: Node.js 24 (definido no `.nvmrc`; com nvm, rode `nvm install`).

```bash
# 1. instalar dependências
npm install

# 2. baixar o navegador que o Playwright usa para gerar as imagens
npx playwright install chromium

# 3. iniciar o servidor
npm run dev
```

O painel abre em `http://localhost:3000`. As fontes dos slides vêm do Google
Fonts, então é preciso estar conectado à internet.

No Linux (incluindo o WSL), o navegador pode precisar de bibliotecas do sistema. Se
a geração de imagem falhar com o erro `error while loading shared libraries`, rode
`npx playwright install-deps chromium` (pede a senha do `sudo`).

**No ar:** ainda não publicado. O deploy está previsto para a Milestone 4.

## Endpoints

| Método | Rota                             | O que faz                                                                                                                       |
| ------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/`                              | Abre o painel web                                                                                                               |
| `GET`  | `/api/news`                      | Lista as notícias salvas (JSON), da mais nova para a mais antiga. Aceita filtro por data: `?from=YYYY-MM-DD` e `?to=YYYY-MM-DD` |
| `POST` | `/api/news/fetch`                | Lê os feeds e salva as notícias novas. Responde `{ "created": <novas>, "failed": [<feeds que falharam>] }`                      |
| `POST` | `/api/carousel/generate`         | Gera os slides das notícias enviadas e responde `{ "slides": ["/output/slide-1.png", ...] }`                                    |
| `GET`  | `/api/carousel/download?total=N` | Baixa os `N` primeiros slides gerados em um ZIP (`N` de 3 a 20)                                                                 |
| `GET`  | `/output/slide-N.png`            | Entrega a imagem de um slide já gerado                                                                                          |

O corpo do `POST /api/carousel/generate`:

| Campo        | O que é                                                                                            |
| ------------ | -------------------------------------------------------------------------------------------------- |
| `articleIds` | Obrigatório. De 1 a 18 ids, na ordem em que aparecem no carrossel                                  |
| `edits`      | Opcional. Textos alterados por id: `title`, `summary`, `category`, `source` e `imageUrl`           |
| `cover`      | Opcional. `edition` e `period` da capa. Vazios, usam a edição do `brand.js` e a semana (seg a sex) |

Ele responde `400` para quantidade de ids inválida, título vazio ou endereço de
imagem que não começa com `http`, e `404` se algum id não existir.

### Exemplo de uso

Com o servidor rodando, em outro terminal:

```bash
# buscar e salvar as notícias novas dos feeds
curl -X POST http://localhost:3000/api/news/fetch

# listar as notícias de um período (datas em UTC)
curl "http://localhost:3000/api/news?from=2026-12-10&to=2026-12-15"

# gerar um carrossel com 3 notícias (5 slides)
curl -X POST http://localhost:3000/api/carousel/generate \
  -H "Content-Type: application/json" \
  -d '{"articleIds":[31,1,2]}'

# baixar os 5 slides
curl -o carrossel.zip "http://localhost:3000/api/carousel/download?total=5"
```

Gerar de novo substitui os arquivos anteriores.

## Personalizando a marca

Tudo que é da marca fica em `config/brand.js`:

| Campo         | O que muda                                                  |
| ------------- | ----------------------------------------------------------- |
| `name`        | Nome no slide de fechamento                                 |
| `handle`      | @ que aparece nos slides                                    |
| `edition`     | Número da edição na capa (também dá pra mudar no painel)    |
| `logo`        | Opcional: caminho de uma imagem a partir da raiz do projeto |
| `accentColor` | Cor de destaque                                             |
| `closingText` | Texto do slide de fechamento                                |

## Estrutura do projeto

```
index.js                         # cria o servidor e monta as rotas
config/brand.js                  # nome, @, edição, logo, cor e texto final
src/
  database.js                    # conexão com o SQLite (Sequelize)
  models/Article.js              # tabela articles
  routes/                        # endereços da API (news, carousel)
  controllers/                   # o que cada rota faz (news e carousel)
  services/newsFetcher.js        # lê os feeds RSS e salva as notícias
  services/slideRenderer.js      # preenche os templates e gera os PNGs
  templates/                     # HTML/CSS dos slides (cover, news e closing)
  public/                        # painel web (HTML, CSS e JavaScript)
output/                          # PNGs gerados (fora do Git)
```

O caminho de um pedido é: **rota → controller → service/model**. A rota só liga o
endereço à função, o controller responde ao pedido e o service faz o trabalho de
ler, salvar e gerar as imagens.

## Roadmap

O planejamento fica nas [Milestones do GitHub](https://github.com/auyber/codice_news_bot/milestones), com uma issue por tarefa. Resumo:

- [x] **Milestone 0: Construção** — base do projeto, scripts de execução e padronização de código (EditorConfig + Prettier)
- [x] **Milestone 1: Backend** — busca automática nos feeds RSS (com filtro por data, resumo limpo, categoria e imagem) e rotas `/api/news`
- [x] **Milestone 2: Gerador de imagens** — templates do carrossel, HTML → PNG com Playwright, rota `/api/carousel/generate` e config da marca
- [x] **Milestone 3: Painel** — listar e filtrar as notícias, gerar o carrossel, revisar os textos e baixar o ZIP
- [ ] **Milestone 4: Melhorias** — histórico, busca automática agendada, modo de IA opcional e deploy

## Uso de IA neste projeto

Este é um projeto de aprendizado, e foi utilizada IA (Claude, da Anthropic) para:

- Revisar o código, organizar milestones e issues, revisar o andamento e escrever
  e atualizar a documentação deste README.
- Criar aulas em vídeo explicando o código, a partir do próprio projeto, para
  reforçar o aprendizado.

---

Projeto de estudo e portfólio, por [@auyber](https://github.com/auyber).
