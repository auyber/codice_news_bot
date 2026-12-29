const app = document.querySelector("#app");
const fetchButton = document.querySelector("#fetch-button");
const fetchStatus = document.querySelector("#fetch-status");
const scheduleStatus = document.querySelector("#schedule-status");
const aiProvider = document.querySelector("#ai-provider");
const aiStatus = document.querySelector("#ai-status");
const filterForm = document.querySelector("#filter-form");
const fromInput = document.querySelector("#from");
const toInput = document.querySelector("#to");
const clearButton = document.querySelector("#clear-button");
const selectionCount = document.querySelector("#selection-count");
const generateButton = document.querySelector("#generate-button");
const generateStatus = document.querySelector("#generate-status");
const downloadButton = document.querySelector("#download-button");
const suggestButton = document.querySelector("#suggest-button");
const suggestStatus = document.querySelector("#suggest-status");
const slidesSection = document.querySelector("#slides");
const preview = document.querySelector("#preview");
const previewImage = document.querySelector("#preview-image");
const editor = document.querySelector("#editor");
const editorCards = document.querySelector("#editor-cards");
const editionInput = document.querySelector("#edit-edition");
const periodInput = document.querySelector("#edit-period");
const updateButton = document.querySelector("#update-button");
const pendingWarning = document.querySelector("#pending-warning");
const improveButton = document.querySelector("#improve-button");
const improveStatus = document.querySelector("#improve-status");
const captionSection = document.querySelector("#caption-section");
const captionButton = document.querySelector("#caption-button");
const copyButton = document.querySelector("#copy-button");
const captionStatus = document.querySelector("#caption-status");
const captionText = document.querySelector("#caption-text");
const historyStatus = document.querySelector("#history-status");
const historyList = document.querySelector("#history-list");

const MAX_SELECTED = 18;
const MAX_CANDIDATES = 60;
const SUGGEST_COUNT = 6;
const MAX_TITLES_SHOWN = 3;
const SCHEDULE_REFRESH_MS = 60 * 1000;
const CATEGORIES = ["IA", "DEV", "TECH", "TOOLS", "SEC", "WEB", "NEWS"];
const selectedIds = new Set();
const articlesById = new Map();
const suggestionReasons = new Map();
let shownArticles = [];
let carouselIds = [];
// Id of the saved carousel, so "Atualizar slides" replaces it in the history
let currentCarouselId = null;
// When the last automatic fetch ran, to notice a new one
let lastScheduledRun = null;
let slideCount = 0;
let hasPendingChanges = false;
let isGenerating = false;
let isImproving = false;
let isCaptioning = false;
let isSuggesting = false;

// Blocked while the slides don't show what is written in the fields
const updateDownloadButton = () => {
  downloadButton.disabled =
    isGenerating || hasPendingChanges || slideCount === 0;
};

// Only one of these jobs runs at a time
const isBusy = () =>
  isGenerating || isImproving || isCaptioning || isSuggesting;

const updateSelection = () => {
  selectionCount.textContent = `Selecionadas: ${selectedIds.size} de ${MAX_SELECTED}`;
  generateButton.disabled = isBusy() || selectedIds.size === 0;
  suggestButton.disabled = isBusy() || shownArticles.length === 0;
  updateButton.disabled = isBusy();
  improveButton.disabled = isBusy();
  captionButton.disabled = isBusy();
  updateDownloadButton();

  const limitReached = selectedIds.size >= MAX_SELECTED;
  app.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    checkbox.disabled = limitReached && !checkbox.checked;
  });
};

const createArticleItem = (article) => {
  const item = document.createElement("li");
  // the 3D effects and the card tag use the category
  item.dataset.category = article.category;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = selectedIds.has(article.id);
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) {
      selectedIds.add(article.id);
    } else {
      selectedIds.delete(article.id);
    }
    updateSelection();
  });

  const label = document.createElement("label");
  label.append(checkbox, ` ${article.title}`);

  const title = document.createElement("h2");
  title.append(label);

  const info = document.createElement("p");
  const date = new Date(article.publishedAt).toLocaleDateString("pt-BR");
  info.textContent = `${article.source} • ${date}`;

  item.append(title, info);

  if (suggestionReasons.has(article.id)) {
    const reason = document.createElement("p");
    reason.className = "suggestion-reason";
    const text = suggestionReasons.get(article.id);
    reason.textContent = text ? `IA: ${text}` : "Sugerida pela IA.";
    item.append(reason);
  }
  return item;
};

