const mongoose = require('mongoose');

const UnifiedProductSchema = new mongoose.Schema({
  // Fields from the old Category model
  title: {
    type: String,
    required: [true, 'Category title is required'],
    trim: true,
    unique: true
  },
  headerImage: {
    type: String,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  // This array represents the subcategories within the main category.
  items: [{
    name: {
      type: String,
      required: [true, 'Subcategory name is required'],
      trim: true
    },
    image: {
      type: String,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    overview: mongoose.Schema.Types.Mixed,
    // Array of products within this subcategory
    // Products can be nested - each product can contain other products
    products: [mongoose.Schema.Types.Mixed]
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});
// Index for efficient category title lookups


// Index to support searching for products within a category
UnifiedProductSchema.index({ "items.products.name": 'text', "items.name": 'text' });

/**
 * Virtual: Returns the count of products in the category
 */
UnifiedProductSchema.virtual('productCount').get(function () {
  return this.products ? this.products.length : 0;
});
// Debug hook to trace modifications
UnifiedProductSchema.pre('save', function (next) {
  next();
});

UnifiedProductSchema.pre('findOneAndUpdate', function (next) {
  next();
});

module.exports = mongoose.model('UnifiedProduct', UnifiedProductSchema);