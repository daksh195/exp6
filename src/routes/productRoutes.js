const express = require("express");
const {
  createProduct,
  listProducts,
  getProductById,
  addReview,
  decreaseStock,
  increaseStock,
  categoryAggregation,
  topRatedAggregation,
  lowStockAggregation,
  runAggregations,
  seedDemoProducts,
} = require("../controllers/productController");

const router = express.Router();

router.post("/seed", seedDemoProducts);
router.post("/", createProduct);
router.get("/", listProducts);
router.get("/aggregations/all", runAggregations);
router.get("/aggregations/category-stats", categoryAggregation);
router.get("/aggregations/top-rated", topRatedAggregation);
router.get("/aggregations/low-stock", lowStockAggregation);
router.get("/:id", getProductById);
router.post("/:id/reviews", addReview);
router.patch("/:id/stock/decrease", decreaseStock);
router.patch("/:id/stock/increase", increaseStock);

module.exports = router;