const buildNewsUrl = () => {
  const params = new URLSearchParams();
  if (fromInput.value) {
    params.set("from", fromInput.value);
  }
  if (toInput.value) {
    params.set("to", toInput.value);
  }
  return `/api/news?${params}`;
};

const renderArticles = () => {
  if (shownArticles.length === 0) {
    app.textContent = "Nenhuma notícia encontrada.";
  } else {
    const list = document.createElement("ul");
    list.append(...shownArticles.map(createArticleItem));
    app.replaceChildren(list);
  }
  updateSelection();
};

const loadArticles = async () => {
  app.textContent = "Carregando notícias...";

  try {
    const response = await fetch(buildNewsUrl());
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const articles = await response.json();
    articles.forEach((article) => articlesById.set(article.id, article));
    shownArticles = articles;
    renderArticles();
  } catch (err) {
    console.log("Failed to load articles:", err);
    app.textContent = "Não foi possível carregar as notícias.";
  }
};

const fetchNewArticles = async () => {
  fetchButton.disabled = true;
  fetchStatus.textContent = "Buscando notícias...";

  try {
    const response = await fetch("/api/news/fetch", { method: "POST" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const { created, failed } = await response.json();

    let message = `Notícias novas: ${created}.`;
    if (failed.length > 0) {
      message += ` Feeds com falha: ${failed.join(", ")}.`;
    }
    fetchStatus.textContent = message;
    await loadArticles();
    loadSchedule();
  } catch (err) {
    console.log("Failed to fetch news:", err);
    fetchStatus.textContent = "Não foi possível buscar notícias.";
  } finally {
    fetchButton.disabled = false;
  }
};

const formatClock = (date) =>
  date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

const describeNextRun = (value) => {
  const next = new Date(value);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (next.toDateString() === new Date().toDateString()) {
    return `hoje às ${formatClock(next)}`;
  }
  if (next.toDateString() === tomorrow.toDateString()) {
    return `amanhã às ${formatClock(next)}`;
  }
  return `${next.toLocaleDateString("pt-BR")} às ${formatClock(next)}`;
};

const describeLastRun = (lastRun) => {
  const when = formatDate(lastRun.at);
  if (lastRun.error) {
    return `A última busca automática (${when}) falhou.`;
  }

  let message = `Última busca automática: ${when}, ${lastRun.created} notícias novas.`;
  if (lastRun.failed.length > 0) {
    message += ` Feeds com falha: ${lastRun.failed.join(", ")}.`;
  }
  return message;
};

const loadSchedule = async () => {
  try {
    const response = await fetch("/api/news/schedule");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const schedule = await response.json();

    if (!schedule.enabled) {
      scheduleStatus.textContent =
        "Busca automática desligada. Para ligar, defina FETCH_TIMES no .env.";
      return;
    }

    const parts = [
      `Busca automática às ${schedule.times.join(", ")}.`,
      `Próxima: ${describeNextRun(schedule.next)}.`,
    ];
    if (schedule.lastRun) {
      parts.push(describeLastRun(schedule.lastRun));
    }
    scheduleStatus.textContent = parts.join(" ");

    // A new automatic fetch brought articles: show them
    const lastAt = schedule.lastRun?.at ?? null;
    if (lastAt !== lastScheduledRun) {
      const isFirstLoad = lastScheduledRun === null;
      lastScheduledRun = lastAt ?? "";
      if (!isFirstLoad && lastAt && !isBusy()) {
        loadArticles();
      }
    }
  } catch (err) {
    console.log("Failed to load the schedule:", err);
    scheduleStatus.textContent = "";
  }
};

// Asks the server if the AI is ready; without a provider, uses the default one
const checkAi = async (provider) => {
  aiStatus.textContent = "Verificando a IA...";
  aiStatus.className = "";

  try {
    const params = new URLSearchParams();
    if (provider) {
      params.set("provider", provider);
    }
    const response = await fetch(`/api/ai/status?${params}`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const status = await response.json();

    // Ignores an old answer when another provider was picked meanwhile
    if (provider && provider !== aiProvider.value) {
      return;
    }
    aiProvider.value = status.provider;

    if (!status.enabled) {
      aiStatus.textContent = "IA desligada.";
    } else if (status.ready) {
      aiStatus.textContent = "Pronta para usar.";
      aiStatus.className = "ai-ready";
    } else {
      aiStatus.textContent = `Não está pronta. ${status.missing.join(" ")}`;
      aiStatus.className = "ai-missing";
    }
  } catch (err) {
    console.log("Failed to check the AI:", err);
    aiStatus.textContent = "Não foi possível verificar a IA.";
    aiStatus.className = "ai-missing";
  }
};

// Asks the AI for the best articles of the list; the server answers with ids
const requestSuggestions = async (articles) => {
  const response = await fetch("/api/ai/curate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: aiProvider.value,
      count: SUGGEST_COUNT,
      items: articles.map(({ id, title, source }) => ({ id, title, source })),
    }),
  });
  const data = await response.json();

  if (!response.ok) {
    const reasons = data.missing ?? [data.details ?? ""];
    throw new Error([data.error, ...reasons].join(" ").trim());
  }
  return data.picks;
};

