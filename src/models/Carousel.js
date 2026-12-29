const { DataTypes } = require("sequelize");
const sequelize = require("../database");

// One row for each carousel that was generated. The slides themselves are
// copied to output/history/<id>/
const Carousel = sequelize.define(
  "Carousel",
  {
    edition: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "",
    },
    period: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "",
    },
    slideCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    // The articles as they went into the slides, with the edited texts
    articles: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
  },
  { tableName: "carousels", timestamps: true },
);

module.exports = Carousel;
