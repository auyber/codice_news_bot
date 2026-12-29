const { Sequelize } = require("sequelize");

const isTest = process.env.NODE_ENV === "test";

const sequelize = new Sequelize({
  dialect: "sqlite",
  // The tests use a database that lives only in memory
  storage: process.env.DB_STORAGE || "./database.sqlite",
  logging: isTest ? false : console.log,
});

sequelize
  .authenticate()
  .then(() => {
    if (!isTest) {
      console.log("Database connected!");
    }
  })
  .catch((err) => console.log("Connection error:", err));

module.exports = sequelize;
