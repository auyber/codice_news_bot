# Codice News Bot

[English](README.md) | **Português (Brasil)**

Gera carrosséis de notícias de tecnologia prontos para o Instagram. O app lê feeds
RSS, permite filtrar por data, você escolhe de 1 a 18 notícias e ele gera os slides
em PNG (capa, uma lâmina por notícia e fechamento) no template **"Tech News da
Semana"**. Dá para revisar os textos, atualizar as imagens, baixar tudo em ZIP e
rever os carrosséis antigos no histórico. Uma IA (opcional) pode escolher as
melhores notícias, melhorar os textos e escrever a legenda do post.

Não é uma ferramenta amarrada a um perfil: o template é o mesmo para todos, e o
nome, o @, o logo e a cor de destaque ficam em um arquivo de configuração. O padrão
vem com a marca [Codice Genesini](https://instagram.com/codicegenesini) (minha
marca) como exemplo, e o [guia de personalização](#personalizando-a-marca-e-os-slides)
mais abaixo mostra como deixá-lo com a sua cara.

## Sumário

- [Como funciona](#como-funciona)
- [O que ele faz](#o-que-ele-faz)
- [Como começar](#como-começar)
- [Seu primeiro carrossel, passo a passo](#seu-primeiro-carrossel-passo-a-passo)
- [Configurando a IA](#configurando-a-ia)
- [Busca agendada](#busca-agendada)
- [Personalizando a marca e os slides](#personalizando-a-marca-e-os-slides)
- [Efeitos 3D](#efeitos-3d)
- [API](#api)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Testes e scripts](#testes-e-scripts)
- [Segurança](#segurança)
- [Roadmap](#roadmap)
- [Uso de IA neste projeto](#uso-de-ia-neste-projeto)

## Como funciona

1. O backend busca notícias de tecnologia em feeds RSS (na hora que você pedir ou
   nos horários que você definir)
2. O painel web lista o que foi encontrado, com filtro por data
3. Você seleciona de 1 a 18 notícias (ou pede para a IA sugerir as melhores)
4. O sistema gera os slides: capa, uma lâmina por notícia e fechamento
5. Você amplia a prévia, ajusta os textos (a IA pode melhorar) e atualiza os slides
6. Gera a legenda do post com a IA, se quiser
7. Baixa o ZIP e posta manualmente no Instagram. O carrossel fica salvo no histórico

## O que ele faz

### Notícias

- Leitura de 8 feeds RSS com o `rss-parser`: TabNews, Tecnoblog, MeioBit,
  Canaltech, TecMundo, Ars Technica, The Verge e TechCrunch. Eles são lidos ao mesmo
  tempo, e um feed que falha não atrapalha os outros: o painel mostra quais
  falharam. A lista fica em `config/feeds.js`
- Resumo em frases completas: o texto é limpo (espaços sobrando, título repetido no
  fim, "Leia mais" e o "The post ... appeared first on ..." de alguns feeds saem) e
  cortado só no fim de uma frase, com até 220 caracteres
- Categoria fixa por feed (`DEV` para o TabNews e `TECH` para os demais), que você
  pode trocar no painel para cada notícia
- Imagem da notícia: procurada no `enclosure`, no `media:content`, no
  `media:thumbnail` e, por último, na primeira imagem do texto do post, ignorando
  logos e ícones do tema do site
- Sem repetição: cada notícia é identificada pelo `guid`

### Painel

- Botão para buscar notícias novas e filtro por data
- Seleção de 1 a 18 notícias (o carrossel do Instagram vai até 20 slides)
- Prévia dos slides, que amplia ao clicar
- Revisão dos textos: edição e período da capa e, em cada notícia, título, resumo,
  categoria, fonte e URL da imagem. As mudanças valem só para aquele carrossel, o
  banco não é alterado
- Download em ZIP, desativado enquanto houver mudança que não está nos slides
- Tema escuro com a cor de destaque da sua marca e um fundo 3D opcional

### Slides

- Templates HTML/CSS de capa, notícia e fechamento, com campos `{{...}}` preenchidos
  com os dados. O texto é escapado, então símbolos como `<` e `&` não quebram o slide
- O Playwright abre cada HTML em um Chromium sem janela e salva um PNG de 1080x1350
  na pasta `output/` (que não vai para o Git)
- Slide de notícia sem imagem (ou com imagem que não carrega) é gerado sem o quadro
  da foto
- O navegador é aberto uma vez só por carrossel e reaproveitado em todos os slides

### Histórico

- Cada carrossel gerado é salvo (edição, período, quantidade de slides, os textos
  das notícias e uma cópia dos PNGs em `output/history/`)
- "Atualizar slides" regrava o mesmo carrossel; só um novo "Gerar carrossel" cria
  outro registro
- A seção **Histórico de carrosséis** mostra a capa, a data, as primeiras notícias e
  um link para baixar o ZIP de cada um

### IA (opcional)

- Três provedores, escolhidos no painel: **Ollama** (padrão, roda no seu
  computador), **Claude** e **ChatGPT**. Também dá para desligar a IA
- **Sugerir melhores com IA**: marca as notícias mais relevantes da lista e mostra o
  motivo de cada uma
- **Melhorar com IA**: traduz e reescreve título e resumo de cada notícia
- **Gerar legenda com IA**: escreve a legenda e as hashtags do post, com botão para
  copiar

### Busca agendada

- Com `FETCH_TIMES` no `.env`, o servidor busca as notícias sozinho nesses horários,
  enquanto estiver aberto. O painel mostra os horários, a próxima busca e o
  resultado da última

### O que ainda não existe

Não há deploy (o projeto roda só no seu computador) nem login. O painel foi pensado
para uso pessoal, então não deve ficar aberto na internet sem uma proteção.

## Como começar

### Pré-requisitos

- **Node.js 24** (definido no `.nvmrc`; com o [nvm](https://github.com/nvm-sh/nvm),
  rode `nvm install`)
- **Git**
- Internet (para os feeds e para as fontes dos slides, que vêm do Google Fonts)

### Instalar e rodar

```bash
# 1. baixar o código
git clone https://github.com/auyber/codice_news_bot.git
cd codice_news_bot

# 2. instalar as dependências
npm install

# 3. baixar o navegador que o Playwright usa para gerar as imagens
npx playwright install chromium

# 4. iniciar o servidor
npm run dev
```

Abra **http://localhost:3000**. A porta é fixa (3000). Se outro programa estiver
usando, feche-o antes.

No Linux (incluindo o WSL), o navegador pode precisar de bibliotecas do sistema. Se
a geração de imagem falhar com o erro `error while loading shared libraries`, rode
`npx playwright install-deps chromium` (pede a senha do `sudo`).

O `npm run dev` reinicia o servidor quando um arquivo muda (mas **não** quando só o
`.env` muda, veja [Configurando a IA](#configurando-a-ia)). O `npm start` roda sem
reiniciar.

A IA é opcional. Com o [Ollama](https://ollama.com) instalado, ela já funciona sem
configurar nada; para o Claude ou o ChatGPT, veja [Configurando a IA](#configurando-a-ia).

## Seu primeiro carrossel, passo a passo

1. **Buscar as notícias:** clique em **Buscar notícias novas** e espere alguns
   segundos. Se um feed falhar, o painel avisa qual.
2. **Filtrar:** use os campos **De** e **Até** e o botão **Filtrar** para ver só um
   período, por exemplo a semana atual.
3. **Selecionar:** marque de 1 a 18 notícias. Se quiser ajuda, clique em **Sugerir
   melhores com IA**: a IA marca as melhores e mostra o motivo embaixo de cada uma.
4. **Gerar:** clique em **Gerar carrossel**. Os slides aparecem como prévia; clique
   em um para ampliar.
5. **Revisar:** em **Revisar os textos**, edite a capa (edição e período) e o texto
   de cada notícia. Use **Melhorar com IA** para traduzir e reescrever, se quiser.
   Depois clique em **Atualizar slides** para gerar os slides de novo.
6. **Escrever a legenda:** em **Legenda do post**, clique em **Gerar legenda com IA**
   e copie o texto com **Copiar**.
7. **Baixar:** clique em **Baixar ZIP** e poste as imagens no Instagram, em ordem.
8. **Depois:** todo carrossel fica no **Histórico de carrosséis**, com link do ZIP.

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

### Opção 1: Ollama (grátis, padrão)

1. Instale o [Ollama](https://ollama.com) e deixe-o aberto
2. Baixe o modelo: `ollama pull llama3.1`
3. Pronto. Sem `.env`, o projeto usa `http://localhost:11434` e o `llama3.1`

Modelos locais são mais lentos (sem placa de vídeo, uma legenda leva cerca de um
minuto) e erram mais do que o Claude e o ChatGPT. Para usar outro modelo, mude
`OLLAMA_MODEL`.

No **WSL com o Ollama instalado no Windows**, o `localhost` do WSL não alcança o
Ollama por padrão. Ative a rede espelhada: no arquivo `%UserProfile%\.wslconfig`
(no Windows) coloque `[wsl2]` e `networkingMode=mirrored`, e rode `wsl --shutdown`.

### Opção 2: Claude (API da Anthropic)

A chave de API é **cobrada à parte da assinatura do Claude**: ter o Claude Pro não dá
acesso à API. Cada pedido gasta um pouco de crédito.

1. Crie uma conta em [console.anthropic.com](https://console.anthropic.com) e
   coloque alguns dólares de crédito. No console, defina um **limite mensal de
   gasto**, para não ter surpresa.
2. Abra **API Keys** (Chaves de API) e crie uma chave. Dê um nome claro, como
   `codice-news-bot`. Copie na hora: ela só aparece uma vez.
3. Leia [Protegendo a sua chave](#protegendo-a-sua-chave) e faça a primeira
   verificação. Depois, na pasta do projeto, crie o seu `.env` a partir do exemplo:
   ```bash
   cp .env.example .env
   ```
4. Abra o `.env` em um editor (por exemplo `nano .env`) e deixe assim:
   ```
   AI_PROVIDER=claude
   ANTHROPIC_API_KEY=cole-a-sua-chave-aqui
   CLAUDE_MODEL=claude-haiku-5-5
   ```
   Sem aspas e sem espaços ao redor do `=`.
5. **Reinicie o servidor.** O `.env` só é lido quando ele inicia.
6. No painel, o seletor **IA** deve mostrar o Claude como pronto. Teste o
   **Sugerir melhores com IA** com algumas notícias.

O modelo padrão é pequeno e barato. Se o provedor aposentar esse modelo, coloque o
nome de outro em `CLAUDE_MODEL`.

### Opção 3: ChatGPT (API da OpenAI)

A mesma ideia: a chave de API da OpenAI é cobrada à parte do ChatGPT Plus.

1. Crie uma chave em [platform.openai.com](https://platform.openai.com) (com crédito
   e limite de gasto)
2. No `.env`:
   ```
   AI_PROVIDER=chatgpt
   OPENAI_API_KEY=cole-a-sua-chave-aqui
   OPENAI_MODEL=gpt-4o-mini
   ```
3. Reinicie o servidor

### Protegendo a sua chave

Uma chave de API é uma senha que gasta o seu dinheiro. Estas regras mantêm a chave
longe do GitHub:

- A chave vai **só no `.env`**. Nunca no código, no `.env.example`, no painel, em
  uma issue, em um print ou em um chat.
- O `.env` já está no `.gitignore`. Confira **antes** de colocar uma chave:
  ```bash
  git check-ignore -v .env
  ```
  Deve aparecer a linha do `.gitignore`. Se não aparecer nada, pare e arrume isso
  primeiro.
- Antes de todo `git push`, confira que o `.env` não aparece no `git status --short`
  e que nenhum commit tem a chave:
  ```bash
  git log --all -S"sk-" --oneline
  ```
- **Se uma chave vazar, revogue na hora** no console do provedor e crie outra. Apagar
  o commit não basta, porque robôs vasculham repositórios públicos em segundos.

### Todas as variáveis do `.env`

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

## Busca agendada

Para o servidor buscar as notícias sozinho, coloque os horários no `.env`:

```
FETCH_TIMES=08:00,18:00
```

Use horários de 24 horas no formato `HH:MM`, separados por vírgula, e reinicie o
servidor. O painel mostra os horários, a próxima busca e o resultado da última, e
atualiza a lista quando uma busca automática traz notícias. Ela só roda **enquanto o
servidor estiver aberto**: se o computador estiver desligado na hora, aquela busca
não acontece. O fuso é o do computador; para forçar um, use `TZ=America/Sao_Paulo`.

## Personalizando a marca e os slides

### 1. A sua marca: `config/brand.js`

Tudo que é da marca fica neste arquivo:

| Campo         | O que muda                                                                   |
| ------------- | ---------------------------------------------------------------------------- |
| `name`        | Nome no slide de fechamento                                                  |
| `handle`      | O @ que aparece nos slides                                                   |
| `edition`     | Número da edição na capa (também dá para mudar no painel)                    |
| `logo`        | Opcional: caminho de uma imagem PNG a partir da raiz, como `config/logo.png` |
| `accentColor` | Cor de destaque, em hexadecimal (`#E05A2B`), nos slides **e** no painel      |
| `closingText` | Texto do rodapé do slide de fechamento                                       |

Exemplo:

```js
module.exports = {
  name: "Minha Marca",
  handle: "@minhamarca",
  edition: 1,
  logo: "config/logo.png",
  accentColor: "#2F7D6B",
  closingText: "Obrigado por ler até aqui. Nos vemos na próxima edição.",
};
```

Para aplicar, salve o arquivo e reinicie o servidor (o `npm run dev` faz isso
sozinho) e recarregue o painel com Ctrl+F5. O fundo 3D também usa a sua cor de
destaque. Escolha uma cor que apareça bem sobre fundo claro, porque os slides a usam
em linhas e destaques. O logo aparece só no slide de fechamento; use um PNG (com
fundo transparente fica melhor).

### 2. Fontes de notícias: `config/feeds.js`

Cada linha é uma fonte. Para acrescentar uma, copie uma linha e mude o nome, o
endereço do feed e a categoria:

```js
{ name: "Minha Fonte", url: "https://exemplo.com/feed.xml", category: "IA" },
```

As categorias válidas são `IA`, `DEV`, `TECH`, `TOOLS`, `SEC`, `WEB` e `NEWS`. Para
tirar uma fonte, apague a linha dela. O endereço de um feed pode mudar com o tempo;
se um feed passar a falhar, o painel mostra qual.

### 3. O visual dos slides: `src/templates/`

Os slides são HTML e CSS puros, um arquivo por tipo:

| Arquivo        | Slide                                                                  |
| -------------- | ---------------------------------------------------------------------- |
| `cover.html`   | A capa (título "TECH NEWS DA SEMANA", período, edição e @)             |
| `news.html`    | Um por notícia. Alterna entre 4 temas de cor (`.theme-0` a `.theme-3`) |
| `closing.html` | O fechamento (logo, nome, @, "seguir, salvar, enviar" e o texto final) |

Os campos `{{...}}` (como `{{title}}` ou `{{brandHandle}}`) são preenchidos pelo
app, então mantenha-os. O resto você pode mudar à vontade: fontes, tamanhos, cores,
layout e os textos fixos. Por exemplo:

- Para trocar o nome do produto, edite o `<h1 class="title">` do `cover.html`
- Para mudar as cores dos 4 temas das notícias, edite os blocos `.theme-0` a
  `.theme-3` do `news.html`
- O tamanho do slide é 1080x1350 (o retrato do Instagram), definido no CSS de cada
  template e em `src/services/slideRenderer.js`

Depois de editar um template, clique em **Atualizar slides** ou gere um carrossel
novo para ver o resultado. Não precisa reiniciar.

### 4. Os textos da IA: `src/services/ai.js`

As instruções enviadas para a IA (tom, idioma, formato da legenda, quantidade de
hashtags) são texto simples neste arquivo. Edite-as para mudar o estilo das legendas.

### Trocando o idioma

O painel (`src/public/index.html` e `src/public/app.js`), os templates dos slides
(`src/templates/`) e as instruções da IA (`src/services/ai.js`) estão em português do
Brasil. Para usar outro idioma, traduza os textos desses arquivos. O formato da data
da capa usa `pt-BR` em `src/services/slideRenderer.js`.

## Efeitos 3D

O painel tem um fundo 3D feito com [Three.js](https://threejs.org/):

- Uma chuva de letras e símbolos que cai mais rápido enquanto a página rola e se
  mexe de leve com o mouse
- Na lateral direita, uma forma 3D de cada vez, um tópico depois do outro: um hacker
  encapuzado com notebook e escudo (SEC), uma rede de pontos (IA), `</>` (DEV), um
  globo (WEB), uma engrenagem (TOOLS) e um chip (TECH). Depois do último, volta ao
  hacker
- O botão **Efeitos 3D** liga e desliga, e a escolha fica guardada no navegador. Eles
  começam desligados para quem pede "reduzir movimento" no sistema, não aparecem sem
  WebGL e pausam quando a aba fica escondida. Em telas estreitas (sem espaço na
  lateral), só a chuva aparece
- A biblioteca `three` é servida pelo próprio projeto (`/vendor/three/`), então
  funciona sem internet

Se os efeitos pesarem no seu computador, desligue no botão.

## API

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
imagem que não começa com `http`, e `404` se algum id não existir. Os
`POST /api/ai/...` recebem um JSON com `provider` (opcional, usa o padrão do
servidor) e `items`, a lista de notícias (`id` e `title` são obrigatórios; `source`
e `summary` ajudam a IA). O `curate` aceita até 60 notícias e um `count` de 1 a 18
(padrão 6). O `rewrite` e o `caption` aceitam até 18. Erros: `400` para pedido
inválido, `409` quando a IA está desligada ou falta algo (a resposta traz `missing`
com o que falta) e `502` quando a IA responde algo inútil ou falha.

Exemplo de uso, com o servidor rodando, em outro terminal:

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
  controllers/                   # o que cada rota faz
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

## Testes e scripts

```bash
npm test          # roda os testes automatizados
npm run lint:fix  # formata o código (Prettier); o lint:check só confere
```

Os testes (`tests/`) rodam em segundos, sem internet, sem abrir o navegador e sem
mexer no seu banco, na pasta `output/` ou no `.env`: os feeds, as IAs e o Playwright
são simulados. Eles cobrem a limpeza dos resumos, a leitura dos feeds, a camada de IA
com os três provedores, a geração dos slides, o histórico, o agendador e as rotas da
API. Do painel, só as regras dos efeitos 3D e os arquivos servidos são testados. O
que **não** é testado de forma automática é o que aparece na tela (o HTML, o
JavaScript do painel e o desenho 3D no navegador): isso é conferido na mão.

O fluxo com o Ollama foi testado de ponta a ponta. As chamadas ao Claude e ao ChatGPT
seguem a documentação das duas APIs; se algo falhar com a sua chave, abra uma issue
dizendo qual era o provedor (sem a chave).

## Segurança

- O painel **não tem login**. Ele foi pensado para o seu computador. Não exponha a
  porta 3000 na internet.
- As suas chaves de API ficam só no `.env`, que o Git ignora. Veja
  [Protegendo a sua chave](#protegendo-a-sua-chave).
- A IA só recebe o texto das notícias que você envia.

## Roadmap

O planejamento fica nas [Milestones do GitHub](https://github.com/auyber/codice_news_bot/milestones),
com uma issue por tarefa. Resumo:

- [x] **Milestone 0: Construção** — base do projeto, scripts de execução e padronização de código (EditorConfig + Prettier)
- [x] **Milestone 1: Backend** — busca automática nos feeds RSS (com filtro por data, resumo limpo, categoria e imagem) e rotas `/api/news`
- [x] **Milestone 2: Gerador de imagens** — templates do carrossel, HTML → PNG com Playwright, rota `/api/carousel/generate` e config da marca
- [x] **Milestone 3: Painel** — listar e filtrar as notícias, gerar o carrossel, revisar os textos e baixar o ZIP
- [x] **Milestone 4: Melhorias** — IA opcional (Ollama, Claude e ChatGPT), mais fontes de notícias, resumos em frases completas, navegador reaproveitado, testes automatizados, histórico de carrosséis e busca automática agendada
- [x] **Milestone 5: Visual** — painel em tema escuro com a cor da marca, fundo 3D com chuva de letras que reage ao scroll e formas 3D por tópico em sequência (com um hacker para SEC)

Ainda não planejado: deploy e login.

## Uso de IA neste projeto

Este é um projeto de aprendizado e de portfólio, feito com ajuda de IA (Claude, da
Anthropic). Para deixar claro como ela entrou:

- **Revisão e documentação:** o Claude revisou o código, ajudou a organizar
  milestones e issues, acompanhou o andamento e escreveu e atualizou este README.
- **Aulas:** ele também me ajudou a criar aulas em vídeo explicando o código, a
  partir do próprio projeto, para reforçar o aprendizado.
- **Modo de IA, painel e Milestone 4:** a integração com a IA (provedores, rotas
  `/api/ai` e os botões do painel), o front-end do painel nessa fase e o restante das
  melhorias da Milestone 4 (mais fontes, resumos, testes, histórico e busca agendada)
  foram implementados com o Claude, para ganhar velocidade. Eu defini o que construir,
  escolhi as decisões (Ollama como padrão, chaves só no `.env`, aviso do que falta),
  testei no navegador, revisei e fiz os commits.
- **Visual e Milestone 5:** o tema escuro e os efeitos 3D (chuva de letras, formas
  por tópico e o hacker) foram criados com o Claude, a partir da minha ideia de um
  painel mais interativo e bonito, com cor da marca, sem poluir. Eu escolhi a técnica
  (Three.js) e os tópicos com forma, testei no meu navegador e ajustei o que não
  ficou bom.

## Licença

[MIT](LICENSE).

---

Projeto de estudo e portfólio, por [@auyber](https://github.com/auyber).