// The suggestion replaces the current selection; the user can still adjust it
const suggestBest = async () => {
  const candidates = shownArticles.slice(0, MAX_CANDIDATES);
  isSuggesting = true;
  updateSelection();
  suggestStatus.textContent =
    shownArticles.length > MAX_CANDIDATES
      ? `Analisando as ${MAX_CANDIDATES} primeiras notícias da lista...`
      : `Analisando ${candidates.length} notícias...`;

  try {
    const picks = await requestSuggestions(candidates);
    selectedIds.clear();
    suggestionReasons.clear();
    picks.forEach(({ id, reason }) => {
      selectedIds.add(id);
      suggestionReasons.set(id, reason);
    });
    renderArticles();
    const marked =
      picks.length === 1
        ? "1 notícia sugerida e marcada."
        : `${picks.length} notícias sugeridas e marcadas.`;
    suggestStatus.textContent = `${marked} Ajuste a seleção se quiser e clique em "Gerar carrossel".`;
  } catch (err) {
    console.log("Failed to suggest the best articles:", err);
    suggestStatus.textContent = `Não foi possível sugerir as melhores. ${err.message}`;
  } finally {
    isSuggesting = false;
    updateSelection();
  }
};

const openPreview = (image) => {
  previewImage.src = image.src;
  previewImage.alt = image.alt;
  preview.showModal();
};

const showSlides = (slides) => {
  const version = Date.now();
  const buttons = slides.map((url, index) => {
    const image = document.createElement("img");
    image.src = `${url}?v=${version}`;
    image.alt = `Slide ${index + 1}`;

    const button = document.createElement("button");
    button.type = "button";
    button.append(image);
    button.addEventListener("click", () => openPreview(image));
    return button;
  });
  slidesSection.replaceChildren(...buttons);
};

const setPendingChanges = (pending) => {
  hasPendingChanges = pending;
  pendingWarning.textContent = hasPendingChanges
    ? "Há mudanças que ainda não estão nos slides."
    : "";
  updateDownloadButton();
};

const createField = (text, name, field, value) => {
  field.name = name;
  field.value = value ?? "";

  const label = document.createElement("label");
  label.append(text, field);
  return label;
};

const createCategorySelect = (current) => {
  const select = document.createElement("select");
  const categories = new Set([...CATEGORIES, current]);
  select.append(...[...categories].map((category) => new Option(category)));
  return select;
};

const createEditorCard = (id, index) => {
  const article = articlesById.get(id);

  const title = document.createElement("input");
  title.required = true;
  const imageUrl = document.createElement("input");
  imageUrl.type = "url";

  const legend = document.createElement("legend");
  legend.textContent = `Notícia ${index + 1}`;

  const card = document.createElement("fieldset");
  card.dataset.id = id;
  card.append(
    legend,
    createField("Título", "title", title, article.title),
    createField(
      "Resumo",
      "summary",
      document.createElement("textarea"),
      article.summary,
    ),
    createField(
      "Categoria",
      "category",
      createCategorySelect(article.category),
      article.category,
    ),
    createField(
      "Fonte",
      "source",
      document.createElement("input"),
      article.source,
    ),
    createField("URL da imagem", "imageUrl", imageUrl, article.imageUrl),
  );
  return card;
};

