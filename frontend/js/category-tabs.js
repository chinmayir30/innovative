// Helper function to escape HTML
function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Global variables
let allProducts = [];
let currentCategory = null;

// Category hero descriptions (shown when API description is empty)
const CATEGORY_DESCRIPTIONS = {
    'rf and microwave': 'Provides high-performance RF and microwave components and integrated solutions for radar, communication, and electronic warfare systems. Supports design, selection, and deployment of mission-critical subsystems, ensuring reliability and performance in demanding defense and aerospace applications.',
    'test and measurement': 'Provides advanced EMI/EMC testing, environmental validation, sensing & control, and robotics solutions for defense, EV, aerospace, and electronics applications.',
    'software': 'Provides advanced simulation software, real-time simulation platforms, and HIL systems for design, validation, and optimization of complex electronic and embedded systems.',
    'specialty material business unit': 'Provides advanced composite materials, high-performance foam cores, carbon fiber solutions, prepregs, and thermal/acoustic insulation for aerospace, defense, and industrial applications.'
};

function normalizeCategoryTitle(title) {
    return (title || '').toLowerCase().replace(/\s*&\s*/g, ' and ').replace(/\s+/g, ' ').trim();
}

function getCategoryDescription(title, apiDescription) {
    const fromMap = CATEGORY_DESCRIPTIONS[normalizeCategoryTitle(title)];
    if (fromMap) return fromMap;
    return (apiDescription && apiDescription.trim()) ? apiDescription.trim() : '';
}

// Get references to the containers
const tabsContainer = document.querySelector('.category-tabs');
const productsGrid = document.querySelector('.products-grid');
const searchInput = document.getElementById('searchInput');
const searchIcon = document.getElementById('searchIcon');

// Function to render tabs
function renderTabs(data) {
    if (!tabsContainer) return;

    tabsContainer.innerHTML = '';
    
    const desiredOrder = ["RF and Microwave", "RF & Microwave", "Specialty Material Business Unit", "Test and Measurement", "Software"];
    let categoriesArray = Object.entries(data);
    categoriesArray.sort((a, b) => {
        const indexA = desiredOrder.indexOf(a[1].title);
        const indexB = desiredOrder.indexOf(b[1].title);
        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return 0;
    });

    categoriesArray.forEach(([key, value], idx) => {
        const tab = document.createElement('button');
        tab.textContent = value.title;
        tab.className = 'category-tab';
        tab.dataset.key = key;
        tab.onclick = () => {
            currentCategory = key;
            renderProducts(key, data);
            // Clear search when switching categories
            if (searchInput) searchInput.value = '';
            // Dispatch categoryChanged event for hero section
            dispatchCategoryChanged(value);
        };
        if (idx === 0) {
            tab.classList.add('active');
            currentCategory = key;
        }
        tabsContainer.appendChild(tab);
    });
}

// Dispatch custom event for hero section update
function dispatchCategoryChanged(categoryData) {
    // Prepend 'public/' to headerImage if it's just a filename
    let headerImageSrc = '';
    if (categoryData.headerImage) {
        headerImageSrc = categoryData.headerImage.startsWith('http') || categoryData.headerImage.startsWith('/')
            ? categoryData.headerImage
            : `/public/${categoryData.headerImage}`;
    }

    const event = new CustomEvent('categoryChanged', {
        detail: {
            name: categoryData.title,
            image: headerImageSrc,
            description: getCategoryDescription(categoryData.title, categoryData.description)
        }
    });
    document.dispatchEvent(event);
}

// Function to render products for a selected category
function renderProducts(selectedKey, data) {
    // Remove active class from all tabs
    document.querySelectorAll('.category-tab').forEach(tab => tab.classList.remove('active'));

    // Add active class to the clicked tab
    const activeTab = document.querySelector(`.category-tab[data-key="${selectedKey}"]`);
    if (activeTab) activeTab.classList.add('active');

    // Render products
    const category = data[selectedKey];
    if (!productsGrid) return;

    // Store all products for search functionality
    allProducts = category.items || [];

    displayProducts(allProducts);
}

// Function to display products (used by both renderProducts and search)
function displayProducts(products) {
    if (!productsGrid) return;

    let productsHTML = '';

    if (products && products.length > 0) {
        productsHTML = products.map((item, index) => {
            // Construct the image path: prepend /public/ if not already a full path
            // Fallback: use first product's image if subcategory image is missing
            const itemImage = item.image || (item.products && item.products.length > 0 ? (item.products[0].imageUrl || item.products[0].image) : null);
            const imageSrc = itemImage ? (itemImage.startsWith('/') ? itemImage : '/public/' + itemImage) : '/public/placeholder-product.png';
            const safeName = escapeHtml(item.name);
            return `
      <div class="product-item" onclick="viewProduct('${safeName.replace(/'/g, "\\'")}', ${index})">
        <img src="${imageSrc}"
             alt="${safeName}"
             class="product-thumbnail"
             onerror="this.src='/public/placeholder-product.png'">
        <h3>${safeName}</h3>
      </div>
    `;
        }).join('');
    } else {
        productsHTML = `
      <div class="no-products" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: #666;">
        <p>No products found.</p>
        <p>Try adjusting your search terms or browse different categories.</p>
      </div>
    `;
    }

    productsGrid.innerHTML = productsHTML;
}

