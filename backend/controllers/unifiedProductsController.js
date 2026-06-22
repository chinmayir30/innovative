const UnifiedProduct = require('../models/UnifiedProduct');
const mongoose = require('mongoose');
const { prepareFilePath } = require('../config/paths');
const specialtyMaterialBusinessUnit = require('../data/specialtyMaterialBusinessUnit');
const roboticsHumanoids = require('../data/roboticsHumanoids');

function categoryKeyFor(title) {
  return title.toLowerCase().replace(/ & /g, 'and').replace(/\s+/g, '');
}

function normalizeCategoryDocument(doc) {
  return {
    _id: doc._id,
    title: doc.title,
    headerImage: doc.headerImage,
    description: doc.description || '',
    items: (doc.items || []).map(item => ({
      _id: item._id,
      name: item.name,
      image: item.image || (item.products && item.products.length > 0 ? (item.products[0].image || item.products[0].imageUrl) : undefined),
      description: item.description || '',
      products: (item.products || []).map(p => normalizeProduct(p))
    }))
  };
}

function withStaticCategories(categories) {
  const augmentedCategories = categories.map(doc => {
    if (categoryKeyFor(doc.title) !== categoryKeyFor('Test and Measurement')) {
      return doc;
    }

    const hasRoboticsHumanoids = (doc.items || []).some(item => categoryKeyFor(item.name) === categoryKeyFor(roboticsHumanoids.name));
    if (hasRoboticsHumanoids) return doc;

    return {
      ...doc,
      items: [...(doc.items || []), roboticsHumanoids]
    };
  });

  const hasSpecialtyMaterials = augmentedCategories.some(doc => categoryKeyFor(doc.title) === categoryKeyFor(specialtyMaterialBusinessUnit.title));
  return hasSpecialtyMaterials ? augmentedCategories : [...augmentedCategories, specialtyMaterialBusinessUnit];
}

/**
 * Helper function to process PDF files - returns array of filenames with path prefix.
 * Extracted as a shared helper to avoid duplication.
 * @param {Object} files - The uploaded files object from multer
 * @param {string} fieldName - The field name to process
 * @returns {string[]} - Array of prepared file paths
 */
function processPDFs(files, fieldName) {
  if (files && files[fieldName]) {
    return files[fieldName].map(file => prepareFilePath(file.originalname));
  }
  return [];
}

/**
 * Normalizes a product object to ensure consistent field naming for API responses.
 * This handles legacy data that may use different field names (e.g., 'image' vs 'imageUrl').
 * 
 * @param {Object} product - The raw product object from database
 * @returns {Object} - Normalized product with consistent field names
 */
function normalizeProduct(product) {
  if (!product) return null;

  const normalized = { ...product };

  // Normalize image field: ensure 'imageUrl' is always present
  // Legacy data may have 'image' instead of 'imageUrl'
  // Also handle case where imageUrl exists but image has a simpler/correct value
  if (normalized.image && !normalized.imageUrl) {
    normalized.imageUrl = normalized.image;
  } else if (normalized.image && normalized.imageUrl) {
    // If both exist and imageUrl looks like an old upload path without proper prefix,
    // prefer using the image field if it's a simple filename
    const isSimpleFilename = !normalized.image.startsWith('/') && !normalized.image.includes('/');
    const imageUrlLooksLegacy = normalized.imageUrl.startsWith('/uploads/');
    if (isSimpleFilename || imageUrlLooksLegacy) {
      normalized.imageUrl = normalized.image;
    }
  }

  // Fix legacy URLs: /uploads/... should be /public/uploads/...
  if (normalized.imageUrl && normalized.imageUrl.startsWith('/uploads/')) {
    normalized.imageUrl = '/public' + normalized.imageUrl;
  }

  // Ensure imageUrl has proper path prefix if it exists and doesn't start with /
  if (normalized.imageUrl && !normalized.imageUrl.startsWith('/') && !normalized.imageUrl.startsWith('http')) {
    normalized.imageUrl = prepareFilePath(normalized.imageUrl);
  }

  // Ensure specifications object exists with proper structure
  if (!normalized.specifications) {
    normalized.specifications = {};
  }

  // Ensure electrical and mechanical arrays exist
  if (!normalized.specifications.electrical) {
    normalized.specifications.electrical = [];
  }
  if (!normalized.specifications.mechanical) {
    normalized.specifications.mechanical = [];
  }

  // Ensure tableSpecs exists
  if (!normalized.tableSpecs) {
    normalized.tableSpecs = {};
  }

  // Ensure overview exists with proper structure
  if (!normalized.overview) {
    normalized.overview = {};
  }
  if (!normalized.overview.features) {
    normalized.overview.features = [];
  }
  if (!normalized.overview.applications) {
    normalized.overview.applications = [];
  }

  // Ensure library exists with proper structure
  if (!normalized.library) {
    normalized.library = {
      datasheet: '',
      documents: [],
      executionFiles: []
    };
  }

  return normalized;
}

