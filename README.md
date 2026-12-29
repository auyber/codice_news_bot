# Codice News Bot

> 🚧 **Em desenvolvimento** — projeto de estudo (Node.js/Express/Sequelize), construído aos poucos.

Ferramenta pra gerar carrosséis de notícias de tecnologia prontos pro Instagram:
busca notícias em feeds RSS, permite filtrar por data, você escolhe de 1 a 18 e
ela gera os slides em PNG (capa, notícias e fechamento) no template
**Tech News da Semana**. Dá pra revisar os textos, atualizar as imagens, baixar
tudo em ZIP e rever os carrosséis antigos no histórico. Opcionalmente, uma IA ajuda a escolher as notícias, melhorar os
textos e escrever a legenda do post.

Não é uma ferramenta amarrada a um perfil específico: o template é o padrão pra
todos, e o nome, o @, o logo e a cor de destaque ficam em um arquivo de
configuração. O padrão vem com a marca
[Codice Genesini](https://instagram.com/codicegenesini) (minha marca) como
exemplo.

## O fluxo

1. O backend busca notícias de tecnologia em feeds RSS (na hora que você pedir ou
   nos horários que você definir)
2. O painel web lista o que foi encontrado, com filtro por data
3. Você seleciona de 1 a 18 notícias (ou pede para a IA sugerir as melhores)
4. O sistema gera os slides: capa, uma lâmina por notícia e fechamento
5. Você amplia a prévia, ajusta os textos (a IA pode melhorar) e atualiza os slides
6. Gera a legenda do post com a IA, se quiser
7. Baixa o ZIP e posta manualmente no Instagram. O carrossel fica salvo no histórico

## Status atual

As **Milestones 0 (Construção)**, **1 (Backend)**, **2 (Gerador de imagens)**,
**3 (Painel)**, **4 (Melhorias)** e **5 (Visual)** foram concluídas. O que funciona hoje:

### Notícias

- Leitura de 8 feeds RSS com o `rss-parser`: TabNews, Tecnoblog, MeioBit,
  Canaltech, TecMundo, Ars Technica, The Verge e TechCrunch. Eles são lidos ao
  mesmo tempo, e um feed que falha não atrapalha os outros: o painel mostra quais
  falharam. A lista fica em `config/feeds.js`, então para trocar ou acrescentar uma
  fonte basta copiar uma linha. Os endereços dos feeds são os do projeto original,
  e um feed pode mudar de endereço com o tempo
- Resumo em frases completas: o texto é limpo (espaços sobrando, título repetido no
  fim, "Leia mais" e o "The post ... appeared first on ..." de alguns feeds saem) e
  cortado só no fim de uma frase, com até 220 caracteres. Se nenhuma frase cabe,
  corta na última palavra e coloca reticências
- Categoria fixa por feed (`DEV` para o TabNews e `TECH` para os demais)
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
- O navegador é aberto uma vez só por carrossel e reaproveitado em todos os slides,
  em vez de abrir um por slide

### Histórico

- Cada carrossel gerado é salvo (edição, período, quantidade de slides, os textos
  das notícias e uma cópia dos PNGs em `output/history/`)
- "Atualizar slides" regrava o mesmo carrossel; só um novo "Gerar carrossel" cria
  outro registro
- A seção **Histórico de carrosséis**, no painel, mostra a capa, a data, as
  primeiras notícias e um link para baixar o ZIP de cada um

### Busca agendada

- Com `FETCH_TIMES` no `.env` (por exemplo `08:00,18:00`), o servidor busca as
  notícias sozinho nesses horários, enquanto estiver aberto. Se o computador estiver
  desligado ou o servidor fechado na hora, aquela busca não acontece
- O painel mostra os horários, a próxima busca e o resultado da última, e atualiza a
  lista quando uma busca automática traz notícias
- Sem `FETCH_TIMES`, a busca automática fica desligada

### Visual

- Painel em tema escuro, com a cor de destaque da marca (`accentColor` do
  `config/brand.js`, entregue ao painel pela rota `/api/brand`) e a categoria de
  cada notícia em uma etiqueta
- Fundo 3D feito com [Three.js](https://threejs.org/): uma chuva de letras e
  símbolos em profundidade que cai mais rápido enquanto a página rola e se mexe
  de leve com o mouse
- Formas 3D nas laterais da lista: quando uma notícia aparece inteira na tela,
  surge uma forma da categoria dela, acompanha a notícia e some em seguida. SEC é
  um hacker encapuzado com notebook e escudo; IA é uma rede de pontos; DEV é
  `</>`; WEB é um globo; TOOLS é uma engrenagem; TECH é um chip. NEWS não tem
  forma. No máximo duas aparecem ao mesmo tempo, com intervalo entre elas
- Botão **Efeitos 3D** para ligar e desligar, com a escolha guardada no navegador.
  Os efeitos começam desligados para quem pede "reduzir movimento" no sistema,
  não aparecem sem WebGL, pausam quando a aba fica escondida e, em telas
  estreitas (sem espaço nas laterais), mostram só a chuva
- A biblioteca `three` é servida pelo próprio servidor (`/vendor/three/`), então
  funciona sem internet

### IA (opcional)

- Três provedores, escolhidos no painel: **Ollama** (padrão, roda no seu
  computador), **Claude** e **ChatGPT**. Também dá para desligar a IA
- Ao trocar de provedor, o painel avisa o que falta para ele funcionar
- **Sugerir melhores com IA**: marca as notícias mais relevantes da lista e mostra
  o motivo de cada uma
- **Melhorar com IA**: traduz e reescreve título e resumo de cada notícia
- **Gerar legenda com IA**: escreve a legenda e as hashtags do post, com botão para
  copiar

Veja como configurar em [Configurando a IA](#configurando-a-ia).

O que ainda **não** existe: deploy (o projeto roda só no seu computador) e login. O
painel foi pensado para uso pessoal, então não deve ficar aberto na internet sem
uma proteção.

## Stack

- **Node.js + Express**: servidor e API
- **Sequelize + SQLite**: banco de dados
- **rss-parser**: leitura dos feeds RSS
- **Playwright**: HTML para PNG
- **archiver**: ZIP com os slides
- **Ollama, Claude ou ChatGPT** (opcional): IA para sugerir, melhorar e legendar.
  As chamadas usam o `fetch` do próprio Node, sem biblioteca extra
- **HTML, CSS e JavaScript puro**: painel web e templates dos slides
- **Three.js**: fundo e formas 3D do painel (instalado pelo npm, sem CDN)
- **Teste automatizado do próprio Node** (`node --test`), sem biblioteca extra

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

A IA é opcional. Com o Ollama instalado, ela já funciona sem configurar nada. Para
usar o Claude ou o ChatGPT, veja [Configurando a IA](#configurando-a-ia).

### Testes

```bash
npm test
```

São testes automatizados (`tests/`) que rodam em segundos, sem internet, sem abrir
o navegador e sem mexer no seu banco, na pasta `output/` ou no `.env`: os feeds, as
IAs e o Playwright são simulados. Eles cobrem a limpeza dos resumos, a leitura dos
feeds, a camada de IA com os três provedores, a geração dos slides, o histórico, o
agendador e as rotas da API. Do painel, só as regras dos efeitos 3D (cores, posição
das formas, tempo de vida e limite de formas na tela, em `src/public/effects/logic.mjs`)
e os arquivos servidos são testados. O que **não** é testado de forma automática é o
que aparece na tela (o HTML, o JavaScript e o desenho 3D no navegador): isso é
conferido na mão.

Para formatar o código antes de commitar: `npm run lint:fix` (e `npm run lint:check`
só confere).

**No ar:** ainda não publicado.

## Endpoints

| Método | Rota                                 | O que faz                                                                                                                          |
| ------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/`                                  | Abre o painel web                                                                                                                  |
| `GET`  | `/api/news`                          | Lista as notícias salvas (JSON), da mais nova para a mais antiga. Aceita filtro por data: `?from=YYYY-MM-DD` e `?to=YYYY-MM-DD`    |
| `POST` | `/api/news/fetch`                    | Lê os feeds e salva as notícias novas. Responde `{ "created": <novas>, "failed": [<feeds que falharam>] }`                         |
| `GET`  | `/api/news/schedule`                 | Estado da busca agendada: `{ "enabled", "times", "next", "running", "lastRun" }`                                                   |
| `POST` | `/api/carousel/generate`             | Gera os slides das notícias enviadas, salva no histórico e responde `{ "id", "slides": ["/output/slide-1.png", ...] }`             |
| `GET`  | `/api/carousel/download?total=N`     | Baixa os `N` primeiros slides gerados em um ZIP (`N` de 3 a 20)                                                                    |
| `GET`  | `/api/carousel/history`              | Lista os carrosséis salvos (os 50 mais novos), do mais novo para o mais antigo                                                     |
| `GET`  | `/api/carousel/history/:id/download` | Baixa o ZIP de um carrossel do histórico                                                                                           |
| `GET`  | `/api/brand`                         | Dados da marca para o painel: `{ "name", "handle", "accentColor" }`                                                                |
| `GET`  | `/output/slide-N.png`                | Entrega a imagem de um slide já gerado                                                                                             |
| `GET`  | `/api/ai/status`                     | Diz se a IA está pronta: `{ "provider", "enabled", "ready", "missing" }`. Aceita `?provider=ollama`, `claude`, `chatgpt` ou `none` |
| `POST` | `/api/ai/curate`                     | Escolhe as melhores notícias de uma lista. Responde `{ "picks": [{ "id", "reason" }] }`                                            |
| `POST` | `/api/ai/rewrite`                    | Traduz e reescreve título e resumo. Responde `{ "improved": [...], "failed": [...] }`                                              |
| `POST` | `/api/ai/caption`                    | Escreve a legenda do post. Responde `{ "caption", "hashtags" }`                                                                    |

O corpo do `POST /api/carousel/generate`:

| Campo        | O que é                                                                                            |
| ------------ | -------------------------------------------------------------------------------------------------- |
| `articleIds` | Obrigatório. De 1 a 18 ids, na ordem em que aparecem no carrossel                                  |
| `edits`      | Opcional. Textos alterados por id: `title`, `summary`, `category`, `source` e `imageUrl`           |
| `cover`      | Opcional. `edition` e `period` da capa. Vazios, usam a edição do `brand.js` e a semana (seg a sex) |
| `carouselId` | Opcional. Id de um carrossel já salvo: ele é regravado em vez de criar outro registro              |

Ele responde `400` para quantidade de ids inválida, título vazio ou endereço de
imagem que não começa com `http`, e `404` se algum id não existir.

Os `POST /api/ai/...` recebem um JSON com `provider` (opcional, usa o padrão do
servidor) e `items`, a lista de notícias (`id` e `title` são obrigatórios; `source`
e `summary` ajudam a IA). O `curate` aceita até 60 notícias e um `count` de 1 a 18
(padrão 6). O `rewrite` e o `caption` aceitam até 18.

Erros: `400` para pedido inválido, `409` quando a IA está desligada ou falta algo
(a resposta traz `missing` com o que falta) e `502` quando a IA responde algo
inútil ou falha.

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

Gerar de novo substitui os arquivos de `output/slide-N.png`; as cópias do histórico
ficam guardadas.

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

## Configurando a IA

A IA é **opcional**: sem ela, o projeto funciona do mesmo jeito. Ela entra em três
botões do painel:

| Botão                       | O que a IA faz                                                                  |
| --------------------------- | ------------------------------------------------------------------------------- |
| **Sugerir melhores com IA** | Escolhe 6 notícias entre as da lista (até 60) e explica o motivo de cada uma    |
| **Melhorar com IA**         | Traduz e reescreve título e resumo de cada notícia do carrossel                 |
| **Gerar legenda com IA**    | Escreve a legenda do post e as hashtags, num campo editável com botão de copiar |

A IA só trabalha com o texto das notícias, e nada é publicado sozinho. Ela pode
errar (trocar uma categoria, misturar idiomas, escolher notícias parecidas), então
sempre revise antes de usar.

### Escolhendo o provedor

O seletor **IA**, no topo do painel, troca o provedor na hora e avisa o que falta
para ele funcionar. O padrão de quando o servidor abre vem da variável
`AI_PROVIDER`.

| Provedor        | Valor     | Custo                             | O que precisa                                          |
| --------------- | --------- | --------------------------------- | ------------------------------------------------------ |
| Ollama (padrão) | `ollama`  | Grátis, roda no seu computador    | Ollama aberto e o modelo baixado                       |
| Claude          | `claude`  | Pago por uso, na API da Anthropic | Chave de API em `ANTHROPIC_API_KEY`                    |
| ChatGPT         | `chatgpt` | Pago por uso, na API da OpenAI    | Chave de API em `OPENAI_API_KEY`                       |
| Desligada       | `none`    | -                                 | Nada. Os botões de IA respondem que ela está desligada |

### Ollama (padrão)

1. Instale o [Ollama](https://ollama.com) e deixe-o aberto
2. Baixe o modelo: `ollama pull llama3.1`
3. Pronto. Sem `.env`, o projeto usa `http://localhost:11434` e o `llama3.1`

Modelos locais são mais lentos (sem placa de vídeo, uma legenda leva cerca de um
minuto) e erram mais do que o Claude e o ChatGPT. Para usar outro modelo, mude
`OLLAMA_MODEL`.

No **WSL com o Ollama instalado no Windows**, o `localhost` do WSL não alcança o
Ollama por padrão. Ative a rede espelhada: no arquivo `%UserProfile%\.wslconfig`
(no Windows) coloque `[wsl2]` e `networkingMode=mirrored`, e rode `wsl --shutdown`.

### Claude e ChatGPT

Os dois usam **chave de API própria, cobrada à parte da assinatura**: ter o Claude
Pro ou o ChatGPT Plus não dá acesso à API. Cada pedido gasta um pouco de crédito.

1. Crie uma chave em [console.anthropic.com](https://console.anthropic.com) (Claude)
   ou em [platform.openai.com](https://platform.openai.com) (ChatGPT)
2. Copie o `.env.example` para `.env` e cole a chave:
   ```bash
   cp .env.example .env
   ```
3. Reinicie o servidor. O `node --watch` não reinicia quando só o `.env` muda

A chave fica só no `.env`, que está no `.gitignore` e **nunca vai para o GitHub**.
Não coloque a chave no código nem no painel.

O fluxo completo foi testado com o Ollama. As chamadas ao Claude e ao ChatGPT
seguem a documentação das duas APIs, mas ainda não foram testadas com uma chave
real.

### Variáveis do `.env`

| Variável            | Padrão                   | Para que serve                                                           |
| ------------------- | ------------------------ | ------------------------------------------------------------------------ |
| `AI_PROVIDER`       | `ollama`                 | Provedor ao abrir: `ollama`, `claude`, `chatgpt` ou `none`               |
| `OLLAMA_HOST`       | `http://localhost:11434` | Endereço do Ollama                                                       |
| `OLLAMA_MODEL`      | `llama3.1`               | Modelo do Ollama                                                         |
| `ANTHROPIC_API_KEY` | vazio                    | Chave da API da Anthropic (Claude)                                       |
| `CLAUDE_MODEL`      | `claude-haiku-5-5`       | Modelo do Claude                                                         |
| `OPENAI_API_KEY`    | vazio                    | Chave da API da OpenAI (ChatGPT)                                         |
| `OPENAI_MODEL`      | `gpt-4o-mini`            | Modelo do ChatGPT                                                        |
| `FETCH_TIMES`       | vazio                    | Horários da busca automática, como `08:00,18:00`. Vazio ou `off` desliga |
| `TZ`                | do computador            | Fuso dos horários da busca automática, como `America/Sao_Paulo`          |

Os modelos padrão do Claude e do ChatGPT são pequenos e baratos. Se o provedor
aposentar algum deles, basta colocar o nome de outro modelo na variável.

## Estrutura do projeto

```
index.js                         # liga o servidor, o banco e a busca agendada
.env.example                     # modelo do .env (IA, chaves e horários da busca)
config/brand.js                  # nome, @, edição, logo, cor e texto final
config/feeds.js                  # fontes de notícias (feeds RSS)
config/ai.js                     # provedor de IA, modelos e chaves
config/schedule.js               # horários da busca automática
config/env.js                    # carrega o .env
config/paths.js                  # pasta onde os slides são salvos
src/
  app.js                         # monta o Express (sem ligar o servidor)
  database.js                    # conexão com o SQLite (Sequelize)
  models/                        # tabelas: Article e Carousel (histórico)
  routes/                        # endereços da API (news, carousel, ai, brand)
  controllers/                   # o que cada rota faz (news, carousel e ai)
  services/newsFetcher.js        # lê os feeds RSS e salva as notícias
  services/summary.js            # limpa e corta os resumos em frases completas
  services/slideRenderer.js      # preenche os templates e gera os PNGs
  services/history.js            # salva e lista os carrosséis gerados
  services/scheduler.js          # roda a busca nos horários definidos
  services/ai.js                 # fala com o Ollama, o Claude e o ChatGPT
  templates/                     # HTML/CSS dos slides (cover, news e closing)
  public/                        # painel web (HTML, CSS e JavaScript)
  public/effects/                # efeitos 3D: chuva de letras, formas e regras (Three.js)
tests/                           # testes automatizados (npm test)
output/                          # PNGs gerados e histórico (fora do Git)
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
- [x] **Milestone 4: Melhorias** — IA opcional (Ollama, Claude e ChatGPT), mais fontes de notícias, resumos em frases completas, navegador reaproveitado, testes automatizados, histórico de carrosséis e busca automática agendada
- [x] **Milestone 5: Visual** — painel em tema escuro com a cor da marca, fundo 3D com chuva de letras que reage ao scroll e formas 3D por categoria (com um hacker para SEC)

## Uso de IA neste projeto

Este é um projeto de aprendizado e de portfólio, feito com ajuda de IA (Claude, da
Anthropic). Para deixar claro como ela entrou:

- **Revisão e documentação:** o Claude revisou o código, ajudou a organizar
  milestones e issues, acompanhou o andamento e escreveu e atualizou este README.
- **Aulas:** ele também me ajudou a criar aulas em vídeo explicando o código, a
  partir do próprio projeto, para reforçar o aprendizado.
- **Modo de IA, painel e Milestone 4:** a integração com a IA (provedores, rotas
  `/api/ai` e os botões do painel), o front-end do painel nessa fase e o restante
  das melhorias da Milestone 4 (mais fontes, resumos, testes, histórico e busca
  agendada) foram implementados com o Claude, para ganhar velocidade. Eu defini o que construir, escolhi as decisões
  (Ollama como padrão, chaves só no `.env`, aviso do que falta), testei no
  navegador, revisei e fiz os commits.
- **Visual e Milestone 5:** o tema escuro e os efeitos 3D (chuva de letras, formas
  por categoria e o hacker) foram criados com o Claude, a partir da minha ideia de
  um painel mais interativo e bonito, com cor da marca, sem poluir. Eu escolhi a
  técnica (Three.js), as categorias com forma, testei no meu navegador e ajustei
  o que não ficou bom.

---

Projeto de estudo e portfólio, por [@auyber](https://github.com/auyber).
