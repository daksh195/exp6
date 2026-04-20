const mongoose = require("mongoose");
const Product = require("../models/Product");

const toError = (res, status, message) => res.status(status).json({ message });

const createProduct = async (req, res) => {
  try {
    const product = await Product.create(req.body);
    return res.status(201).json(product);
  } catch (error) {
    return toError(res, 400, error.message);
  }
};

const listProducts = async (req, res) => {
  try {
    const { q, category, active = "true" } = req.query;
    const filter = {};

    if (active !== "all") {
      filter.isActive = active === "true";
    }

    if (category) {
      filter["category.primary"] = category;
    }

    if (q) {
      filter.$text = { $search: q };
    }

    const products = await Product.find(filter)
      .select("name slug brand category variants averageRating reviewCount isActive")
      .sort({ createdAt: -1 });

    return res.json(products);
  } catch (error) {
    return toError(res, 500, error.message);
  }
};

const addReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { userName, rating, comment } = req.body;

    if (!userName || !rating) {
      return toError(res, 400, "userName and rating are required");
    }

    const product = await Product.findById(id);
    if (!product) {
      return toError(res, 404, "Product not found");
    }

    product.reviews.push({ userName, rating, comment });
    product.recalculateRatings();

    await product.save();
    return res.json(product);
  } catch (error) {
    return toError(res, 400, error.message);
  }
};

const decreaseStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { sku, quantity } = req.body;

    if (!sku || !quantity || quantity <= 0) {
      return toError(res, 400, "sku and positive quantity are required");
    }

    const product = await Product.decreaseVariantStock(id, sku.toUpperCase(), Number(quantity));
    if (!product) {
      return toError(res, 409, "Insufficient stock or variant not found");
    }

    return res.json(product);
  } catch (error) {
    return toError(res, 400, error.message);
  }
};

const increaseStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { sku, quantity } = req.body;

    if (!sku || !quantity || quantity <= 0) {
      return toError(res, 400, "sku and positive quantity are required");
    }

    const product = await Product.increaseVariantStock(id, sku.toUpperCase(), Number(quantity));
    if (!product) {
      return toError(res, 404, "Product or variant not found");
    }

    return res.json(product);
  } catch (error) {
    return toError(res, 400, error.message);
  }
};

const categoryAggregation = async (req, res) => {
  try {
    const pipeline = [
      { $match: { isActive: true } },
      { $unwind: "$variants" },
      {
        $group: {
          _id: "$category.primary",
          productCount: { $addToSet: "$_id" },
          totalInventory: { $sum: "$variants.stock" },
          totalSold: { $sum: "$variants.sold" },
          avgPrice: { $avg: "$variants.price" },
          minPrice: { $min: "$variants.price" },
          maxPrice: { $max: "$variants.price" },
        },
      },
      {
        $project: {
          _id: 0,
          category: "$_id",
          productCount: { $size: "$productCount" },
          totalInventory: 1,
          totalSold: 1,
          avgPrice: { $round: ["$avgPrice", 2] },
          minPrice: 1,
          maxPrice: 1,
        },
      },
      { $sort: { totalSold: -1, category: 1 } },
    ];

    const result = await Product.aggregate(pipeline);
    return res.json(result);
  } catch (error) {
    return toError(res, 500, error.message);
  }
};

const topRatedAggregation = async (req, res) => {
  try {
    const limit = Number(req.query.limit || 5);

    const pipeline = [
      { $match: { isActive: true, reviewCount: { $gt: 0 } } },
      { $sort: { averageRating: -1, reviewCount: -1 } },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          name: 1,
          slug: 1,
          brand: 1,
          averageRating: 1,
          reviewCount: 1,
          category: "$category.primary",
        },
      },
    ];

    const result = await Product.aggregate(pipeline);
    return res.json(result);
  } catch (error) {
    return toError(res, 500, error.message);
  }
};

const lowStockAggregation = async (req, res) => {
  try {
    const threshold = Number(req.query.threshold || 5);

    const pipeline = [
      { $match: { isActive: true } },
      { $unwind: "$variants" },
      { $match: { "variants.stock": { $lte: threshold } } },
      {
        $project: {
          _id: 0,
          productId: "$_id",
          productName: "$name",
          category: "$category.primary",
          sku: "$variants.sku",
          stock: "$variants.stock",
          price: "$variants.price",
        },
      },
      { $sort: { stock: 1, productName: 1 } },
    ];

    const result = await Product.aggregate(pipeline);
    return res.json(result);
  } catch (error) {
    return toError(res, 500, error.message);
  }
};