function getSubcategoryHeroImage(foundNode, categoryTitle) {
  if (!foundNode) return '';

  const explicitImage = foundNode.image || foundNode.imageUrl;
  const wrongGaNImage = 'rf_assets/Amplifiers/images/Amplifier GaN_RadarLineup_L,S&C Band.png';
  const replacementImage = 'rf_assets/Amplifiers/images/Amplifier SSPA Ku Band.jpeg';

  // Override the outdated GaN Radar lineup image for RF & Microwave amplifier nodes.
  if (categoryTitle === 'RF & Microwave' && (foundNode.image === wrongGaNImage || foundNode.imageUrl === wrongGaNImage)) {
    return replacementImage;
  }

  if (explicitImage) return explicitImage;

  // Use a better default hero image for the RF & Microwave AMPLIFIER Products node
  if (categoryTitle === 'RF & Microwave' && foundNode.name === 'AMPLIFIER Products') {
    return replacementImage;
  }

  if (foundNode.products && foundNode.products.length > 0) {
    return foundNode.products[0].image || foundNode.products[0].imageUrl || '';
  }

  return '';
}

/**
 * Fetches all unified product data.
 * The data is already structured by category in the UnifiedProduct model.
 * This controller fetches all documents and formats them into an object
 * keyed by a normalized category title, which matches the format expected
 * by the frontend.
 *
 * @route GET /api/unifiedproducts
 */
const getUnifiedProducts = async (req, res) => {
  try {
    // Fetch all documents from the UnifiedProduct collection.
    // .lean() is used for performance as we only need to read the data.
    const unifiedProducts = await UnifiedProduct.find({}).lean();

    const unifiedData = {};

    // Transform the array of category documents into an object keyed by a
    // normalized version of the category title for easy frontend lookup.
    withStaticCategories(unifiedProducts).forEach(doc => {
      const categoryKey = categoryKeyFor(doc.title);
      const sanitizedDoc = normalizeCategoryDocument(doc);

      unifiedData[categoryKey] = sanitizedDoc;
    });

    res.json({ success: true, data: unifiedData });
  } catch (error) {
    console.error('Error fetching unified products:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching unified products data.' });
  }
};

/**
 * Fetches a single unified product document by its category key.
 * The category key is a normalized version of the category title
 * (e.g., "RF and Microwave" becomes "rfandmicrowave").
 *
 * @route GET /api/unifiedproducts/:categoryKey
 */
const getUnifiedProductByCategory = async (req, res) => {
  try {
    const { categoryKey } = req.params;

    // Fetch all documents and find the one that matches the normalized key.
    // This is less efficient than a direct DB query if we stored the key,
    // but it's a simple approach without schema changes.
    const allProducts = withStaticCategories(await UnifiedProduct.find({}).lean());

    const productCategory = allProducts.find(doc => {
      const key = categoryKeyFor(doc.title);
      return key === categoryKey;
    });

    if (!productCategory) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    res.json({ success: true, data: productCategory });
  } catch (error) {
    console.error(`Error fetching unified product for category key "${req.params.categoryKey}":`, error);
    res.status(500).json({ success: false, message: 'Server error while fetching unified product data.' });
  }
};

/**
 * Fetches products by subcategory within a specific category.
 * This endpoint allows filtering products by their subcategory field.
 *
 * @route GET /api/unifiedproducts/:categoryKey/subcategory/:subcategory
 */