// Function to handle product view
function viewProduct(productName) {
    // Find the selected product from allProducts by name
    const selectedProduct = allProducts.find(product => product.name === productName);

    if (selectedProduct) {
        // Get the category title from the currently selected category's data
        // Add null check for currentCategory
        if (!currentCategory || !window.currentApiData || !window.currentApiData[currentCategory]) {
            console.error('Category data not available');
            return;
        }
        const categoryTitle = window.currentApiData[currentCategory].title;

        // Redirect to subcategory.html with product parameters
        const params = new URLSearchParams({
            category: categoryTitle, // Main category (e.g., "RF and Microwave")
            productName: selectedProduct.name // Subcategory (e.g., "Switches")
        });
        window.location.href = `/subcategory.html?${params.toString()}`;
    } else {
        console.error('Product not found:', productName);
    }
}

// Search functionality
function setupSearch() {
    if (!searchInput) return;

    // Search on input change
    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase().trim();
        performSearch(searchTerm);
    });

    // Search on icon click
    if (searchIcon) {
        searchIcon.addEventListener('click', () => {
            const searchTerm = searchInput.value.toLowerCase().trim();
            performSearch(searchTerm);
        });
    }

    // Search on Enter key
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const searchTerm = searchInput.value.toLowerCase().trim();
            performSearch(searchTerm);
        }
    });
}

// Perform search function
function performSearch(searchTerm) {
    if (!searchTerm) {
        // If search is empty, show all products in current category
        displayProducts(allProducts);
        return;
    }

    const filteredProducts = allProducts.filter(item => {
        const name = item.name.toLowerCase();
        const subproducts = (item.subproducts || []).join(' ').toLowerCase();

        return name.includes(searchTerm) || subproducts.includes(searchTerm);
    });

    displayProducts(filteredProducts);
}

// Initialize the application
let currentApiData = {}; // Make API data globally accessible for viewProduct
function initializeApp() {
    // Show loading state
    if (productsGrid) {
        productsGrid.innerHTML = `
      <div class="loading" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: #666;">
        <p>Loading products...</p>
      </div>
    `;
    }

    // Fetch data from API
    fetch(getApiUrl(API_CONFIG.ENDPOINTS.CATEGORIES))
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(apiResponse => {
            console.log('API Data received:', apiResponse);

            // Handle the API response structure
            window.currentApiData = apiResponse.data || {};

            renderTabs(window.currentApiData);

            // Check for category in URL
            const urlParams = new URLSearchParams(window.location.search);
            const categoryParam = urlParams.get('category');

            let initialCategoryKey = null;

            if (categoryParam) {
                // Find key that matches the title
                const foundKey = Object.keys(window.currentApiData).find(key =>
                    window.currentApiData[key].title === categoryParam
                );
                if (foundKey) {
                    initialCategoryKey = foundKey;
                }
            }

            if (!initialCategoryKey && Object.keys(window.currentApiData).length > 0) {
                const desiredOrder = ["RF and Microwave", "RF & Microwave", "Specialty Material Business Unit", "Test and Measurement", "Software"];
                const sortedKeys = Object.keys(window.currentApiData).sort((a, b) => {
                    const titleA = window.currentApiData[a].title;
                    const titleB = window.currentApiData[b].title;
                    const indexA = desiredOrder.indexOf(titleA);
                    const indexB = desiredOrder.indexOf(titleB);
                    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
                    if (indexA !== -1) return -1;
                    if (indexB !== -1) return 1;
                    return 0;
                });
                initialCategoryKey = sortedKeys[0];
            }

            if (initialCategoryKey && Object.keys(window.currentApiData).length > 0) {
                renderProducts(initialCategoryKey, window.currentApiData);
                dispatchCategoryChanged(window.currentApiData[initialCategoryKey]);
            }
            setupSearch();
        })
        .catch(error => {
            console.error('Error fetching categories:', error);
            if (productsGrid) {
                productsGrid.innerHTML = `
          <div class="error-message" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: #d32f2f;">
            <p style="color: red; margin-bottom: 10px;">Failed to load categories. Please try again later.</p>
            <p style="font-size: 0.9em; color: #666;">Error: ${error.message}</p>
            <p style="font-size: 0.9em; color: #666;">Make sure the backend server is running.</p>
            <button onclick="location.reload()" style="margin-top: 15px; padding: 10px 20px; background: #f33434; color: white; border: none; border-radius: 5px; cursor: pointer;">
              Retry
            </button>
          </div>
        `;
            }
        });
}

// Start the application when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}