const seedDemoProducts = async (req, res) => {
  try {
    const count = await Product.countDocuments();
    if (count > 0) {
      return res.status(200).json({ message: "Products already exist. Seed skipped." });
    }

    const demoProducts = [
      {
        name: "Trail Running Shoes X1",
        slug: "trail-running-shoes-x1",
        description: "Lightweight shoes designed for rough terrain.",
        brand: "StrideLab",
        category: {
          primary: "Footwear",
          secondary: "Running",
        },
        tags: ["shoes", "sport", "trail"],
        variants: [
          { sku: "X1-BLK-42", attributes: { color: "Black", size: "42" }, price: 89.99, stock: 30, sold: 12, isDefault: true },
          { sku: "X1-BLU-43", attributes: { color: "Blue", size: "43" }, price: 92.99, stock: 4, sold: 19 },
        ],
        reviews: [
          { userName: "Amit", rating: 5, comment: "Excellent grip and comfort." },
          { userName: "Neha", rating: 4, comment: "Great value for the price." },
        ],
      },
      {
        name: "Smart Watch Pulse 5",
        slug: "smart-watch-pulse-5",
        description: "Fitness-first smartwatch with GPS and sleep tracking.",
        brand: "PulseTech",
        category: {
          primary: "Electronics",
          secondary: "Wearables",
        },
        tags: ["watch", "fitness", "smart"],
        variants: [
          { sku: "P5-SLV-STD", attributes: { color: "Silver", size: "Standard" }, price: 149.99, stock: 18, sold: 40, isDefault: true },
          { sku: "P5-BLK-STD", attributes: { color: "Black", size: "Standard" }, price: 149.99, stock: 2, sold: 53 },
        ],
        reviews: [
          { userName: "Riya", rating: 4, comment: "Battery life is impressive." },
          { userName: "Karan", rating: 5, comment: "Accurate tracking and easy UI." },
          { userName: "Maya", rating: 4, comment: "Good features in this range." },
        ],
      },
      {
        name: "Organic Cotton T-Shirt",
        slug: "organic-cotton-tshirt",
        description: "Breathable t-shirt made from 100% organic cotton.",
        brand: "EarthWear",
        category: {
          primary: "Apparel",
          secondary: "Tops",
        },
        tags: ["tshirt", "organic", "casual"],
        variants: [
          { sku: "ECT-WHT-M", attributes: { color: "White", size: "M" }, price: 24.99, stock: 9, sold: 21, isDefault: true },
          { sku: "ECT-GRN-L", attributes: { color: "Green", size: "L" }, price: 24.99, stock: 3, sold: 15 },
        ],
        reviews: [
          { userName: "Simran", rating: 5, comment: "Soft fabric and great fit." },
        ],
      },
    ];

    const products = demoProducts.map((item) => {
      const product = new Product(item);
      product.recalculateRatings();
      return product;
    });

    await Product.insertMany(products);
    return res.status(201).json({ message: "Demo products seeded successfully" });
  } catch (error) {
    return toError(res, 500, error.message);
  }
};

const runAggregations = async (req, res) => {
  try {
    const [categoryStats, topRated, lowStock] = await Promise.all([
      Product.aggregate([
        { $match: { isActive: true } },
        { $unwind: "$variants" },
        {
          $group: {
            _id: "$category.primary",
            totalInventory: { $sum: "$variants.stock" },
            totalSold: { $sum: "$variants.sold" },
            averagePrice: { $avg: "$variants.price" },
          },
        },
        {
          $project: {
            _id: 0,
            category: "$_id",
            totalInventory: 1,
            totalSold: 1,
            averagePrice: { $round: ["$averagePrice", 2] },
          },
        },
      ]),
      Product.aggregate([
        { $match: { isActive: true, reviewCount: { $gte: 1 } } },
        { $sort: { averageRating: -1, reviewCount: -1 } },
        { $limit: 3 },
        { $project: { _id: 0, name: 1, averageRating: 1, reviewCount: 1 } },
      ]),
      Product.aggregate([
        { $match: { isActive: true } },
        { $unwind: "$variants" },
        { $match: { "variants.stock": { $lte: 5 } } },
        {
          $project: {
            _id: 0,
            name: 1,
            sku: "$variants.sku",
            stock: "$variants.stock",
          },
        },
      ]),
    ]);

    return res.json({ categoryStats, topRated, lowStock });
  } catch (error) {
    return toError(res, 500, error.message);
  }
};

const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return toError(res, 400, "Invalid product id");
    }

    const product = await Product.findById(id);
    if (!product) {
      return toError(res, 404, "Product not found");
    }

    return res.json(product);
  } catch (error) {
    return toError(res, 500, error.message);
  }
};

module.exports = {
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
};