const getProductsBySubcategory = async (req, res) => {
  try {
    const { categoryKey, subcategory } = req.params;

    // Decode the subcategory first (Express doesn't auto-decode URL params with /)
    const decodedSubcategory = decodeURIComponent(subcategory);

    // Normalize: remove spaces, replace & with 'and', and remove encoding artifacts
    const normalizedSubcategory = decodedSubcategory.toLowerCase().replace(/ & /g, 'and').replace(/\s+/g, '').replace(/&/g, 'and');

    // Find the category document by normalized key
    const allProducts = withStaticCategories(await UnifiedProduct.find({}).lean());

    // Normalize category key: decode, lowercase, remove spaces and &
    const normalizedCategoryKey = decodeURIComponent(categoryKey).toLowerCase().replace(/ & /g, 'and').replace(/\s+/g, '');

    const productCategory = allProducts.find(doc => {
      const key = categoryKeyFor(doc.title);
      return key === normalizedCategoryKey;
    });

    if (!productCategory) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    let foundNode = null;

    // Helper function to normalize names consistently (handles both '&' and 'and')
    const normalizeName = (name) => {
      if (!name) return '';
      return name.toLowerCase().replace(/ & /g, 'and').replace(/\s+/g, '').replace(/&/g, 'and');
    };

    // 1. Try to find it as a top-level subcategory item
    const topLevelSub = productCategory.items.find(item => {
      const itemName = normalizeName(item.name);
      return itemName === normalizedSubcategory;
    });

    if (topLevelSub) {
      foundNode = topLevelSub;
    } else {
      // 2. Try to find it deep within any item's products
      for (const item of productCategory.items) {
        if (item.products) {
          foundNode = findProductRecursive(item.products, normalizedSubcategory);
          if (foundNode) break;
        }
      }
    }

    if (!foundNode) {
      return res.status(404).json({ success: false, message: 'Subcategory or Product node not found.' });
    }

    // Return both the node metadata and its products (children)
    // Normalize all products to ensure consistent field naming
    const normalizedProducts = (foundNode.products || []).map(p => normalizeProduct(p));

    const responseData = {
      subcategory: {
        name: foundNode.name,
        image: getSubcategoryHeroImage(foundNode, productCategory.title),
        description: foundNode.description || (foundNode.overview ? foundNode.overview.description : '')
      },
      products: normalizedProducts
    };

    res.json({ success: true, data: responseData });
  } catch (error) {
    console.error(`Error fetching products for subcategory "${req.params.subcategory}" in category "${req.params.categoryKey}":`, error);
    res.status(500).json({ success: false, message: 'Server error while fetching products by subcategory.' });
  }
};

/**
 * Helper function to normalize names consistently (handles both '&' and 'and')
 */
function normalizeNameForSearch(name) {
  if (!name) return '';
  return name.toLowerCase().replace(/ & /g, 'and').replace(/\s+/g, '').replace(/&/g, 'and');
}

/**
 * Helper function to recursively find a product by name in a product tree.
 * @param {Array} products - Array of product objects
 * @param {string} normalizedSearchName - The name to search for (normalized)
 * @returns {Object|null} - The found product or null
 */
