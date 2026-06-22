// Configuration for API endpoints
const API_CONFIG = {
    // Base URL for API calls - automatically detect environment
    BASE_URL: (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http://localhost:5000' : '',

    // API endpoints
    ENDPOINTS: {
        // CMS Endpoints
        PRODUCTS: 'api/unifiedproducts', // Managed via CMS
        CATEGORIES: 'api/unifiedproducts', // Alias for public-facing category pages
        PRODUCTS_BY_SUBCATEGORY: 'api/products/category', // Base path for /:category/subcategory/:subcategory
        UNIFIED_PRODUCTS: 'api/unifiedproducts', // For public-facing product pages
        EVENTS: 'api/events',
        BLOGS: 'api/blogs',
        NEWSLETTERS: 'api/newsletters',
        NEWSLETTER_SUBSCRIBE: 'api/newsletter/subscribe',
        TESTIMONIALS: 'api/testimonials',
        STATS: 'api/stats',
        CHATBOT: 'api/chatbot/message',
        CONTACT: 'api/contact'
    }
};

// Helper function to get full API URL
function getApiUrl(endpoint) {
    if (typeof API_CONFIG === 'undefined') {
        throw new Error('API_CONFIG is not defined');
    }

    // If BASE_URL is empty (production), use relative URL
    if (!API_CONFIG.BASE_URL || API_CONFIG.BASE_URL === '') {
        return '/' + endpoint.replace(/^\//, '');
    }

    // Use the original regex to avoid invalid character error
    return (API_CONFIG.BASE_URL + '/' + endpoint).replace(/([^:]\/)\/+/g, '$1');
}

// Helper function to get auth headers
function getAuthHeaders() {
    const token = localStorage.getItem('token');
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { API_CONFIG, getApiUrl, getAuthHeaders };
}
// Make globals available
window.getApiUrl = getApiUrl;
window.getAuthHeaders = getAuthHeaders;

// Text normalization for spelling fixes
function normalizeText(text) {
    if (!text || typeof text !== 'string') return text;

    const corrections = {
        'Non-linear': 'Non-linear',
        'Non linear': 'Non-linear',
        'Electrics Discharge': 'Electric Discharge',
        'Thermo-acoustic': 'Thermoacoustic',
        'Thermo-mechanics': 'Thermomechanics',
        'electro-osmosis': 'Electroosmosis',
        'electro-phoretic': 'Electrophoretic',
        'rare-field': 'Rarefied',
        'Sub-surface': 'Subsurface',
        'unsaturated': 'Unsaturated',
        'Un-saturated': 'Unsaturated',
        'multi-phase': 'Multiphase',
        'Multi-phase': 'Multiphase',
        'coefficient': 'Coefficient',
        'Co-efficient': 'Coefficient',
        'out-gassing': 'Outgassing',
        'Out-gassing': 'Outgassing',
        'Structural mechnaics': 'Structural Mechanics',
        'Product specification': 'Product Technical Specification',
        'Technical specification': 'Product Technical Specification'
    };

    let normalized = text.trim();
    
    // Apply manual corrections first
    Object.keys(corrections).forEach(key => {
        const regex = new RegExp(`\\b${key}\\b`, 'gi'); 
        normalized = normalized.replace(regex, corrections[key]);
    });

    // Smart capitalization: capitalize each word but preserve acronyms (EMI, EMC, RF, etc.)
    return normalized.split(/\s+/).map(word => {
        // If word contains a slash (like EMI/EMC)
        if (word.includes('/')) {
            return word.split('/').map(part => {
                // If the part is already all-caps, preserve it
                if (part.length > 1 && part === part.toUpperCase()) return part;
                // Otherwise capitalize first letter
                return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
            }).join('/');
        }

        // If word contains a hyphen (and isn't just a dash)
        if (word.includes('-') && word.length > 1) {
            return word.split('-').map(part => {
                if (!part) return '';
                if (part === part.toUpperCase()) return part;
                return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
            }).join('-');
        }

        // If the word is already all-caps (like EMI, RF, LLC), preserve it
        if (word.length > 1 && word === word.toUpperCase()) return word;

        // Default: Capitalize first letter, lowercase the rest
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    }).join(' ');
}

// Make available globally
window.normalizeText = normalizeText; 