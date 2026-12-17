const app = document.querySelector("#app");
const fetchButton = document.querySelector("#fetch-button");
const fetchStatus = document.querySelector("#fetch-status");
const filterForm = document.querySelector("#filter-form");
const fromInput = document.querySelector("#from");
const toInput = document.querySelector("#to");
const clearButton = document.querySelector("#clear-button");

const createArticleItem = (article) => {
  const item = document.createElement("li");

  const title = document.createElement("h2");
  title.textContent = article.title;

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

fetchButton.addEventListener("click", fetchNewArticles);

filterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadArticles();
});

clearButton.addEventListener("click", () => {
  filterForm.reset();
  loadArticles();
});

loadArticles();