function findProductRecursive(products, normalizedSearchName) {
  if (!products || !Array.isArray(products)) return null;

  for (const product of products) {
    const normalizedProductName = normalizeNameForSearch(product.name);
    if (normalizedProductName === normalizedSearchName) {
      return product;
    }

    // Search in nested products if they exist
    if (product.products && Array.isArray(product.products)) {
      const found = findProductRecursive(product.products, normalizedSearchName);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Fetches a specific product by name across all categories.
 * This endpoint searches for a product by name in all categories and subcategories.
 *
 * @route GET /api/unifiedproducts/product/:productName
 */
const getProductByName = async (req, res) => {
  try {
    const { productName } = req.params;
    const normalizedSearchName = normalizeNameForSearch(productName);

    // Fetch all documents from the UnifiedProduct collection
    const allProducts = withStaticCategories(await UnifiedProduct.find({}).lean());

    let foundProduct = null;
    let foundCategory = null;
    let foundSubcategory = null;

    // Search through all categories and their items
    for (const category of allProducts) {
      if (category.items) {
        for (const item of category.items) {
          if (item.products) {

            foundProduct = findProductRecursive(item.products, normalizedSearchName);
            if (foundProduct) {

              foundCategory = category;
              foundSubcategory = item;
              break;
            }
          }
        }
      }
      if (foundProduct) break;
    }

    if (!foundProduct) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Normalize the product data and add category/subcategory context
    const normalizedProduct = normalizeProduct(foundProduct);
    const productWithContext = {
      ...normalizedProduct,
      category: foundCategory.title,
      subcategory: foundSubcategory.name
    };

    res.json({ success: true, data: productWithContext });
  } catch (error) {
    console.error(`Error fetching product by name "${req.params.productName}":`, error);
    res.status(500).json({ success: false, message: 'Server error while fetching product by name.' });
  }
};

/**
 * Helper to safely parse JSON strings or return the original value if it's already an object.
 */
const parseJSON = (value) => {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (e) {
      return value;
    }
  }
  return value;
};

/**
 * Creates a new product and adds it to the correct category and subcategory.
 * @route POST /api/unifiedproducts
 */
const createProduct = async (req, res) => {
  try {
    const { name, category, subcategory } = req.body;
    const overview = parseJSON(req.body.overview);
    const tableSpecs = parseJSON(req.body.tableSpecs);
    const specifications = parseJSON(req.body.specifications);
    const libraryData = parseJSON(req.body.library);

    if (!name || !category || !subcategory) {
      return res.status(400).json({ success: false, message: 'Name, category, and subcategory are required.' });
    }

    const categoryDoc = await UnifiedProduct.findOne({ title: category });
    if (!categoryDoc) {
      return res.status(404).json({ success: false, message: `Category "${category}" not found.` });
    }

    // Update Category Header Image if provided
    if (req.files && req.files.headerImage && req.files.headerImage[0]) {
      categoryDoc.headerImage = prepareFilePath(req.files.headerImage[0].originalname);
    }

    const subcategoryItem = categoryDoc.items.find(item => item.name === subcategory);
    if (!subcategoryItem) {
      return res.status(404).json({ success: false, message: `Subcategory "${subcategory}" not found in "${category}".` });
    }

    // Check for duplicate product name within the same subcategory
    const productExists = subcategoryItem.products.some(p => p.name.toLowerCase() === name.toLowerCase());
    if (productExists) {
      return res.status(409).json({ success: false, message: `Product with name "${name}" already exists in this subcategory.` });
    }

    // Construct the image URL from the uploaded file
    let imageUrl = '';
    if (req.files && req.files.productImage && req.files.productImage[0]) {
      imageUrl = prepareFilePath(req.files.productImage[0].originalname);
    }

    // Process PDF uploads for library
    const library = {
      executionFiles: [],
      documents: [],
      datasheet: ''
    };

    // Note: catalogue, drawings, testReports are removed from schema
    // Only keeping datasheet, documents, executionFiles

    // Handle Datasheet (Single File)
    if (req.files && req.files.datasheet && req.files.datasheet[0]) {
      library.datasheet = prepareFilePath(req.files.datasheet[0].originalname);
    }

    // Handle Documents (Multiple Files) - Array of original filenames
    const uploadedDocuments = processPDFs(req.files, 'documents');
    if (uploadedDocuments.length > 0) {
      library.documents = uploadedDocuments;
    }

    // Handle Execution Files
    const uploadedExecutionFiles = processPDFs(req.files, 'executionFiles');
    if (uploadedExecutionFiles.length > 0) {
      library.executionFiles = uploadedExecutionFiles;
    }

    // Merge with provided library data
    if (libraryData) {
      if (libraryData.datasheet && !library.datasheet) library.datasheet = libraryData.datasheet;
      if (libraryData.documents) {
        library.documents = [...(library.documents || []), ...libraryData.documents];
      }
      if (libraryData.executionFiles) {
        library.executionFiles = [...(library.executionFiles || []), ...libraryData.executionFiles];
      }
    }

    const newProduct = {
      _id: new mongoose.Types.ObjectId(),
      name,
      imageUrl: imageUrl,
      overview: overview || {},
      tableSpecs: tableSpecs || {},
      specifications: specifications || {},
      library: library
    };

    subcategoryItem.products.push(newProduct);
    categoryDoc.markModified('items');
    await categoryDoc.save();

    res.status(201).json({ success: true, data: newProduct, message: 'Product created successfully.' });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ success: false, message: 'Server error while creating product.' });
  }
};

