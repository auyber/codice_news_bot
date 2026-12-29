const app = require("./src/app");
const Article = require("./src/models/Article");

Article.sync()
  .then(() => console.log("Article Synchronized"))
  .catch((err) => console.log("Connection error: ", err));

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
