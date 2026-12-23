const app = document.querySelector("#app");
const fetchButton = document.querySelector("#fetch-button");
const fetchStatus = document.querySelector("#fetch-status");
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
const slidesSection = document.querySelector("#slides");
const preview = document.querySelector("#preview");
const previewImage = document.querySelector("#preview-image");
const editor = document.querySelector("#editor");
const editorCards = document.querySelector("#editor-cards");
const editionInput = document.querySelector("#edit-edition");
const periodInput = document.querySelector("#edit-period");
const updateButton = document.querySelector("#update-button");
const pendingWarning = document.querySelector("#pending-warning");

const MAX_SELECTED = 18;
const CATEGORIES = ["IA", "DEV", "TECH", "TOOLS", "SEC", "WEB", "NEWS"];
const selectedIds = new Set();
const articlesById = new Map();
let carouselIds = [];
let slideCount = 0;
let hasPendingChanges = false;
let isGenerating = false;

// Blocked while the slides don't show what is written in the fields
const updateDownloadButton = () => {
  downloadButton.disabled =
    isGenerating || hasPendingChanges || slideCount === 0;
};

const updateSelection = () => {
  selectionCount.textContent = `Selecionadas: ${selectedIds.size} de ${MAX_SELECTED}`;
  generateButton.disabled = isGenerating || selectedIds.size === 0;
  updateButton.disabled = isGenerating;
  updateDownloadButton();

  const limitReached = selectedIds.size >= MAX_SELECTED;
  app.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    checkbox.disabled = limitReached && !checkbox.checked;
  });
};

const createArticleItem = (article) => {
  const item = document.createElement("li");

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

const loadArticles = async () => {
  app.textContent = "Carregando notícias...";

  try {
    const response = await fetch(buildNewsUrl());
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const articles = await response.json();
    articles.forEach((article) => articlesById.set(article.id, article));

    if (articles.length === 0) {
      app.textContent = "Nenhuma notícia encontrada.";
      return;
    }

    const list = document.createElement("ul");
    list.append(...articles.map(createArticleItem));
    app.replaceChildren(list);
    updateSelection();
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
  } catch (err) {
    console.log("Failed to fetch news:", err);
    fetchStatus.textContent = "Não foi possível buscar notícias.";
  } finally {
    fetchButton.disabled = false;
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
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const { slides } = await response.json();

    showSlides(slides);
    slideCount = slides.length;
    generateStatus.textContent = `${slides.length} slides gerados.`;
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
generateButton.addEventListener("click", generateCarousel);
downloadButton.addEventListener("click", downloadSlides);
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

loadArticles();
checkAi();
