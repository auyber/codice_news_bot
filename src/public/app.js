const app = document.querySelector("#app");
const fetchButton = document.querySelector("#fetch-button");
const fetchStatus = document.querySelector("#fetch-status");
const filterForm = document.querySelector("#filter-form");
const fromInput = document.querySelector("#from");
const toInput = document.querySelector("#to");
const clearButton = document.querySelector("#clear-button");
const selectionCount = document.querySelector("#selection-count");
const generateButton = document.querySelector("#generate-button");
const generateStatus = document.querySelector("#generate-status");
const slidesSection = document.querySelector("#slides");
const preview = document.querySelector("#preview");
const previewImage = document.querySelector("#preview-image");

const MAX_SELECTED = 18;
const selectedIds = new Set();
let isGenerating = false;

const updateSelection = () => {
  selectionCount.textContent = `Selecionadas: ${selectedIds.size} de ${MAX_SELECTED}`;
  generateButton.disabled = isGenerating || selectedIds.size === 0;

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

const generateCarousel = async () => {
  isGenerating = true;
  updateSelection();
  generateStatus.textContent = "Gerando slides...";
  slidesSection.replaceChildren();

  try {
    const response = await fetch("/api/carousel/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleIds: [...selectedIds] }),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const { slides } = await response.json();

    showSlides(slides);
    generateStatus.textContent = `${slides.length} slides gerados.`;
  } catch (err) {
    console.log("Failed to generate carousel:", err);
    generateStatus.textContent = "Não foi possível gerar o carrossel.";
  } finally {
    isGenerating = false;
    updateSelection();
  }
};

fetchButton.addEventListener("click", fetchNewArticles);
generateButton.addEventListener("click", generateCarousel);
preview.addEventListener("click", () => preview.close());

filterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadArticles();
});

clearButton.addEventListener("click", () => {
  filterForm.reset();
  loadArticles();
});

loadArticles();