/**
 * Updates an existing product by its ID (partial update).
 * @route PATCH /api/unifiedproducts/:id
 */
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params; // This might be undefined if hitting PUT /
    const { name, category, subcategory, originalName } = req.body;
    const overview = parseJSON(req.body.overview);
    const tableSpecs = parseJSON(req.body.tableSpecs);
    const specifications = parseJSON(req.body.specifications);
    const libraryData = parseJSON(req.body.library);

    let categoryDoc;
    let product;
    let subcategoryItem;

    // Case 1: ID is provided and valid
    if (id && mongoose.Types.ObjectId.isValid(id)) {
      categoryDoc = await UnifiedProduct.findOne({ "items.products._id": id });
      if (categoryDoc) {
        for (const item of categoryDoc.items) {
          product = item.products.id(id);
          if (product) {
            subcategoryItem = item;
            break;
          }
        }
      }
    }

    // Case 2: No ID or ID lookup failed, try finding by Category/Subcategory/Name
    if (!product) {
      // We need a name (originalName or name) to find it
      const targetName = originalName || name;

      if (!targetName) {
        return res.status(400).json({ success: false, message: 'Product ID or Name is required for update.' });
      }

      const normalizedTargetName = normalizeNameForSearch(targetName);

      // First try: If category/subcategory provided, search in that specific location
      if (category && subcategory) {
        categoryDoc = await UnifiedProduct.findOne({ title: category });
        if (categoryDoc) {
          subcategoryItem = categoryDoc.items.find(item => item.name === subcategory);
          if (subcategoryItem) {
            // Try direct match first
            product = subcategoryItem.products.find(p => p.name.toLowerCase() === targetName.toLowerCase());
            // If not found, search recursively in nested products
            if (!product) {
              product = findProductRecursive(subcategoryItem.products, normalizedTargetName);
            }
          }
        }
      }

      // Second try: Search across ALL categories recursively if not found
      if (!product) {
        const allCategories = await UnifiedProduct.find({});
        for (const cat of allCategories) {
          if (cat.items) {
            for (const item of cat.items) {
              if (item.products) {
                product = findProductRecursive(item.products, normalizedTargetName);
                if (product) {
                  categoryDoc = cat;
                  subcategoryItem = item;
                  break;
                }
              }
            }
          }
          if (product) break;
        }
      }
    }

    if (!categoryDoc) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const oldImageUrl = product.imageUrl;

    // Update fields
    product.name = name ?? product.name;
    if (overview) product.overview = overview;
    if (tableSpecs) product.tableSpecs = tableSpecs;
    if (specifications) product.specifications = specifications;

    // If a new image is uploaded, update the imageUrl and sync legacy 'image' field
    if (req.files && req.files.productImage && req.files.productImage[0]) {
      const newImagePath = prepareFilePath(req.files.productImage[0].originalname);
      product.imageUrl = newImagePath;
      product.image = newImagePath; // Sync legacy field
    } else if (req.body.existingImageUrl) {
      // No new file uploaded — explicitly preserve the existing image URL
      // This ensures the path is not lost when Mongoose saves the Mixed subdocument
      product.imageUrl = req.body.existingImageUrl;
      product.image = req.body.existingImageUrl; // Sync legacy field
    }

    // Handle header image for the category
    if (req.files && req.files.headerImage && req.files.headerImage[0]) {
      categoryDoc.headerImage = prepareFilePath(req.files.headerImage[0].originalname);
    } else if (req.body.existingHeaderImage) {
      // Preserve existing header image
      categoryDoc.headerImage = req.body.existingHeaderImage;
    }

    // Process PDF uploads and append to existing library
    // Initialize library if it doesn't exist
    if (!product.library) {
      product.library = {
        executionFiles: [],
        documents: [],
        datasheet: ''
      };
    }

    // Note: catalogue, drawings, testReports removed from schema
    // Only process datasheet, documents, executionFiles

    // Handle Datasheet (Single File)
    if (req.files && req.files.datasheet && req.files.datasheet[0]) {
      product.library.datasheet = prepareFilePath(req.files.datasheet[0].originalname);
    }

    // Handle Documents (Multiple Files) - Array of original filenames
    const newDocuments = processPDFs(req.files, 'documents');
    if (newDocuments.length > 0) {
      product.library.documents = [...(product.library.documents || []), ...newDocuments];
    }

    // Handle Execution Files
    const newExecutionFiles = processPDFs(req.files, 'executionFiles');
    if (newExecutionFiles.length > 0) {
      product.library.executionFiles = [...(product.library.executionFiles || []), ...newExecutionFiles];
    }

    // Update library metadata from body
    if (libraryData) {
      if (libraryData.datasheet !== undefined && (!req.files || !req.files.datasheet)) {
        product.library.datasheet = libraryData.datasheet;
      }
      if (libraryData.documents !== undefined) {
        const bodyDocs = libraryData.documents || [];
        const newDocs = newDocuments.length > 0 ? newDocuments : [];
        product.library.documents = [...bodyDocs, ...newDocs];
      }
      if (libraryData.executionFiles !== undefined && newExecutionFiles.length === 0) {
        product.library.executionFiles = libraryData.executionFiles;
      }
    }

    categoryDoc.markModified('items');
    // Force Mongoose to detect changes in deeply nested Mixed subdocuments
    const itemIndex = categoryDoc.items.findIndex(item => {
      if (item.products) {
        return item.products.some(p =>
          (p._id && product._id && p._id.toString() === product._id.toString()) ||
          (p.name && product.name && p.name === product.name)
        );
      }
      return false;
    });
    if (itemIndex >= 0) {
      categoryDoc.markModified(`items.${itemIndex}.products`);
    }
    await categoryDoc.save();

    res.json({ success: true, data: product, message: 'Product updated successfully.' });
  } catch (error) {
    console.error(`Error updating product with ID "${req.params.id}":`, error);
    res.status(500).json({ success: false, message: 'Server error while updating product.' });
  }
};

