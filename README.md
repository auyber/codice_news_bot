# Codice News Bot

**English** | [Português (Brasil)](README.pt-BR.md)

Generate ready-to-post Instagram carousels of tech news. The app reads RSS feeds,
lets you filter by date, you pick from 1 to 18 stories, and it renders the slides
as PNG images (cover, one slide per story and a closing slide) using the
**"Tech News da Semana"** template. You can review the texts, refresh the images,
download everything as a ZIP and look at old carousels in the history. An AI
(optional) can pick the best stories, rewrite the texts and write the post caption.

It is not tied to one profile: the template is the same for everyone, and the
name, handle, logo and accent color live in one config file. It ships with the
[Codice Genesini](https://instagram.com/codicegenesini) brand (mine) as an
example, and the [customization guide](#customizing-the-brand-and-the-slides)
below shows how to make it yours.

> The slides, the panel and the AI texts are in **Brazilian Portuguese**. You can
> translate them, see [Changing the language](#changing-the-language).

## Contents

- [How it works](#how-it-works)
- [Features](#features)
- [Getting started](#getting-started)
- [Your first carousel, step by step](#your-first-carousel-step-by-step)
- [Setting up the AI](#setting-up-the-ai)
- [Scheduled fetching](#scheduled-fetching)
- [Customizing the brand and the slides](#customizing-the-brand-and-the-slides)
- [3D effects](#3d-effects)
- [API](#api)
- [Project structure](#project-structure)
- [Tests and scripts](#tests-and-scripts)
- [Security notes](#security-notes)
- [Roadmap](#roadmap)
- [How AI was used in this project](#how-ai-was-used-in-this-project)

## How it works

1. The backend reads tech news from RSS feeds (when you ask, or at the times you set)
2. The web panel lists what was found, with a date filter
3. You select 1 to 18 stories (or ask the AI to suggest the best ones)
4. The app renders the slides: cover, one slide per story and a closing slide
5. You zoom into the preview, adjust the texts (the AI can improve them) and refresh the slides
6. You generate the post caption with the AI, if you want
7. You download the ZIP and post it on Instagram by hand. The carousel stays saved in the history

## Features

### News

- Reads 8 RSS feeds with `rss-parser`: TabNews, Tecnoblog, MeioBit, Canaltech,
  TecMundo, Ars Technica, The Verge and TechCrunch. They are read at the same time
  and a feed that fails does not stop the others: the panel shows which ones failed.
  The list lives in `config/feeds.js`
- Summaries in complete sentences: the text is cleaned (extra spaces, repeated
  title, "Read more" and the "The post ... appeared first on ..." line some feeds
  add are removed) and cut only at the end of a sentence, up to 220 characters
- A fixed category per feed (`DEV` for TabNews and `TECH` for the others), which you
  can change in the panel for each story
- The story image is looked up in `enclosure`, `media:content`, `media:thumbnail`
  and, last, in the first image of the post body, skipping logos and theme icons
- No duplicates: each story is identified by its `guid`

### Panel

- Button to fetch new stories and a date filter
- Selection of 1 to 18 stories (an Instagram carousel holds up to 20 slides)
- Slide preview that zooms in when clicked
- Text review: edition and period of the cover and, for each story, title, summary,
  category, source and image URL. Changes only apply to that carousel, the database
  is not changed
- ZIP download, disabled while there are changes that are not in the slides yet
- Dark theme using your brand's accent color, with an optional 3D background

### Slides

- HTML/CSS templates for cover, story and closing, with `{{...}}` fields filled
  with the data. The text is escaped, so symbols like `<` and `&` do not break a slide
- Playwright opens each HTML in a headless Chromium and saves a 1080x1350 PNG in
  the `output/` folder (not tracked by Git)
- A story without an image (or whose image does not load) is rendered without the
  picture frame
- The browser is opened once per carousel and reused for every slide

### History

- Every generated carousel is saved: edition, period, number of slides, the story
  texts and a copy of the PNGs in `output/history/`
- "Atualizar slides" (refresh slides) rewrites the same carousel; only a new
  "Gerar carrossel" (generate carousel) creates another record
- The **Histórico de carrosséis** (carousel history) section shows the cover, the
  date, the first stories and a link to download each ZIP

### AI (optional)

- Three providers, chosen in the panel: **Ollama** (default, runs on your
  computer), **Claude** and **ChatGPT**. You can also turn the AI off
- **Sugerir melhores com IA** (suggest the best): ticks the most relevant stories
  and explains why
- **Melhorar com IA** (improve): translates and rewrites the title and summary of
  each story
- **Gerar legenda com IA** (write caption): writes the post caption and hashtags,
  with a copy button

### Scheduled fetching

- With `FETCH_TIMES` in `.env`, the server fetches the news by itself at those times
  while it is running. The panel shows the times, the next fetch and the result of
  the last one

### What does not exist (yet)

There is no deploy (the project runs on your computer) and no login. The panel is
meant for personal use, so do not leave it open on the internet without protection.

## Getting started

### Requirements

- **Node.js 24** (set in `.nvmrc`; with [nvm](https://github.com/nvm-sh/nvm) run `nvm install`)
- **Git**
- An internet connection (the feeds, and the slide fonts that come from Google Fonts)

### Install and run

```bash
# 1. get the code
git clone https://github.com/auyber/codice_news_bot.git
cd codice_news_bot

# 2. install the dependencies
npm install

# 3. download the browser Playwright uses to render the images
npx playwright install chromium

# 4. start the server
npm run dev
```

Open **http://localhost:3000**. The port is fixed at 3000. If something else is
using it, close that program first.

On Linux (including WSL) the browser may need system libraries. If the image
generation fails with `error while loading shared libraries`, run
`npx playwright install-deps chromium` (it asks for your `sudo` password).

`npm run dev` restarts the server when a file changes (but **not** when only the
`.env` changes, see [Setting up the AI](#setting-up-the-ai)). `npm start` runs it
without restarting.

The AI is optional. With [Ollama](https://ollama.com) installed it works with no
extra setup; for Claude or ChatGPT see [Setting up the AI](#setting-up-the-ai).

## Your first carousel, step by step

1. **Fetch the news:** click **Buscar notícias novas** (fetch new stories). Wait a
   few seconds. If a feed fails, the panel tells you which one.
2. **Filter:** use the **De** (from) and **Até** (to) date fields and **Filtrar** to
   look only at a period, for example the current week.
3. **Select:** tick 1 to 18 stories. If you want help, click **Sugerir melhores
   com IA** and the AI ticks the best ones and shows the reason under each.
4. **Generate:** click **Gerar carrossel**. The slides appear as a preview; click
   one to enlarge it.
5. **Review:** in **Revisar os textos**, edit the cover (edition and period) and the
   text of each story. Use **Melhorar com IA** to translate and rewrite, if you
   want. Then click **Atualizar slides** to render the slides again.
6. **Write the caption:** in **Legenda do post**, click **Gerar legenda com IA** and
   copy the text with **Copiar**.
7. **Download:** click **Baixar ZIP** and post the images on Instagram in order.
8. **Later:** every carousel stays in **Histórico de carrosséis**, with a ZIP link.

## Setting up the AI

The AI is **optional**: the project works the same without it. It is behind three
buttons in the panel:

| Button                      | What the AI does                                                            |
| --------------------------- | --------------------------------------------------------------------------- |
| **Sugerir melhores com IA** | Picks 6 stories from the list (up to 60) and explains each choice           |
| **Melhorar com IA**         | Translates and rewrites the title and summary of each story                 |
| **Gerar legenda com IA**    | Writes the post caption and hashtags, in an editable box with a copy button |

The AI only works with the text of the stories and nothing is posted by itself. It
can make mistakes (change a category, mix languages, pick similar stories), so
always review before using.

### Choosing the provider

The **IA** selector at the top of the panel switches the provider right away and
tells you what is missing for it to work. The provider used when the server starts
comes from `AI_PROVIDER`.

| Provider         | Value     | Cost                              | What you need                                    |
| ---------------- | --------- | --------------------------------- | ------------------------------------------------ |
| Ollama (default) | `ollama`  | Free, runs on your computer       | Ollama running and the model downloaded          |
| Claude           | `claude`  | Pay per use, on the Anthropic API | An API key in `ANTHROPIC_API_KEY`                |
| ChatGPT          | `chatgpt` | Pay per use, on the OpenAI API    | An API key in `OPENAI_API_KEY`                   |
| Off              | `none`    | -                                 | Nothing. The AI buttons say the AI is turned off |

### Option 1: Ollama (free, default)

1. Install [Ollama](https://ollama.com) and keep it running
2. Download the model: `ollama pull llama3.1`
3. Done. Without a `.env`, the project uses `http://localhost:11434` and `llama3.1`

Local models are slower (without a graphics card, a caption takes about a minute)
and make more mistakes than Claude and ChatGPT. To use another model, change
`OLLAMA_MODEL`.

On **WSL with Ollama installed on Windows**, WSL's `localhost` does not reach Ollama
by default. Turn on mirrored networking: in the file `%UserProfile%\.wslconfig`
(on Windows) write `[wsl2]` and `networkingMode=mirrored`, then run `wsl --shutdown`.

### Option 2: Claude (Anthropic API)

An API key is **billed separately from a Claude subscription**: having Claude Pro does
not give you API access. Each request costs a little credit.

1. Create an account at [console.anthropic.com](https://console.anthropic.com) and
   add a few dollars of credit. In the console, set a **monthly spending limit**
   so there are no surprises.
2. Open **API Keys** and create a key. Give it a clear name, such as
   `codice-news-bot`. Copy it right away: it is shown only once.
3. Read [Keeping your key safe](#keeping-your-key-safe) and run its first check.
   Then, in the project folder, create your `.env` from the example:
   ```bash
   cp .env.example .env
   ```
4. Open `.env` in an editor (for example `nano .env`) and set:
   ```
   AI_PROVIDER=claude
   ANTHROPIC_API_KEY=paste-your-key-here
   CLAUDE_MODEL=claude-haiku-5-5
   ```
   No quotes and no spaces around the `=`.
5. **Restart the server.** The `.env` is only read when it starts.
6. In the panel, the **IA** selector should show Claude as ready. Try
   **Sugerir melhores com IA** with a few stories.

The default model is small and cheap. If your provider retires it, put the name of
another model in `CLAUDE_MODEL`.

### Option 3: ChatGPT (OpenAI API)

The same idea: an OpenAI API key is billed apart from ChatGPT Plus.

1. Create a key at [platform.openai.com](https://platform.openai.com) (with credit
   and a spending limit)
2. In `.env`:
   ```
   AI_PROVIDER=chatgpt
   OPENAI_API_KEY=paste-your-key-here
   OPENAI_MODEL=gpt-4o-mini
   ```
3. Restart the server

### Keeping your key safe

An API key is a password that spends your money. These rules keep it off GitHub:

- The key goes **only in `.env`**. Never in the code, in `.env.example`, in the
  panel, in an issue, in a screenshot or in a chat.
- The `.env` is already listed in `.gitignore`. Check it **before** you add a key:
  ```bash
  git check-ignore -v .env
  ```
  It must print the `.gitignore` line. If it prints nothing, stop and fix that first.
- Before every `git push`, check that `.env` is not listed in `git status --short`
  and that no commit has the key:
  ```bash
  git log --all -S"sk-" --oneline
  ```
- **If a key ever leaks, revoke it immediately** in the provider's console and create
  another one. Deleting the commit is not enough, because bots scan public
  repositories within seconds.

### All `.env` variables

| Variable            | Default                  | What it is for                                                                |
| ------------------- | ------------------------ | ----------------------------------------------------------------------------- |
| `AI_PROVIDER`       | `ollama`                 | Provider on start: `ollama`, `claude`, `chatgpt` or `none`                    |
| `OLLAMA_HOST`       | `http://localhost:11434` | Address of Ollama                                                             |
| `OLLAMA_MODEL`      | `llama3.1`               | Ollama model                                                                  |
| `ANTHROPIC_API_KEY` | empty                    | Anthropic (Claude) API key                                                    |
| `CLAUDE_MODEL`      | `claude-haiku-5-5`       | Claude model                                                                  |
| `OPENAI_API_KEY`    | empty                    | OpenAI (ChatGPT) API key                                                      |
| `OPENAI_MODEL`      | `gpt-4o-mini`            | ChatGPT model                                                                 |
| `FETCH_TIMES`       | empty                    | Times of the automatic fetch, like `08:00,18:00`. Empty or `off` turns it off |
| `TZ`                | the computer's           | Time zone of those times, like `America/Sao_Paulo`                            |

## Scheduled fetching

To fetch the news by itself, set the times in `.env`:

```
FETCH_TIMES=08:00,18:00
```

Use 24-hour `HH:MM` times separated by commas, then restart the server. The panel
shows the times, the next fetch and the result of the last one, and refreshes the
list when an automatic fetch brings new stories. It only runs **while the server is
open**: if the computer is off at that time, that fetch does not happen. The time
zone is the computer's; to force one, set `TZ=America/Sao_Paulo`.

## Customizing the brand and the slides

### 1. Your brand: `config/brand.js`

Everything about the brand lives in this file:

| Field         | What it changes                                                             |
| ------------- | --------------------------------------------------------------------------- |
| `name`        | Name on the closing slide                                                   |
| `handle`      | The @ shown on the slides                                                   |
| `edition`     | Edition number on the cover (you can also change it in the panel)           |
| `logo`        | Optional: path to a PNG image from the project root, like `config/logo.png` |
| `accentColor` | Accent color, in hex (`#E05A2B`), used on the slides **and** in the panel   |
| `closingText` | Text at the bottom of the closing slide                                     |

Example:

```js
module.exports = {
  name: "My Brand",
  handle: "@mybrand",
  edition: 1,
  logo: "config/logo.png",
  accentColor: "#2F7D6B",
  closingText: "Thanks for reading. See you in the next edition.",
};
```

To apply it, save the file and restart the server (`npm run dev` does it by itself),
then reload the panel with Ctrl+F5. The 3D background also uses your accent color.
Use a color that is easy to see on a light background, because the slides use it for
lines and highlights. The logo is shown on the closing slide only; use a PNG
(a transparent background looks best).

### 2. News sources: `config/feeds.js`

Each line is a source. To add one, copy a line and change the name, the feed address
and the category:

```js
{ name: "My Source", url: "https://example.com/feed.xml", category: "IA" },
```

Valid categories are `IA`, `DEV`, `TECH`, `TOOLS`, `SEC`, `WEB` and `NEWS`. To remove
a source, delete its line. Feed addresses can change over time; if a feed starts
failing, the panel lists it.

### 3. Slide design: `src/templates/`

The slides are plain HTML and CSS, one file per type:

| File           | Slide                                                                             |
| -------------- | --------------------------------------------------------------------------------- |
| `cover.html`   | The cover (title "TECH NEWS DA SEMANA", period, edition, handle)                  |
| `news.html`    | One per story. It rotates between 4 color themes (`.theme-0` to `.theme-3`)       |
| `closing.html` | The closing slide (logo, name, handle, "follow, save, send" and the closing text) |

The `{{...}}` fields (like `{{title}}` or `{{brandHandle}}`) are filled by the app, so
keep them. Everything else is yours to change: fonts, sizes, colors, layout and the
fixed texts. For example:

- To rename the product, edit the `<h1 class="title">` in `cover.html`
- To change the colors of the 4 story themes, edit the `.theme-0` to `.theme-3` blocks
  in `news.html`
- The slide size is 1080x1350 (the Instagram portrait format), set in the CSS of each
  template and in `src/services/slideRenderer.js`

After editing a template, click **Atualizar slides** or generate a new carousel
to see the result. No restart is needed.

### 4. The AI texts: `src/services/ai.js`

The instructions sent to the AI (tone, language, caption format, number of hashtags)
are plain text in this file. Edit them to change the style of the captions.

### Changing the language

The panel (`src/public/index.html` and `src/public/app.js`), the slide templates
(`src/templates/`) and the AI instructions (`src/services/ai.js`) are written in
Brazilian Portuguese. To use another language, translate the texts in those files.
The date format of the cover uses `pt-BR` in `src/services/slideRenderer.js`.

## 3D effects

The panel has a 3D background made with [Three.js](https://threejs.org/):

- A rain of letters and symbols that falls faster while you scroll and moves a little
  with the mouse
- On the right side, one 3D shape at a time, one topic after the other: a hooded
  hacker with a laptop and a shield (SEC), a network of points (IA), `</>` (DEV), a
  globe (WEB), a gear (TOOLS) and a chip (TECH). After the last, it goes back to the
  hacker
- The **Efeitos 3D** button turns them on and off, and your choice is saved in the
  browser. They start off for people who ask for "reduced motion" in their system, are
  hidden without WebGL and pause when the tab is hidden. On narrow screens (no room
  on the side) only the rain is shown
- The `three` library is served by the project itself (`/vendor/three/`), so it works
  offline

If the effects are heavy on your computer, turn them off with the button.

## API

| Method | Route                                | What it does                                                                                           |
| ------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `GET`  | `/`                                  | Opens the web panel                                                                                    |
| `GET`  | `/api/news`                          | Lists saved stories (JSON), newest first. Accepts `?from=YYYY-MM-DD` and `?to=YYYY-MM-DD`              |
| `POST` | `/api/news/fetch`                    | Reads the feeds and saves new stories. Answers `{ "created": <new>, "failed": [<failed feeds>] }`      |
| `GET`  | `/api/news/schedule`                 | State of the scheduled fetch: `{ "enabled", "times", "next", "running", "lastRun" }`                   |
| `POST` | `/api/carousel/generate`             | Generates the slides of the stories sent, saves to the history and answers `{ "id", "slides": [...] }` |
| `GET`  | `/api/carousel/download?total=N`     | Downloads the first `N` generated slides in a ZIP (`N` from 3 to 20)                                   |
| `GET`  | `/api/carousel/history`              | Lists saved carousels (the 50 newest), newest first                                                    |
| `GET`  | `/api/carousel/history/:id/download` | Downloads the ZIP of a carousel from the history                                                       |
| `GET`  | `/api/brand`                         | Brand data for the panel: `{ "name", "handle", "accentColor" }`                                        |
| `GET`  | `/output/slide-N.png`                | Serves a generated slide image                                                                         |
| `GET`  | `/api/ai/status`                     | Whether the AI is ready: `{ "provider", "enabled", "ready", "missing" }`. Accepts `?provider=`         |
| `POST` | `/api/ai/curate`                     | Picks the best stories of a list. Answers `{ "picks": [{ "id", "reason" }] }`                          |
| `POST` | `/api/ai/rewrite`                    | Translates and rewrites title and summary. Answers `{ "improved": [...], "failed": [...] }`            |
| `POST` | `/api/ai/caption`                    | Writes the post caption. Answers `{ "caption", "hashtags" }`                                           |

The body of `POST /api/carousel/generate`:

| Field        | What it is                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------- |
| `articleIds` | Required. 1 to 18 ids, in the order they appear in the carousel                                   |
| `edits`      | Optional. Edited texts by id: `title`, `summary`, `category`, `source` and `imageUrl`             |
| `cover`      | Optional. `edition` and `period` of the cover. Empty ones use the `brand.js` edition and the week |
| `carouselId` | Optional. Id of a saved carousel: it is rewritten instead of creating another record              |

It answers `400` for an invalid number of ids, an empty title or an image address
that does not start with `http`, and `404` if an id does not exist. The
`POST /api/ai/...` routes receive a JSON with `provider` (optional) and `items`, the
list of stories (`id` and `title` are required; `source` and `summary` help the AI).
Errors: `400` for an invalid request, `409` when the AI is off or something is
missing (the answer has `missing`) and `502` when the AI answers something useless or
fails.

Example, with the server running, in another terminal:

```bash
# fetch and save the new stories from the feeds
curl -X POST http://localhost:3000/api/news/fetch

# list the stories of a period (dates in UTC)
curl "http://localhost:3000/api/news?from=2026-12-10&to=2026-12-15"

# generate a carousel with 3 stories (5 slides)
curl -X POST http://localhost:3000/api/carousel/generate \
  -H "Content-Type: application/json" \
  -d '{"articleIds":[31,1,2]}'

# download the 5 slides
curl -o carousel.zip "http://localhost:3000/api/carousel/download?total=5"
```

## Project structure

```
index.js                         # starts the server, the database and the scheduled fetch
.env.example                     # template of the .env (AI, keys and fetch times)
config/brand.js                  # name, handle, edition, logo, color and closing text
config/feeds.js                  # news sources (RSS feeds)
config/ai.js                     # AI provider, models and keys
config/schedule.js               # times of the automatic fetch
config/env.js                    # loads the .env
config/paths.js                  # folder where the slides are saved
src/
  app.js                         # builds the Express app (without starting the server)
  database.js                    # SQLite connection (Sequelize)
  models/                        # tables: Article and Carousel (history)
  routes/                        # API addresses (news, carousel, ai, brand)
  controllers/                   # what each route does
  services/newsFetcher.js        # reads the RSS feeds and saves the stories
  services/summary.js            # cleans and cuts the summaries into full sentences
  services/slideRenderer.js      # fills the templates and renders the PNGs
  services/history.js            # saves and lists the generated carousels
  services/scheduler.js          # runs the fetch at the set times
  services/ai.js                 # talks to Ollama, Claude and ChatGPT
  templates/                     # HTML/CSS of the slides (cover, news and closing)
  public/                        # web panel (HTML, CSS and JavaScript)
  public/effects/                # 3D effects: letter rain, shapes and rules (Three.js)
tests/                           # automated tests (npm test)
output/                          # generated PNGs and history (not tracked by Git)
```

A request goes **route → controller → service/model**. The route only connects the
address to a function, the controller answers the request and the service does the
work of reading, saving and rendering.

## Tests and scripts

```bash
npm test          # run the automated tests
npm run lint:fix  # format the code (Prettier); lint:check only checks
```

The tests (`tests/`) run in seconds, with no internet, no browser and without
touching your database, your `output/` folder or your `.env`: feeds, AIs and
Playwright are simulated. They cover the summary cleaning, the feed reading, the AI
layer with the three providers, the slide generation, the history, the scheduler and
the API routes. Of the panel, only the rules of the 3D effects and the served files
are tested. What is **not** tested automatically is what appears on screen (the
panel's HTML and JavaScript and the 3D drawing in the browser): that is checked by hand.

The Ollama flow was tested end to end. The calls to Claude and ChatGPT follow the
documentation of both APIs; if something fails with your key, open an issue and say
which provider it was (without the key).

## Security notes

- The panel has **no login**. It is meant for your own computer. Do not expose
  port 3000 to the internet.
- Your API keys live only in `.env`, which Git ignores. See
  [Keeping your key safe](#keeping-your-key-safe).
- The AI only receives the text of the stories you send it.

## Roadmap

The planning is in the [GitHub Milestones](https://github.com/auyber/codice_news_bot/milestones),
with one issue per task. Summary:

- [x] **Milestone 0: Setup** — project base, run scripts and code style (EditorConfig + Prettier)
- [x] **Milestone 1: Backend** — automatic fetch from RSS feeds (with date filter, clean summary, category and image) and `/api/news` routes
- [x] **Milestone 2: Image generator** — carousel templates, HTML → PNG with Playwright, `/api/carousel/generate` and brand config
- [x] **Milestone 3: Panel** — list and filter stories, generate the carousel, review texts and download the ZIP
- [x] **Milestone 4: Improvements** — optional AI (Ollama, Claude and ChatGPT), more sources, full-sentence summaries, reused browser, automated tests, carousel history and scheduled fetching
- [x] **Milestone 5: Visual** — dark panel with the brand color, 3D letter rain that reacts to scroll and 3D shapes by topic in sequence (with a hacker for SEC)

Not planned yet: deploy and login.

## How AI was used in this project

This is a learning and portfolio project, built with the help of AI (Claude, by
Anthropic). To be clear about how it was used:

- **Review and documentation:** Claude reviewed the code, helped organize milestones
  and issues, followed the progress and wrote and updated this README.
- **Lessons:** it also helped me create video lessons explaining the code, based on
  the project itself, to reinforce my learning.
- **AI mode, panel and Milestone 4:** the AI integration (providers, `/api/ai` routes
  and the panel buttons), the panel front end in that phase and the rest of the
  Milestone 4 improvements (more sources, summaries, tests, history and scheduled
  fetching) were implemented with Claude, to gain speed. I defined what to build, made
  the decisions (Ollama as default, keys only in `.env`, a warning about what is
  missing), tested in the browser, reviewed and made the commits.
- **Visual and Milestone 5:** the dark theme and the 3D effects (letter rain, shapes
  by topic and the hacker) were created with Claude, from my idea of a more
  interactive and beautiful panel, with the brand color and without clutter. I chose
  the technique (Three.js) and the topics with a shape, tested in my browser and
  adjusted what did not look good.

## License

[MIT](LICENSE).

---

A study and portfolio project by [@auyber](https://github.com/auyber).
