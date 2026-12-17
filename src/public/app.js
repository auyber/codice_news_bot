const app = document.querySelector("#app");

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

const loadArticles = async () => {
  app.textContent = "Carregando notícias...";

  try {
    const response = await fetch("/api/news");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const articles = await response.json();

    if (articles.length === 0) {
      app.textContent = "Nenhuma notícia salva ainda.";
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

loadArticles();