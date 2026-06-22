const express = require('express');
const router = express.Router();
const unifiedProductsController = require('../controllers/unifiedProductsController');
const { uploadProduct: productUpload } = require('../middleware/uploadMiddleware');

// Use the unified product upload middleware from uploadMiddleware

/**
 * @route   GET /api/unifiedproducts
 * @desc    Get all categories and their products in a unified structure
 * @access  Public
 */
router.get('/', unifiedProductsController.getUnifiedProducts);

/**
 * @route   GET /api/unifiedproducts/product/:productName
 * @desc    Get a specific product by name across all categories
 * @access  Public
 */
router.get('/product/:productName', unifiedProductsController.getProductByName);

/**
 * @route   GET /api/unifiedproducts/:categoryKey/subcategory/:subcategory
 * @desc    Get products by subcategory within a specific category
 * @access  Public
 */
router.get('/:categoryKey/subcategory/:subcategory', unifiedProductsController.getProductsBySubcategory);

/**
 * @route   GET /api/unifiedproducts/:categoryKey
 * @desc    Get a single category and its products by a normalized key
 * @access  Public
 */
router.get('/:categoryKey', unifiedProductsController.getUnifiedProductByCategory);

const { auth } = require('../middleware/auth');

// ... (existing GET routes remain public)

/**
 * @route   POST /api/unifiedproducts
 * @desc    Create a new product within a category/subcategory
 * @access  Private (CMS)
 * @files   productImage (single image), catalogue[], drawings[], testReports[], executionFiles[] (PDFs)
 */
router.post('/', auth, productUpload.fields([
    { name: 'productImage', maxCount: 1 },
    { name: 'headerImage', maxCount: 1 },
    { name: 'catalogue', maxCount: 10 },
    { name: 'drawings', maxCount: 10 },
    { name: 'testReports', maxCount: 10 },
    { name: 'executionFiles', maxCount: 10 },
    { name: 'datasheet', maxCount: 1 },
    { name: 'documents', maxCount: 10 }
]), unifiedProductsController.createProduct);

/**
 * @route   PATCH /api/unifiedproducts/:id
 * @desc    Update a product by its ID (partial update)
 * @access  Private (CMS)
 * @files   productImage (single image), headerImage (single image), catalogue[], drawings[], testReports[], executionFiles[] (PDFs), datasheet (PDF), documents[] (PDFs)
 */
router.patch('/:id', auth, productUpload.fields([
    { name: 'productImage', maxCount: 1 },
    { name: 'headerImage', maxCount: 1 },
    { name: 'catalogue', maxCount: 10 },
    { name: 'drawings', maxCount: 10 },
    { name: 'testReports', maxCount: 10 },
    { name: 'executionFiles', maxCount: 10 },
    { name: 'datasheet', maxCount: 1 },
    { name: 'documents', maxCount: 10 }
]), unifiedProductsController.updateProduct);

/**
 * @route   PATCH /api/unifiedproducts/category/:id
 * @desc    Update a category (e.g. description and headerImage)
 * @access  Private (CMS)
 */
router.patch('/category/:id', auth, productUpload.fields([
    { name: 'headerImage', maxCount: 1 }
]), unifiedProductsController.updateCategory);

/**
 * @route   PATCH /api/unifiedproducts/category/:categoryId/subcategory/:subcategoryId
 * @desc    Update a subcategory (e.g. description and image)
 * @access  Private (CMS)
 */
router.patch('/category/:categoryId/subcategory/:subcategoryId', auth, productUpload.fields([
    { name: 'image', maxCount: 1 }
]), unifiedProductsController.updateSubcategory);

/**
 * @route   PATCH /api/unifiedproducts
 * @desc    Update a product by name when ID is missing (partial update)
 * @access  Private (CMS)
 * @files   productImage (single image), headerImage (single image), catalogue[], drawings[], testReports[], executionFiles[] (PDFs), datasheet (PDF), documents[] (PDFs)
 */
router.patch('/', auth, productUpload.fields([
    { name: 'productImage', maxCount: 1 },
    { name: 'headerImage', maxCount: 1 },
    { name: 'catalogue', maxCount: 10 },
    { name: 'drawings', maxCount: 10 },
    { name: 'testReports', maxCount: 10 },
    { name: 'executionFiles', maxCount: 10 },
    { name: 'datasheet', maxCount: 1 },
    { name: 'documents', maxCount: 10 }
]), unifiedProductsController.updateProduct);

// Backward compatibility: PUT forwards to PATCH handler
// @deprecated Use PATCH instead
router.put('/:id', auth, productUpload.fields([
    { name: 'productImage', maxCount: 1 },
    { name: 'headerImage', maxCount: 1 },
    { name: 'catalogue', maxCount: 10 },
    { name: 'drawings', maxCount: 10 },
    { name: 'testReports', maxCount: 10 },
    { name: 'executionFiles', maxCount: 10 },
    { name: 'datasheet', maxCount: 1 },
    { name: 'documents', maxCount: 10 }
]), unifiedProductsController.updateProduct);

router.put('/', auth, productUpload.fields([
    { name: 'productImage', maxCount: 1 },
    { name: 'headerImage', maxCount: 1 },
    { name: 'catalogue', maxCount: 10 },
    { name: 'drawings', maxCount: 10 },
    { name: 'testReports', maxCount: 10 },
    { name: 'executionFiles', maxCount: 10 },
    { name: 'datasheet', maxCount: 1 },
    { name: 'documents', maxCount: 10 }
]), unifiedProductsController.updateProduct);

/**
 * @route   DELETE /api/unifiedproducts/:id
 * @desc    Delete a product by its ID
 * @access  Private (CMS)
 */
router.delete('/:id', auth, unifiedProductsController.deleteProduct);

module.exports = router;
