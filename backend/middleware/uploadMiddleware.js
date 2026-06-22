/**
 * Unified Upload Middleware
 * 
 * Provides consistent file upload handling for images and PDFs.
 * All configurations use the centralized paths from config/paths.js.
 */

const multer = require('multer');
const path = require('path');
const {
  UPLOADS_IMAGES_DIR,
  PUBLIC_DIR,
  MAX_IMAGE_SIZE,
  MAX_PDF_SIZE,
  ALLOWED_IMAGE_TYPES
} = require('../config/paths');

// =============================================================================
// Storage Configurations
// =============================================================================

/**
 * Storage for image uploads (with unique filenames)
 */
const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_IMAGES_DIR);
  },
  filename: (req, file, cb) => {
    // Create a unique filename to prevent overwriting
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

/**
 * Storage for PDF/document uploads (preserves original filename)
 */
const documentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, PUBLIC_DIR);
  },
  filename: (req, file, cb) => {
    // Use original filename for documents
    cb(null, file.originalname);
  }
});

/**
 * Combined storage for product uploads (images and PDFs to same directory)
 */
const productStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, PUBLIC_DIR);
  },
  filename: (req, file, cb) => {
    // Use original filename for all product files
    cb(null, file.originalname);
  }
});

// =============================================================================
// File Filters
// =============================================================================

/**
 * Filter for image files only
 */
const imageFilter = (req, file, cb) => {
  const extname = ALLOWED_IMAGE_TYPES.test(path.extname(file.originalname).toLowerCase());
  const mimetype = file.mimetype.startsWith('image/');

  if (mimetype && extname) {
    return cb(null, true);
  }
  cb(new Error('Only image files are allowed (jpeg, jpg, png, gif, webp)'));
};

/**
 * Filter for PDF files only
 */
const pdfFilter = (req, file, cb) => {
  const extname = path.extname(file.originalname).toLowerCase() === '.pdf';
  const mimetype = file.mimetype === 'application/pdf';

  if (mimetype && extname) {
    return cb(null, true);
  }
  cb(new Error('Only PDF files are allowed'));
};

/**
 * Filter for both images and PDFs (for product uploads)
 */
const productFilter = (req, file, cb) => {
  // Check if it's an image
  if (file.mimetype.startsWith('image/')) {
    const extname = ALLOWED_IMAGE_TYPES.test(path.extname(file.originalname).toLowerCase());
    if (extname) {
      return cb(null, true);
    }
  }

  // Check if it's a PDF
  if (file.mimetype === 'application/pdf') {
    return cb(null, true);
  }

  cb(new Error('Only images (jpeg, jpg, png, gif, webp) and PDF files are allowed'));
};

// =============================================================================
// Multer Instances
// =============================================================================

/**
 * Image upload handler (for blogs, events - unique filenames)
 */
const uploadImage = multer({
  storage: imageStorage,
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: imageFilter
});

/**
 * PDF upload handler (preserves original filename)
 */
const uploadPDF = multer({
  storage: documentStorage,
  limits: { fileSize: MAX_PDF_SIZE },
  fileFilter: pdfFilter
});

/**
 * Product upload handler (images and PDFs, preserves original filename)
 */
const uploadProduct = multer({
  storage: productStorage,
  limits: { fileSize: MAX_PDF_SIZE }, // Use larger limit to accommodate both
  fileFilter: productFilter
});

// =============================================================================
// Exports
// =============================================================================

// Default export for backward compatibility (image upload)
module.exports = uploadImage;

// Named exports for specific use cases
module.exports.uploadImage = uploadImage;
module.exports.uploadPDF = uploadPDF;
module.exports.uploadProduct = uploadProduct;