const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true, _id: true }
);

const variantSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    attributes: {
      color: { type: String, trim: true },
      size: { type: String, trim: true },
      material: { type: String, trim: true },
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    sold: {
      type: Number,
      default: 0,
      min: 0,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    brand: {
      type: String,
      trim: true,
      index: true,
    },
    category: {
      primary: {
        type: String,
        required: true,
        trim: true,
        index: true,
      },
      secondary: {
        type: String,
        trim: true,
      },
      path: {
        type: [String],
        default: [],
      },
    },
    tags: {
      type: [String],
      default: [],
    },
    variants: {
      type: [variantSchema],
      validate: {
        validator: (variants) => Array.isArray(variants) && variants.length > 0,
        message: "At least one variant is required",
      },
    },
    reviews: {
      type: [reviewSchema],
      default: [],
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", description: "text", tags: "text" });
productSchema.index({ "category.primary": 1, isActive: 1 });
productSchema.index({ "variants.sku": 1 }, { unique: true });
productSchema.index({ averageRating: -1, reviewCount: -1 });

productSchema.pre("validate", function preValidate(next) {
  if (!this.slug && this.name) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
  }

  if ((!this.category.path || this.category.path.length === 0) && this.category.primary) {
    const path = [this.category.primary];
    if (this.category.secondary) {
      path.push(this.category.secondary);
    }
    this.category.path = path;
  }

  next();
});

productSchema.methods.recalculateRatings = function recalculateRatings() {
  this.reviewCount = this.reviews.length;

  if (this.reviewCount === 0) {
    this.averageRating = 0;
    return;
  }

  const total = this.reviews.reduce((sum, review) => sum + review.rating, 0);
  this.averageRating = Number((total / this.reviewCount).toFixed(2));
};

productSchema.statics.decreaseVariantStock = async function decreaseVariantStock(
  productId,
  sku,
  quantity
) {
  const updated = await this.findOneAndUpdate(
    {
      _id: productId,
      variants: { $elemMatch: { sku, stock: { $gte: quantity } } },
    },
    {
      $inc: {
        "variants.$.stock": -quantity,
        "variants.$.sold": quantity,
      },
    },
    { new: true }
  );

  return updated;
};

productSchema.statics.increaseVariantStock = async function increaseVariantStock(
  productId,
  sku,
  quantity
) {
  const updated = await this.findOneAndUpdate(
    {
      _id: productId,
      variants: { $elemMatch: { sku } },
    },
    {
      $inc: {
        "variants.$.stock": quantity,
      },
    },
    { new: true }
  );

  return updated;
};

module.exports = mongoose.model("Product", productSchema);
