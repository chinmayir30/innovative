/**
 * Centralized Path Configuration
 * 
 * This module provides consistent path and URL handling across the backend.
 * All file upload destinations, URL prefixes, and path helpers are defined here.
 */

const path = require('path');
const fs = require('fs');

// =============================================================================
// Directory Paths (Absolute)
// =============================================================================

/**
 * Root directory of the backend
 */
const BACKEND_DIR = path.join(__dirname, '..');

/**
 * Root directory of the frontend
 */
const FRONTEND_DIR = path.join(BACKEND_DIR, '..', 'frontend');

/**
 * Public directory for static files (PDFs, datasheets, product files)
 */
const PUBLIC_DIR = path.join(FRONTEND_DIR, 'public');

/**
 * Directory for uploaded images
 */
const UPLOADS_IMAGES_DIR = path.join(FRONTEND_DIR, 'public', 'uploads', 'images');

/**
 * Directory for uploaded PDFs
 */
const UPLOADS_PDFS_DIR = path.join(FRONTEND_DIR, 'public', 'uploads', 'pdfs');

// =============================================================================
// URL Prefixes
// =============================================================================

/**
 * URL prefix for files in the public directory
 */
const PUBLIC_URL_PREFIX = '/public';

/**
 * URL prefix for uploaded images
 */
const UPLOADS_IMAGES_URL_PREFIX = '/public/uploads/images';

/**
 * URL prefix for uploaded PDFs
 */
const UPLOADS_PDFS_URL_PREFIX = '/public/uploads/pdfs';

// =============================================================================
// File Upload Constants
// =============================================================================

/**
 * Maximum file size for images (5MB)
 */
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/**
 * Maximum file size for PDFs (10MB)
 */
const MAX_PDF_SIZE = 10 * 1024 * 1024;

/**
 * Allowed image file extensions
 */
const ALLOWED_IMAGE_TYPES = /jpeg|jpg|png|gif|webp/;

/**
 * Allowed image MIME types
 */
const ALLOWED_IMAGE_MIMETYPES = /image\/(jpeg|jpg|png|gif|webp)/;

// =============================================================================
// Content Status Constants
// =============================================================================

/**
 * Valid status values for content (blogs, newsletters)
 */
const CONTENT_STATUSES = ['draft', 'published', 'archived'];

/**
 * Valid status values for events
 */
const EVENT_STATUSES = ['upcoming', 'archived', 'cancelled'];

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Prepares a file path for use in URLs by adding the appropriate prefix.
 * 
 * @param {string} filename - The filename or path to process
 * @param {string} [prefix=PUBLIC_URL_PREFIX] - The URL prefix to use
 * @returns {string} - The path with proper URL prefix, or empty string if input is empty
 * 
 * @example
 * prepareFilePath('document.pdf') // Returns '/public/document.pdf'
 * prepareFilePath('/public/image.jpg') // Returns '/public/image.jpg' (unchanged)
 * prepareFilePath('http://example.com/file.pdf') // Returns URL unchanged
 */
function prepareFilePath(filename, prefix = PUBLIC_URL_PREFIX) {
    // Handle empty/null input
    if (!filename || (typeof filename === 'string' && filename.trim() === '')) {
        return '';
    }

    // Return external URLs as-is
    if (filename.startsWith('http://') || filename.startsWith('https://')) {
        return filename;
    }

    // If the path already starts with the prefix, return as-is
    if (filename.startsWith(prefix)) {
        return filename;
    }

    // If the path starts with prefix without leading slash, add it
    if (filename.startsWith(prefix.substring(1))) {
        return `/${filename}`;
    }

    // If path starts with a slash but different prefix, assume it's already formatted
    if (filename.startsWith('/')) {
        return filename;
    }

    // Prepend the prefix to the filename
    return `${prefix}/${filename}`;
}

/**
 * Ensures a directory exists, creating it recursively if needed.
 * 
 * @param {string} dirPath - The directory path to ensure exists
 */
function ensureDirectoryExists(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

/**
 * Normalizes a status string to lowercase and validates against allowed values.
 * 
 * @param {string} status - The status to normalize
 * @param {string[]} allowedStatuses - Array of allowed status values
 * @param {string} defaultStatus - Default value if status is invalid
 * @returns {string} - Normalized status value
 */
function normalizeStatus(status, allowedStatuses = CONTENT_STATUSES, defaultStatus = 'draft') {
    if (!status || typeof status !== 'string') {
        return defaultStatus;
    }

    const normalized = status.trim().toLowerCase();
    return allowedStatuses.includes(normalized) ? normalized : defaultStatus;
}

/**
 * Normalizes tags from various input formats to an array.
 * 
 * @param {string|string[]} tags - Tags as array or comma-separated string
 * @returns {string[]} - Normalized array of tags
 */
function normalizeTags(tags) {
    if (Array.isArray(tags)) {
        return tags.map(t => (typeof t === 'string' ? t.trim() : '')).filter(Boolean);
    }

    if (typeof tags === 'string') {
        return tags.split(',').map(t => t.trim()).filter(Boolean);
    }

    return [];
}

// =============================================================================
// Initialize Required Directories
// =============================================================================

// Ensure upload directories exist on module load
ensureDirectoryExists(PUBLIC_DIR);
ensureDirectoryExists(UPLOADS_IMAGES_DIR);
ensureDirectoryExists(UPLOADS_PDFS_DIR);

// =============================================================================
// Exports
// =============================================================================

module.exports = {
    // Directory Paths
    BACKEND_DIR,
    FRONTEND_DIR,
    PUBLIC_DIR,
    UPLOADS_IMAGES_DIR,
    UPLOADS_PDFS_DIR,

    // URL Prefixes
    PUBLIC_URL_PREFIX,
    UPLOADS_IMAGES_URL_PREFIX,
    UPLOADS_PDFS_URL_PREFIX,

    // File Upload Constants
    MAX_IMAGE_SIZE,
    MAX_PDF_SIZE,
    ALLOWED_IMAGE_TYPES,
    ALLOWED_IMAGE_MIMETYPES,

    // Status Constants
    CONTENT_STATUSES,
    EVENT_STATUSES,

    // Helper Functions
    prepareFilePath,
    ensureDirectoryExists,
    normalizeStatus,
    normalizeTags
};