const showEditor = () => {
  editorCards.replaceChildren(...carouselIds.map(createEditorCard));
  editor.hidden = false;
  improveStatus.textContent = "";
  captionSection.hidden = false;
  captionText.value = "";
  captionStatus.textContent = "";
  copyButton.disabled = true;
  setPendingChanges(false);
};

const readCover = () => ({
  edition: editionInput.value.trim(),
  period: periodInput.value.trim(),
});

const readEdits = () => {
  const cards = [...editorCards.querySelectorAll("fieldset")];
  return Object.fromEntries(
    cards.map((card) => {
      const fields = [...card.querySelectorAll("input, textarea, select")];
      const values = fields.map((field) => [field.name, field.value.trim()]);
      return [card.dataset.id, Object.fromEntries(values)];
    }),
  );
};

// Asks the AI to rewrite one article; the server answers with the new texts
const requestImprovement = async (id, values) => {
  const response = await fetch("/api/ai/rewrite", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: aiProvider.value,
      items: [{ id, ...values }],
    }),
  });
  const data = await response.json();

  if (!response.ok) {
    const reasons =
      data.missing ?? data.failed?.map((item) => item.error) ?? [];
    throw new Error([data.error, ...reasons].join(" "));
  }
  return data.improved[0];
};

const applyImprovement = (id, improved) => {
  const card = editorCards.querySelector(`fieldset[data-id="${id}"]`);
  for (const field of ["title", "summary", "category"]) {
    card.querySelector(`[name="${field}"]`).value = improved[field];
  }
};

// One request per article, so the panel can show the progress. It stops at the
// first error: the usual causes (AI closed, missing key) would fail all the rest
const improveTexts = async () => {
  const entries = Object.entries(readEdits());
  let done = 0;
  isImproving = true;
  updateSelection();

  try {
    for (const [id, values] of entries) {
      improveStatus.textContent = `Melhorando ${done + 1} de ${entries.length}...`;
      applyImprovement(id, await requestImprovement(id, values));
      done++;
      setPendingChanges(true);
    }
    improveStatus.textContent = `${done} de ${entries.length} notícias melhoradas. Revise os textos e clique em "Atualizar slides".`;
  } catch (err) {
    console.log("Failed to improve the texts:", err);
    improveStatus.textContent = `Não foi possível melhorar todos os textos (${done} de ${entries.length} feitos). ${err.message}`;
  } finally {
    isImproving = false;
    updateSelection();
  }
};

// Asks the AI for a caption based on the texts that are in the editor now
const requestCaption = async () => {
  const items = Object.entries(readEdits())
    .map(([id, values]) => ({
      id,
      title: values.title,
      summary: values.summary,
    }))
    .filter((item) => item.title);

  const response = await fetch("/api/ai/caption", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider: aiProvider.value, items }),
  });
  const data = await response.json();

  if (!response.ok) {
    const reasons = data.missing ?? [data.details ?? ""];
    throw new Error([data.error, ...reasons].join(" ").trim());
  }
  return data;
};

const makeCaption = async () => {
  isCaptioning = true;
  updateSelection();
  captionStatus.textContent = "Gerando a legenda...";

  try {
    const { caption, hashtags } = await requestCaption();
    captionText.value = [caption, hashtags.join(" ")]
      .filter(Boolean)
      .join("\n\n");
    copyButton.disabled = false;
    captionStatus.textContent =
      hashtags.length > 0
        ? "Legenda gerada. Revise o texto e copie."
        : "Legenda gerada, mas sem hashtags. Revise o texto e copie.";
  } catch (err) {
    console.log("Failed to generate the caption:", err);
    captionStatus.textContent = `Não foi possível gerar a legenda. ${err.message}`;
  } finally {
    isCaptioning = false;
    updateSelection();
  }
};

const copyCaption = async () => {
  try {
    await navigator.clipboard.writeText(captionText.value);
    captionStatus.textContent = "Legenda copiada.";
  } catch (err) {
    console.log("Failed to copy the caption:", err);
    captionStatus.textContent =
      "Não foi possível copiar. Selecione o texto e use Ctrl+C.";
  }
};

const formatDate = (value) =>
  new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