/**
 * Deletes a product by its ID.
 * @route DELETE /api/unifiedproducts/:id
 */
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    let productToDelete = null;
    let categoryDoc = null;
    let isComposite = false;

    // Case 0: Check for Composite Key (composite|catId|subId|name)
    if (id.startsWith('composite|')) {
      isComposite = true;
      const parts = id.split('|');
      if (parts.length >= 4) {
        const catId = parts[1];
        const subId = parts[2];
        const prodName = parts.slice(3).join('|'); // Join back in case name has pipes (unlikely but safe)

        console.log(`Deleting via Composite Key: CatID=${catId}, SubID=${subId}, Name=${prodName}`);

        if (mongoose.Types.ObjectId.isValid(catId) && mongoose.Types.ObjectId.isValid(subId)) {
          // Targeted deletion using arrayFilters
          const result = await UnifiedProduct.updateOne(
            { _id: new mongoose.Types.ObjectId(catId) },
            { $pull: { "items.$[sub].products": { name: prodName } } },
            { arrayFilters: [{ "sub._id": new mongoose.Types.ObjectId(subId) }] }
          );

          if (result.modifiedCount > 0) {
            console.log('Product deleted successfully via composite key.');

            // IMMEDIATE VERIFICATION
            const verifyCat = await UnifiedProduct.findOne({ _id: new mongoose.Types.ObjectId(catId) });
            const stillExists = verifyCat.items.some(i => i.products.some(p => p.name === prodName));
            if (stillExists) {
              console.error('CRITICAL: Product still exists after delete (Composite)!');
            } else {
              console.log('VERIFIED: Product is gone from database (Composite).');
            }

            return res.json({ success: true, message: 'Product deleted successfully.' });
          } else {
            console.warn('Composite delete failed (modifiedCount: 0). Product might not exist or name mismatch.');
            return res.status(404).json({ success: false, message: 'Product not found or already deleted.' });
          }
        }
      }
    }

    // Case 1: ID is a valid ObjectId (Standard Deletion)
    if (!isComposite && mongoose.Types.ObjectId.isValid(id)) {
      // Try to find the category containing this product ID
      categoryDoc = await UnifiedProduct.findOne({ "items.products._id": new mongoose.Types.ObjectId(id) });
      if (categoryDoc) {
        productToDelete = { _id: new mongoose.Types.ObjectId(id) };
      }
    }

    // Case 2: ID is NOT a valid ObjectId (treat as name) OR ID lookup failed
    if (!isComposite && !categoryDoc) {
      // Search by name (case-insensitive)
      const allProducts = await UnifiedProduct.find({});

      for (const cat of allProducts) {
        if (cat.items) {
          for (const item of cat.items) {
            if (item.products) {
              const found = item.products.find(p =>
                (p.name && p.name.toLowerCase() === id.toLowerCase()) ||
                (p._id && p._id.toString() === id)
              );

              if (found) {
                categoryDoc = cat;
                productToDelete = found;
                break;
              }
            }
          }
        }
        if (categoryDoc) break;
      }
    }

    if (!isComposite && (!categoryDoc || !productToDelete)) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    if (!isComposite) {
      console.log(`Attempting to delete product: ${productToDelete.name || 'Unknown'} (ID: ${productToDelete._id}) from Category: ${categoryDoc.title}`);

      // Attempt 1: Delete by ID using updateOne to check modifiedCount
      let result = await UnifiedProduct.updateOne(
        { _id: categoryDoc._id },
        { $pull: { "items.$[].products": { _id: productToDelete._id } } }
      );

      if (result.modifiedCount === 0) {
        console.log('Delete by ID failed (modifiedCount: 0). Attempting delete by Name...');
        // Attempt 2: Delete by Name (Fallback)
        result = await UnifiedProduct.updateOne(
          { _id: categoryDoc._id },
          { $pull: { "items.$[].products": { name: productToDelete.name } } }
        );
      }

      if (result.modifiedCount === 0) {
        console.error('Failed to delete product even by name.');
        return res.status(500).json({ success: false, message: 'Failed to delete product. Database was not updated.' });
      }

      console.log('Product deleted successfully.');

      // IMMEDIATE VERIFICATION
      const verifyCat = await UnifiedProduct.findOne({ _id: categoryDoc._id });
      const stillExists = verifyCat.items.some(i => i.products.some(p => p._id.toString() === productToDelete._id.toString()));
      if (stillExists) {
        console.error('CRITICAL: Product still exists after delete (Standard)!');
      } else {
        console.log('VERIFIED: Product is gone from database (Standard).');
      }

      res.json({ success: true, message: 'Product deleted successfully.' });
    }
  } catch (error) {
    console.error(`Error deleting product with ID/Name "${req.params.id}":`, error);
    res.status(500).json({ success: false, message: 'Server error while deleting product.' });
  }
};

