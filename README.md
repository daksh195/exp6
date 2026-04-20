# Personal Information 
Rahul Jaluthria 
24BCY70054
24BCY-3(A)
# E-commerce Catalog (MongoDB Atlas + Mongoose)

This project implements a nested product catalog schema with:

- Variant support (SKU, attributes, price, stock, sold)
- Review support (rating, comment, user)
- Aggregation queries for analytics
- Index optimization
- Atomic stock update methods

## 1. Prerequisites

- Node.js 18+
- npm
- MongoDB Atlas account and cluster

## 2. MongoDB Atlas Setup

1. Create a free cluster in MongoDB Atlas.
2. Create a database user with read/write permissions.
3. Add your IP in `Network Access` (or use `0.0.0.0/0` for demo only).
4. Copy the SRV connection string.
5. Create `.env` from `.env.example` and fill your URI:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-name>.mongodb.net/ecommerce_catalog?retryWrites=true&w=majority&appName=<app-name>
```

## 3. Install and Run

```bash
npm install
npm run dev
```

Health check:

```bash
GET http://localhost:5000/health
```

## 4. Nested Schema Design

Defined in `src/models/Product.js`:

- Product fields: `name`, `slug`, `description`, `brand`, `category` (nested), `tags`, `isActive`
- Nested `category`: `primary`, `secondary`, `path`
- Nested `variants[]`: `sku`, `attributes`, `price`, `stock`, `sold`, `isDefault`
- Nested `reviews[]`: `userName`, `rating`, `comment`
- Cached review metrics: `averageRating`, `reviewCount`

## 5. Indexes Used

- Text index: `{ name, description, tags }` for search
- Compound index: `{ category.primary, isActive }`
- Unique multikey index: `{ variants.sku }`
- Sorting index for ratings: `{ averageRating, reviewCount }`

## 6. Stock Management Methods

In `src/models/Product.js`:

- `Product.decreaseVariantStock(productId, sku, quantity)`
  - Uses atomic `findOneAndUpdate`
  - Enforces stock check in the same variant using `$elemMatch`
  - Decrements stock and increments sold count
- `Product.increaseVariantStock(productId, sku, quantity)`
  - Atomically increments stock

## 7. API Endpoints

Base URL: `http://localhost:5000/api/products`

### Create product

```http
POST /api/products
Content-Type: application/json
```

### List products (optional text/category filters)

```http
GET /api/products?q=watch&category=Electronics
```

### Get product by ID

```http
GET /api/products/:id
```

### Add review

```http
POST /api/products/:id/reviews
Content-Type: application/json

{
  "userName": "Rahul",
  "rating": 5,
  "comment": "Excellent quality"
}
```

### Decrease stock (purchase)

```http
PATCH /api/products/:id/stock/decrease
Content-Type: application/json

{
  "sku": "P5-BLK-STD",
  "quantity": 2
}
```

### Increase stock (restock)

```http
PATCH /api/products/:id/stock/increase
Content-Type: application/json

{
  "sku": "P5-BLK-STD",
  "quantity": 10
}
```

### Seed demo products

```http
POST /api/products/seed
```

## 8. Aggregation Endpoints

### Category analytics

```http
GET /api/products/aggregations/category-stats
```

Returns per category:
- product count
- total inventory
- total sold
- avg/min/max variant prices

### Top rated products

```http
GET /api/products/aggregations/top-rated?limit=5
```

### Low stock variants

```http
GET /api/products/aggregations/low-stock?threshold=5
```

### Combined aggregation output

```http
GET /api/products/aggregations/all
```

## 9. Suggested Demo Flow

1. `POST /api/products/seed`
2. `GET /api/products`
3. `GET /api/products/aggregations/category-stats`
4. `PATCH /api/products/:id/stock/decrease`
5. `GET /api/products/aggregations/low-stock`

This demonstrates nested schema, aggregation, indexing strategy, and stock updates on Atlas.