const createHistoryItem = (carousel) => {
  const item = document.createElement("li");

  const thumbnail = document.createElement("img");
  thumbnail.src = `/output/history/${carousel.id}/slide-1.png`;
  thumbnail.alt = `Capa da edição ${carousel.edition}`;
  thumbnail.loading = "lazy";

  const title = document.createElement("strong");
  title.textContent = `Edição ${carousel.edition} · ${carousel.period}`;

  const details = document.createElement("span");
  details.textContent = `${formatDate(carousel.updatedAt)} · ${carousel.slideCount} slides`;

  const shown = carousel.titles.slice(0, MAX_TITLES_SHOWN).join(" · ");
  const hidden = carousel.titles.length - MAX_TITLES_SHOWN;
  const titles = document.createElement("small");
  titles.textContent = hidden > 0 ? `${shown} · e mais ${hidden}` : shown;

  const link = document.createElement("a");
  link.href = `/api/carousel/history/${carousel.id}/download`;
  link.textContent = "Baixar ZIP";

  const text = document.createElement("div");
  text.append(title, details, titles, link);
  item.append(thumbnail, text);
  return item;
};

const loadHistory = async () => {
  try {
    const response = await fetch("/api/carousel/history");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const carousels = await response.json();

    historyStatus.textContent =
      carousels.length === 0 ? "Nenhum carrossel gerado ainda." : "";
    historyList.replaceChildren(...carousels.map(createHistoryItem));
  } catch (err) {
    console.log("Failed to load the history:", err);
    historyStatus.textContent = "Não foi possível carregar o histórico.";
  }
};

// Returns true when the slides were generated
const requestSlides = async (body) => {
  isGenerating = true;
  slideCount = 0;
  updateSelection();
  generateStatus.textContent = "Gerando slides...";
  slidesSection.replaceChildren();

  try {
    const response = await fetch("/api/carousel/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, carouselId: currentCarouselId }),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const { id, slides } = await response.json();

    currentCarouselId = id;
    showSlides(slides);
    slideCount = slides.length;
    generateStatus.textContent = `${slides.length} slides gerados.`;
    loadHistory();
    return true;
  } catch (err) {
    console.log("Failed to generate carousel:", err);
    generateStatus.textContent = "Não foi possível gerar o carrossel.";
    return false;
  } finally {
    isGenerating = false;
    updateSelection();
  }
};

// Starts over with the selected articles as they are in the database
const generateCarousel = async () => {
  const articleIds = [...selectedIds];
  editor.hidden = true;
  captionSection.hidden = true;
  // a new carousel, not an update of the one on the screen
  currentCarouselId = null;

  if (await requestSlides({ articleIds, cover: readCover() })) {
    carouselIds = articleIds;
    showEditor();
  }
};

const updateCarousel = async (event) => {
  event.preventDefault();
  const body = {
    articleIds: carouselIds,
    edits: readEdits(),
    cover: readCover(),
  };
  setPendingChanges(false);

  if (!(await requestSlides(body))) {
    setPendingChanges(true);
  }
};

const downloadSlides = () => {
  window.location.href = `/api/carousel/download?total=${slideCount}`;
};

fetchButton.addEventListener("click", fetchNewArticles);
aiProvider.addEventListener("change", () => checkAi(aiProvider.value));
suggestButton.addEventListener("click", suggestBest);
generateButton.addEventListener("click", generateCarousel);
downloadButton.addEventListener("click", downloadSlides);
improveButton.addEventListener("click", improveTexts);
captionButton.addEventListener("click", makeCaption);
copyButton.addEventListener("click", copyCaption);
captionText.addEventListener("input", () => {
  copyButton.disabled = captionText.value.trim() === "";
});
preview.addEventListener("click", () => preview.close());
editor.addEventListener("input", () => setPendingChanges(true));
editor.addEventListener("submit", updateCarousel);

filterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadArticles();
});

clearButton.addEventListener("click", () => {
  filterForm.reset();
  loadArticles();
});

// The panel uses the accent color of config/brand.js, the same of the slides
const loadBrand = async () => {
  try {
    const response = await fetch("/api/brand");
    const { accentColor } = await response.json();
    if (/^#[0-9a-f]{3,8}$/i.test(accentColor)) {
      document.documentElement.style.setProperty("--accent", accentColor);
    }
  } catch (err) {
    console.log("Failed to load the brand:", err);
  }
};

loadBrand();
loadArticles();
checkAi();
loadHistory();
loadSchedule();
setInterval(loadSchedule, SCHEDULE_REFRESH_MS);