/**
 * Updates an existing category by its ID (partial update for description and headerImage).
 * @route PATCH /api/unifiedproducts/category/:id
 */
const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { description } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID.' });
    }

    const categoryDoc = await UnifiedProduct.findById(id);
    if (!categoryDoc) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    if (description !== undefined) {
      categoryDoc.description = description;
    }

    if (req.files && req.files.headerImage && req.files.headerImage[0]) {
      categoryDoc.headerImage = prepareFilePath(req.files.headerImage[0].originalname);
    } else if (req.body.existingHeaderImage !== undefined) {
      categoryDoc.headerImage = req.body.existingHeaderImage;
    }

    await categoryDoc.save();

    res.json({ success: true, data: categoryDoc, message: 'Category updated successfully.' });
  } catch (error) {
    console.error(`Error updating category with ID "${req.params.id}":`, error);
    res.status(500).json({ success: false, message: 'Server error while updating category.' });
  }
};

/**
 * Updates an existing subcategory by its ID (partial update for description and image).
 * @route PATCH /api/unifiedproducts/category/:categoryId/subcategory/:subcategoryId
 */
const updateSubcategory = async (req, res) => {
  try {
    const { categoryId, subcategoryId } = req.params;
    const { description } = req.body;

    if (!mongoose.Types.ObjectId.isValid(categoryId) || !mongoose.Types.ObjectId.isValid(subcategoryId)) {
      return res.status(400).json({ success: false, message: 'Invalid category or subcategory ID.' });
    }

    const categoryDoc = await UnifiedProduct.findById(categoryId);
    if (!categoryDoc) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    const subcategoryItem = categoryDoc.items.id(subcategoryId);
    if (!subcategoryItem) {
      return res.status(404).json({ success: false, message: 'Subcategory not found.' });
    }

    if (description !== undefined) {
      subcategoryItem.description = description;
    }

    if (req.files && req.files.image && req.files.image[0]) {
      subcategoryItem.image = prepareFilePath(req.files.image[0].originalname);
    } else if (req.body.existingImage !== undefined) {
      subcategoryItem.image = req.body.existingImage;
    }

    categoryDoc.markModified('items');
    await categoryDoc.save();

    res.json({ success: true, data: subcategoryItem, message: 'Subcategory updated successfully.' });
  } catch (error) {
    console.error(`Error updating subcategory with ID "${req.params.subcategoryId}":`, error);
    res.status(500).json({ success: false, message: 'Server error while updating subcategory.' });
  }
};

module.exports = {
  getUnifiedProducts,
  getUnifiedProductByCategory,
  getProductsBySubcategory,
  getProductByName,
  createProduct,
  updateProduct,
  deleteProduct,
  updateCategory,
  updateSubcategory
};
