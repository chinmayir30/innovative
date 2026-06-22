// CMS Application JavaScript
class CMS {

    constructor() {
        this.currentSection = 'dashboard';
        this.currentContentType = null;
        this.editingItem = null;
        this.apiBaseUrl = getApiUrl('api');


        // Rate Limiting & Caching State
        this.cache = {
            data: {},
            lastFetch: {},
            ttl: 30000 // 30 seconds cache duration
        };

        // Pagination State
        this.pagination = {
            currentPage: 1,
            itemsPerPage: 10
        };

        // Filter State
        this.filters = {
            searchQuery: '',
            category: '',
            status: ''
        };

        this.searchDebounceTimer = null;

        this.init();
    }

    // Valid sections for navigation validation
    static VALID_SECTIONS = ['dashboard', 'products', 'categories', 'events', 'blogs', 'newsletters', 'testimonials'];

    isEditing() {
        return !!this.editingItem;
    }

    /**
     * Gets the product ID from a product name or ID.
     * If the input looks like a MongoDB ObjectId, returns it as-is.
     * Otherwise, tries to find the product in cache and return its _id.
     * @param {string} productNameOrId - The product name or ID to look up
     * @returns {string} - The product ID or the original input
     */
    getProductId(productNameOrId) {
        // If it looks like a MongoDB ObjectId (24 hex characters), return as-is
        if (/^[a-f\d]{24}$/i.test(productNameOrId)) {
            return productNameOrId;
        }

        // Try to find product in cache and return its _id
        if (this.cache?.data?.product) {
            const product = this.cache.data.product.find(p =>
                p.name === productNameOrId ||
                p._id === productNameOrId ||
                p.identifier === productNameOrId
            );
            if (product?._id) {
                return product._id;
            }
        }

        return productNameOrId;
    }

    async handleApiResponse(response, operation = 'save') {
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server error (${response.status}): ${errorText}`);
        }

        const result = await response.json();
        if (!result.success) {
            throw new Error(result.message || `Failed to ${operation} content`);
        }
        return result;
    }

    init() {
        this.bindEvents();
        // Load dashboard by default
        this.navigateToSection('dashboard');
    }

    bindEvents() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                this.navigateToSection(e.target.closest('.nav-link').dataset.section);
            });
        });

        // Create button
        document.getElementById('create-btn').addEventListener('click', () => {
            this.showCreateModal();
        });

        // Modal events
        document.getElementById('modal-close').addEventListener('click', () => {
            this.hideModal();
        });

        document.getElementById('modal-cancel').addEventListener('click', () => {
            this.hideModal();
        });

        // Ensure Save button triggers form submit
        const modalSaveBtn = document.getElementById('modal-save');
        // Ensure it doesn't trigger native submit if inside a form
        if (modalSaveBtn && modalSaveBtn.getAttribute('type') !== 'button') {
            modalSaveBtn.setAttribute('type', 'button');
        }
        modalSaveBtn.addEventListener('click', () => {
            document.getElementById('content-form').requestSubmit();
        });

        // Delete modal events
        document.getElementById('delete-modal-close').addEventListener('click', () => {
            this.hideDeleteModal();
        });

        document.getElementById('delete-cancel').addEventListener('click', () => {
            this.hideDeleteModal();
        });

        document.getElementById('delete-confirm').addEventListener('click', () => {
            this.confirmDelete();
        });

        // Search and Filter Events
        this.bindSearchEvents();
    } // End of bindEvents

    bindSearchEvents() {
        ['products', 'events', 'blogs', 'newsletters', 'testimonials'].forEach(section => {
            const searchInput = document.getElementById(`${section}-search`);
            if (searchInput) {
                searchInput.addEventListener('input', (e) => {
                    this.handleSearch(e.target.value, section);
                });
            }

            const categoryFilter = document.getElementById(`${section}-category-filter`);
            if (categoryFilter) {
                categoryFilter.addEventListener('change', (e) => {
                    this.handleCategoryFilter(e.target.value, section);
                });
            }

            // Status filter can be added similarly if needed
        });
    }

    // Dynamically populate category dropdown from fetched data
    populateCategoryFilter(section) {
        const categoryFilter = document.getElementById(`${section}-category-filter`);
        if (!categoryFilter || !this.rawProductData) return;

        // Clear existing options except "All Categories"
        categoryFilter.innerHTML = '<option value="">All Categories</option>';

        // Add categories from rawProductData
        Object.values(this.rawProductData).forEach(category => {
            if (category.title) {
                const option = document.createElement('option');
                option.value = category.title;
                option.textContent = category.title;
                categoryFilter.appendChild(option);
            }
        });
    }

    loadDashboard() {
        // Fetch counts and update UI
        const token = localStorage.getItem('token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        fetch(getApiUrl('api/stats'), { headers })
            .then(res => res.json())
            .then(result => {
                if (result && result.success) {
                    this.updateDashboardStats(result.data || {});
                }
            })
            .catch(err => console.error('Failed to load dashboard stats:', err));
    }

    navigateToSection(section) {
        // Validate section parameter against known valid sections
        if (!CMS.VALID_SECTIONS.includes(section)) {
            console.error(`Invalid section: "${section}". Valid sections: ${CMS.VALID_SECTIONS.join(', ')}`);
            return;
        }

        // Update navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });

        const navElement = document.querySelector(`[data-section="${section}"]`);
        if (navElement) {
            navElement.classList.add('active');
        } else {
            console.error(`Navigation element for section "${section}" not found in DOM`);
            return;
        }

        // Update content sections
        document.querySelectorAll('.content-section').forEach(sectionEl => {
            sectionEl.classList.remove('active');
        });

        const contentElement = document.getElementById(section);
        if (contentElement) {
            contentElement.classList.add('active');
        } else {
            console.error(`Content element for section "${section}" not found`);
            return;
        }

        // Update header
        this.updateHeader(section);

        // Load content
        this.currentSection = section;

        // Reset State on Navigation
        this.pagination.currentPage = 1;
        this.filters.searchQuery = '';
        this.filters.category = '';
        this.filters.status = '';

        // Reset UI inputs
        const searchInput = document.getElementById(`${section}-search`);
        if (searchInput) searchInput.value = '';
        const categoryFilter = document.getElementById(`${section}-category-filter`);
        if (categoryFilter) categoryFilter.value = '';
        const statusFilter = document.getElementById(`${section}-status-filter`);
        if (statusFilter) statusFilter.value = '';

        this.loadSectionContent(section);
    }

    updateHeader(section) {
        const titles = {
            dashboard: 'Dashboard',
            categories: 'Categories',
            products: 'Products',
            events: 'Events',
            blogs: 'Blogs',
            newsletters: 'Newsletters',
            testimonials: 'Testimonials'
        };

        const descriptions = {
            dashboard: 'Welcome to your content management system',
            categories: 'Manage categories and subcategories',
            products: 'Manage your product catalog',
            events: 'Organize and schedule events',
            blogs: 'Create and edit blog posts',
            newsletters: 'Design newsletter issues',
            testimonials: 'Manage client testimonials'
        };

        document.getElementById('page-title').textContent = titles[section];
        document.getElementById('page-description').textContent = descriptions[section];

        // Show/hide create button
        const createBtn = document.getElementById('create-btn');
        if (section === 'dashboard' || section === 'categories') {
            createBtn.style.display = 'none';
        } else {
            createBtn.style.display = 'flex';
            this.currentContentType = section.slice(0, -1);
        }
    }

    async loadSectionContent(section) {
        if (section === 'dashboard') {
            this.loadDashboard();
            return;
        }

        let contentType = section.slice(0, -1); // Remove 's' from end
        if (section === 'categories') {
            contentType = 'category';
        }
        const listElement = document.getElementById(`${section}-list`);

        try {
            listElement.innerHTML = '<div class="loading">Loading...</div>';

            const content = await this.fetchContent(contentType);

            // Populate category filter after fetching products (to get rawProductData)
            if (section === 'products') {
                this.populateCategoryFilter('products');
            }

            this.renderContentList(content, section);

            // Fetch event registrations if section is events
            if (section === 'events') {
                const registrations = await this.fetchEventRegistrations();
                console.log('Event Registrations:', registrations);
                // (Instructed: just log for now, UI to be added later)
            }
        } catch (error) {
            console.error(`Error loading ${section}:`, error);
            listElement.innerHTML = '<div class="error">Failed to load content</div>';
        }
    }

    // Updated renderContentList with Pagination and Filtering
    renderContentList(content, section) {
        const listElement = document.getElementById(`${section}-list`);
        if (!listElement) return;

        // Apply Filtering (Search & Category)
        const filteredContent = this.getFilteredContent(content, section);

        if (!filteredContent || filteredContent.length === 0) {
            listElement.innerHTML = `<div class="empty-state">No items found matching your criteria.</div>`;
            this.renderPaginationControls(0, section); // Clear pagination
            return;
        }

        // Apply Pagination
        const startIndex = (this.pagination.currentPage - 1) * this.pagination.itemsPerPage;
        const endIndex = startIndex + this.pagination.itemsPerPage;
        const paginatedContent = filteredContent.slice(startIndex, endIndex);

        let htmlContent = '';

        if (section === 'events') {
            htmlContent = paginatedContent.map(eventItem => `
            <div class="content-item">
                <div class="content-info">
                    <div class="content-title">${eventItem.title || 'Untitled'}</div>
                    <div class="content-meta">
                        <span>${eventItem.location || ''}</span>
                        <span>${eventItem.date ? new Date(eventItem.date).toISOString().split('T')[0] : ''}</span>
                        <span class="content-status">${eventItem.status || ''}</span>
                    </div>
                </div>
                <div class="content-actions-btns">
                    <a class="btn btn-sm btn-info" href="/html/event-registrations.html?event_title=${encodeURIComponent(eventItem.title || '')}">
                        <i class="fas fa-users"></i> View Registration
                    </a>
                    <button class="btn btn-sm btn-secondary" onclick="cms.editContent('${eventItem._id || eventItem.name || ''}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="cms.deleteContent('${eventItem._id || eventItem.name || ''}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
            `).join('');
        } else if (section === 'categories') {
            htmlContent = paginatedContent.map(item => {
                const isCat = item.type === 'category';
                const badge = isCat ? '<span class="content-status" style="background:#007bff;color:white;">Category</span>' : '<span class="content-status" style="background:#17a2b8;color:white;">Subcategory</span>';
                const parentText = isCat ? '' : `Parent: ${item.categoryTitle}`;
                
                // Set edit button action depending on type
                const editAction = isCat ? `cms.editCategory('${item._id}')` : `cms.editSubcategory('${item.categoryId}', '${item._id}')`;
                
                return `
                <div class="content-item">
                    <div class="content-info">
                        <div class="content-title">${item.title} ${badge}</div>
                        <div class="content-meta">
                            <span>${parentText}</span>
                        </div>
                    </div>
                    <div class="content-actions-btns">
                        <button class="btn btn-sm btn-secondary" onclick="${editAction}">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                    </div>
                </div>
                `;
            }).join('');
        } else {
            // Default rendering (Products, Blogs, etc.)
            htmlContent = paginatedContent.map(item => {
                let editBtn;
                let deleteId = item._id || '';

                if (section === 'products') {
                    const productId = item._id || item.name || '';
                    if (item._id) deleteId = item._id;
                    else if (item.categoryId && item.subcategoryId && item.name) deleteId = `composite|${item.categoryId}|${item.subcategoryId}|${item.name}`;
                    else deleteId = item.name || '';

                    editBtn = `<button class="btn btn-sm btn-secondary" onclick="cms.editProduct('${productId}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>`;
                } else {
                    editBtn = `<button class="btn btn-sm btn-secondary" onclick="cms.editContent('${item._id || ''}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>`;
                }

                const title = item.title || item.subject || item.name || 'Untitled';
                const meta1 = item.author || (item.sentBy && (item.sentBy.name || item.sentBy.email)) || item.category || '';
                const date = item.createdAt ? new Date(item.createdAt).toISOString().split('T')[0] : '';
                const status = item.status || '';

                return `
                <div class="content-item">
                    <div class="content-info">
                        <div class="content-title">${title}</div>
                        <div class="content-meta">
                            <span>${meta1}</span>
                            <span>${date}</span>
                            <span class="content-status">${status}</span>
                        </div>
                    </div>
                    <div class="content-actions-btns">
                        ${editBtn}
                        <button class="btn btn-sm btn-danger" onclick="cms.deleteContent('${deleteId}')">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </div>
                `;
            }).join('');
        }

        listElement.innerHTML = htmlContent;
        this.renderPaginationControls(filteredContent.length, section);
    }


    addDynamicItem(containerId, type, value = {}) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const index = container.children.length;
        const itemDiv = document.createElement('div');
        itemDiv.className = 'dynamic-item';
        itemDiv.style.marginBottom = '10px';
        itemDiv.style.padding = '10px';
        itemDiv.style.border = '1px solid #eee';
        itemDiv.style.borderRadius = '4px';
        itemDiv.style.display = 'flex';
        itemDiv.style.gap = '10px';
        itemDiv.style.alignItems = 'center';

        let fieldsHTML = '';
        if (type === 'electrical') {
            fieldsHTML = `
                <input type="text" class="form-input" placeholder="Parameter" name="electrical_param_${index}" value="${value.parameter || ''}" style="flex:1">
                <input type="text" class="form-input" placeholder="Specification" name="electrical_spec_${index}" value="${value.specification || ''}" style="flex:1">
            `;
        } else if (type === 'mechanical') {
            fieldsHTML = `
                <input type="text" class="form-input" placeholder="Item" name="mechanical_item_${index}" value="${value.item || ''}" style="flex:1">
                <input type="text" class="form-input" placeholder="Body" name="mechanical_body_${index}" value="${value.body || ''}" style="flex:1">
            `;
        } else if (type === 'document') {
            fieldsHTML = `
                <input type="text" class="form-input" placeholder="Document URL/Path" name="document_path_${index}" value="${value || ''}" style="flex:1">
            `;
        }

        itemDiv.innerHTML = `
            ${fieldsHTML}
            <button type="button" class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">
                <i class="fas fa-trash"></i>
            </button>
        `;
        container.appendChild(itemDiv);
    }

    generateForm() {
        const form = document.getElementById('content-form');
        const contentType = this.currentContentType;

        // Helper for image input and preview
        const imageInputHTML = `
            <div class="form-group">
                <label class="form-label" for="imageUpload">Upload Image</label>
                <input type="file" class="form-input" id="imageUpload" name="imageUpload" accept="image/*">
                <div id="image-preview-container" style="margin-top:8px;"></div>
            </div>
        `;

        if (contentType === 'event') {
            form.innerHTML = `
                <div class="form-group">
                    <label class="form-label" for="title">Event Title *</label>
                    <input type="text" class="form-input" id="title" name="title" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="date">Event Date *</label>
                    <input type="date" class="form-input" id="date" name="date" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="time">Event Time</label>
                    <input type="time" class="form-input" id="time" name="time">
                </div>
                <div class="form-group">
                    <label class="form-label" for="location">Location/Link</label>
                    <input type="text" class="form-input" id="location" name="location">
                </div>
                <div class="form-group">
                    <label class="form-label" for="body">Event Description *</label>
                    <textarea class="form-input form-textarea" id="body" name="body" rows="6" required></textarea>
                </div>
                ${imageInputHTML}
                <div class="form-group">
                    <label class="form-label" for="status">Status *</label>
                    <select class="form-input form-select" id="status" name="status" required>
                        <option value="upcoming">Upcoming</option>
                        <option value="archived">Archived</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
            `;
        } else if (contentType === 'blog') {
            form.innerHTML = `
                <div class="form-group">
                    <label class="form-label" for="title">Blog Title *</label>
                    <input type="text" class="form-input" id="title" name="title" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="date">Publish Date *</label>
                    <input type="date" class="form-input" id="date" name="date" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="author">Author *</label>
                    <input type="text" class="form-input" id="author" name="author" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="body">Content *</label>
                    <textarea class="form-input form-textarea" id="body" name="body" rows="8" required></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label" for="excerpt">Excerpt</label>
                    <textarea class="form-input form-textarea" id="excerpt" name="excerpt" rows="3" placeholder="Brief summary of the blog post"></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label" for="tags">Tags (comma-separated)</label>
                    <input type="text" class="form-input" id="tags" name="tags" placeholder="tag1, tag2, tag3">
                </div>
                ${imageInputHTML}
                <div class="form-group">
                    <label class="form-label" for="metaTitle">Meta Title</label>
                    <input type="text" class="form-input" id="metaTitle" name="metaTitle">
                </div>
                <div class="form-group">
                    <label class="form-label" for="metaDescription">Meta Description</label>
                    <textarea class="form-input form-textarea" id="metaDescription" name="metaDescription" rows="3"></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label" for="status">Status *</label>
                    <select class="form-input form-select" id="status" name="status" required>
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                    </select>
                </div>
            `;
        } else if (contentType === 'newsletter') {
            form.innerHTML = `
                <div class="form-group">
                    <label class="form-label" for="subject">Subject *</label>
                    <input type="text" class="form-input" id="subject" name="subject" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="htmlBody">HTML Body *</label>
                    <textarea class="form-input form-textarea" id="htmlBody" name="htmlBody" rows="10" placeholder="<h1>Title</h1>..." required></textarea>
                </div>
                ${imageInputHTML}
                <div class="form-group">
                    <label class="form-label" for="status">Status *</label>
                    <select class="form-input form-select" id="status" name="status" required>
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Audience</label>
                    <input type="text" class="form-input" value="All subscribers" disabled>
                </div>
            `;
        } else if (contentType === 'testimonial') {
            form.innerHTML = `
                <div class="form-group">
                    <label class="form-label" for="name">Client Name *</label>
                    <input type="text" class="form-input" id="name" name="name" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="title">Client Title/Designation</label>
                    <input type="text" class="form-input" id="title" name="title" placeholder="e.g., Senior Technology Lead">
                </div>
                <div class="form-group">
                    <label class="form-label" for="text">Testimonial Text *</label>
                    <textarea class="form-input form-textarea" id="text" name="text" rows="5" required></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label" for="rating">Rating (1-5) *</label>
                    <input type="number" class="form-input" id="rating" name="rating" min="1" max="5" required>
                </div>
                ${imageInputHTML}
                <div class="form-group">
                    <label class="form-label" for="status">Status *</label>
                    <select class="form-input form-select" id="status" name="status" required>
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                    </select>
                </div>
            `;
        } else {
            form.innerHTML = '<div class="error">Unknown content type</div>';
        }
        // Always rebind submit event after innerHTML
        form.onsubmit = (e) => {
            e.preventDefault();
            this.saveContent();
        };

        // Image upload logic (preview and store file)
        const imageInput = document.getElementById('imageUpload');
        const previewContainer = document.getElementById('image-preview-container');
        this.selectedImageFile = null;
        if (imageInput) {
            imageInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                this.selectedImageFile = file || null;
                previewContainer.innerHTML = '';
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                        previewContainer.innerHTML = `<img src="${evt.target.result}" alt="Preview" style="max-width:100%;max-height:120px;">`;
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        // Bind blog autofill button when rendering blog form
        if (contentType === 'blog') {
            // No sample autofill or create buttons
        }

        // Newsletter-specific dynamic behavior
        if (contentType === 'newsletter') {
            const audienceEl = document.getElementById('audience');
            const recipientsGroupEl = document.getElementById('recipients-group');
            const recipientsEl = document.getElementById('recipients');
            if (audienceEl && recipientsGroupEl && recipientsEl) {
                const updateRecipientsVisibility = () => {
                    if (audienceEl.value === 'custom') {
                        recipientsGroupEl.style.display = 'block';
                        recipientsEl.required = true;
                    } else {
                        recipientsGroupEl.style.display = 'none';
                        recipientsEl.required = false;
                    }
                };
                audienceEl.addEventListener('change', updateRecipientsVisibility);
                updateRecipientsVisibility();
            }
        }
    }

    generateProductForm() {
        const form = document.getElementById('content-form');
        // Add image upload input and preview
        const imageInputHTML = `
            <div class="form-group">
                <label class="form-label" for="imageUpload">Upload Image</label>
                <input type="file" class="form-input" id="imageUpload" name="imageUpload" accept="image/*">
                <div id="image-preview-container" style="margin-top:8px;"></div>
            </div>
        `;

        form.innerHTML = `
            <div class="form-group">
                <label class="form-label" for="name">Product Name *</label>
                <input type="text" class="form-input" id="name" name="name" required>
            </div>
            <div class="form-group">
                <label class="form-label" for="category">Category *</label>
                <select class="form-input form-select" id="category" name="category" required>
                    <option value="">Select a Category</option>
                    <option value="RF and Microwave">RF and Microwave</option>
                    <option value="Test & Measurement">Test & Measurement</option>
                    <option value="Speciality Materials">Speciality Materials</option>
                </select>
            </div>
            <div class="form-group">
                <label class="form-label" for="subcategory">Subcategory</label>
                <select class="form-input form-select" id="subcategory" name="subcategory">
                    <option value="">Select a category first</option>
                </select>
            </div>
            
            <!-- Product Image -->
            <div class="form-group">
                <label class="form-label" for="imageUpload">Product Image</label>
                <input type="file" class="form-input" id="imageUpload" name="imageUpload" accept="image/*">
                <div id="image-preview-container" style="margin-top:8px;"></div>
            </div>



            <div class="form-group">
                <label class="form-label" for="description">Description (Overview)</label>
                <textarea class="form-input form-textarea" id="description" name="description" rows="4"></textarea>
            </div>
            <div class="form-group">
                <label class="form-label" for="features">Features</label>
                <textarea class="form-input form-textarea" id="features" name="features" rows="6" placeholder="Enter features here..."></textarea>
            </div>
            <div class="form-group">
                <label class="form-label" for="applications">Applications (one per line)</label>
                <textarea class="form-input form-textarea" id="applications" name="applications" rows="4" placeholder="Enter applications, one per line"></textarea>
            </div>

            <!-- Table Specs -->
            <fieldset style="border: 1px solid #ddd; padding: 10px; margin-bottom: 15px;">
                <legend style="padding: 0 5px;">Table Specifications</legend>
                <div class="form-group">
                    <label class="form-label" for="tableHeaders">Headers (comma-separated)</label>
                    <input type="text" class="form-input" id="tableHeaders" name="tableHeaders" placeholder="Parameter, Value, etc.">
                </div>
                <div class="form-group">
                    <label class="form-label">Rows</label>
                    <div id="table-rows-container"></div>
                    <button type="button" class="btn btn-sm btn-secondary" style="margin-top: 5px;" onclick="cms.addDynamicTableRow()">
                        <i class="fas fa-plus"></i> Add Row
                    </button>
                </div>
            </fieldset>

            <!-- Specifications (Electrical & Mechanical) -->
            <fieldset style="border: 1px solid #ddd; padding: 10px; margin-bottom: 15px;">
                <legend style="padding: 0 5px;">Detailed Specifications</legend>
                
                <!-- Electrical -->
                <div class="form-group">
                    <label class="form-label">Electrical Specifications</label>
                    <div id="electrical-specs-container"></div>
                    <button type="button" class="btn btn-sm btn-secondary" style="margin-top: 5px;" onclick="cms.addDynamicItem('electrical-specs-container', 'electrical')">
                        <i class="fas fa-plus"></i> Add Electrical Spec
                    </button>
                </div>

                <!-- Mechanical -->
                <div class="form-group" style="margin-top: 15px;">
                    <label class="form-label">Mechanical Specifications</label>
                    <div id="mechanical-specs-container"></div>
                    <button type="button" class="btn btn-sm btn-secondary" style="margin-top: 5px;" onclick="cms.addDynamicItem('mechanical-specs-container', 'mechanical')">
                        <i class="fas fa-plus"></i> Add Mechanical Spec
                    </button>
                </div>
            </fieldset>

            <!-- Library -->
            <fieldset style="border: 1px solid #ddd; padding: 10px; margin-bottom: 15px;">
                <legend style="padding: 0 5px;">Library</legend>
                
                <div class="form-group">
                    <label class="form-label" for="datasheet">Datasheet (PDF)</label>
                    <input type="file" class="form-input" id="datasheetFile" name="datasheetFile" accept=".pdf">
                    <div id="current-datasheet-link" style="margin-top: 5px; font-size: 0.9em;"></div>
                    <input type="hidden" id="datasheet" name="datasheet"> <!-- Stores existing path -->
                </div>

                <div class="form-group">
                    <label class="form-label" for="documents">Documents (PDFs)</label>
                    <input type="file" class="form-input" id="documentsFiles" name="documentsFiles" multiple accept=".pdf">
                    <div id="current-documents-list" style="margin-top: 5px; font-size: 0.9em;"></div>
                    <!-- We will manage existing documents via a hidden input or JS state -->
                </div>

                <div class="form-group">
                    <label class="form-label" for="executionFiles">Execution Files (one per line)</label>
                    <textarea class="form-input form-textarea" id="executionFiles" name="executionFiles" rows="4" placeholder="Enter file names, one per line"></textarea>
                </div>
            </fieldset>        `;
        // Attach submit event after (re)generating the form
        form.onsubmit = (e) => {
            e.preventDefault();
            this.saveContent();
        };

        // Image upload logic (preview and store file)
        const imageInput = document.getElementById('imageUpload');
        const previewContainer = document.getElementById('image-preview-container');
        this.selectedImageFile = null;
        if (imageInput) {
            imageInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                this.selectedImageFile = file || null;
                previewContainer.innerHTML = '';
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                        previewContainer.innerHTML = `<img src="${evt.target.result}" alt="Preview" style="max-width:100%;max-height:120px;">`;
                    };
                    reader.readAsDataURL(file);
                }
            });
        }



        // --- Dynamic Dropdown Logic ---
        const categoryDropdown = document.getElementById('category');
        const subcategoryDropdown = document.getElementById('subcategory');

        // Populate Category Dropdown
        categoryDropdown.innerHTML = '<option value="">Select a Category</option>';
        if (this.rawProductData) {
            Object.values(this.rawProductData).forEach(category => {
                const option = new Option(category.title, category.title);
                categoryDropdown.add(option);
            });
        }

        categoryDropdown.addEventListener('change', (e) => {
            const selectedCategoryTitle = e.target.value;
            subcategoryDropdown.innerHTML = '<option value="">Select a Subcategory</option>';

            if (selectedCategoryTitle && this.rawProductData) {
                // Find the category object
                const category = Object.values(this.rawProductData).find(c => c.title === selectedCategoryTitle);

                if (category && category.items && Array.isArray(category.items)) {
                    category.items.forEach(item => {
                        const option = new Option(item.name, item.name);
                        subcategoryDropdown.add(option);
                    });
                } else {
                    subcategoryDropdown.innerHTML = '<option value="">No subcategories available</option>';
                }
            }
        });
    }

    async fetchEventRegistrations() {
        try {
            const token = localStorage.getItem('token');
            const headers = {};
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const res = await fetch(getApiUrl('api/events/registrations'), { headers });
            const data = await res.json();
            if (data.success) {
                return data.data;
            } else {
                return [];
            }
        } catch (err) {
            console.error('Error fetching event registrations:', err);
            return [];
        }
    }

    async fetchContent(contentType, filters = {}, forceRefresh = false) {
        try {
            // Check cache first (throttling)
            const now = Date.now();
            const lastFetch = this.cache.lastFetch[contentType] || 0;
            if (!forceRefresh && this.cache.data[contentType] && (now - lastFetch < this.cache.ttl)) {
                console.log(`Using cached data for ${contentType}`);
                return this.cache.data[contentType];
            }

            if (contentType === 'product') {
                const endpoint = getApiUrl(API_CONFIG.ENDPOINTS.PRODUCTS);
                console.log('Fetching products from:', endpoint);
                const response = await fetch(endpoint);
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                const data = await response.json();
                console.log('API Response:', data);
                if (!data.success) return [];

                // Store raw data for dynamic dropdowns
                this.rawProductData = data.data;

                // The unified products endpoint returns an object of categories.
                // We need to flatten it into a single array of products for the CMS list view.
                const allProducts = [];
                for (const categoryKey in data.data) {
                    const category = data.data[categoryKey];
                    if (category.items && Array.isArray(category.items)) {
                        category.items.forEach(item => {
                            if (item.products && Array.isArray(item.products)) {
                                // Add category and subcategory context to each product
                                item.products.forEach(product => {
                                    allProducts.push({
                                        ...product,
                                        category: category.title,
                                        categoryId: category._id, // Store category ID
                                        headerImage: category.headerImage, // Inherit header image from category
                                        subcategory: item.name,
                                        subcategoryId: item._id, // Store subcategory ID
                                        // Use _id if available, otherwise use name as identifier
                                        identifier: product._id || product.name
                                    });
                                });
                            }
                        });
                    }
                }
                console.log('Flattened products:', allProducts);
                console.log('Sample product:', allProducts[0]);

                // Update Cache
                this.cache.data[contentType] = allProducts;
                this.cache.lastFetch[contentType] = Date.now();

                return allProducts;

            }
            if (contentType === 'event') {
                const endpoint = getApiUrl('api/events?status=all');
                const response = await fetch(endpoint);
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                const data = await response.json();
                const items = data.success ? data.data : [];
                this.cache.data[contentType] = items;
                this.cache.lastFetch[contentType] = Date.now();
                return items;
            }
            if (contentType === 'category') {
                const endpoint = getApiUrl('api/unifiedproducts');
                const response = await fetch(endpoint);
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                const data = await response.json();
                if (!data.success) return [];
                
                // Categories is an object. Convert it to an array for easy list rendering.
                const allCategoriesAndSubcategories = [];
                for (const catKey in data.data) {
                    const cat = data.data[catKey];
                    // Add the category itself
                    allCategoriesAndSubcategories.push({
                        _id: cat._id,
                        title: cat.title,
                        type: 'category',
                        headerImage: cat.headerImage,
                        description: cat.description
                    });
                    
                    // Add its subcategories
                    if (cat.items && Array.isArray(cat.items)) {
                        cat.items.forEach(sub => {
                            allCategoriesAndSubcategories.push({
                                _id: sub._id,
                                title: sub.name,
                                type: 'subcategory',
                                categoryTitle: cat.title,
                                categoryId: cat._id,
                                image: sub.image,
                                description: sub.description
                            });
                        });
                    }
                }
                
                this.cache.data[contentType] = allCategoriesAndSubcategories;
                this.cache.lastFetch[contentType] = Date.now();
                return allCategoriesAndSubcategories;
            }
            if (contentType === 'blog') {
                const endpoint = getApiUrl('api/blogs?status=all');
                const response = await fetch(endpoint);
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                const data = await response.json();
                const items = data.success ? data.data : [];
                this.cache.data[contentType] = items;
                this.cache.lastFetch[contentType] = Date.now();
                return items;
            }
            if (contentType === 'newsletter') {
                // Newsletters are managed as campaigns via dedicated endpoint
                const endpoint = getApiUrl('api/newsletters');
                const response = await fetch(endpoint);
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                const data = await response.json();
                const items = data.success ? data.data : [];
                this.cache.data[contentType] = items;
                this.cache.lastFetch[contentType] = Date.now();
                return items;
            }
            if (contentType === 'testimonial') {
                const endpoint = getApiUrl('api/testimonials?status=all');
                const response = await fetch(endpoint);
                if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
                const data = await response.json();
                const items = data.success ? data.data : [];
                this.cache.data[contentType] = items;
                this.cache.lastFetch[contentType] = Date.now();
                return items;
            }
            // For other content types, return empty array for now
            return [];
        } catch (error) {
            console.error(`Error fetching ${contentType}:`, error);
            return [];
        }
    }

    updateDashboardStats(stats) {
        document.getElementById('products-count').textContent = stats.products || 0;
        document.getElementById('events-count').textContent = stats.events || 0;
        document.getElementById('blogs-count').textContent = stats.blogs || 0;
        document.getElementById('newsletters-count').textContent = stats.newsletters || 0;
        document.getElementById('testimonials-count').textContent = stats.testimonials || 0;
    }

    showCreateModal() {
        this.editingItem = null;


        if (this.currentContentType === 'product') {
            document.getElementById('modal-title').textContent = 'Create New Product';
            this.generateProductForm();
        } else {
            document.getElementById('modal-title').textContent = `Create New ${this.currentContentType.charAt(0).toUpperCase() + this.currentContentType.slice(1)}`;
            this.generateForm();
        }

        this.showModal();
    }

    // Product-specific methods
    async viewProduct(productName) {
        try {
            // Fix Bug 3: Use product ID if available, fallback to name
            const productId = this.getProductId(productName);
            const endpoint = getApiUrl(`api/products/${encodeURIComponent(productId || productName)}`);

            const response = await fetch(endpoint);
            if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
            const data = await response.json();

            if (data.success) {
                // Use the same navigation pattern as subcategory.html
                const category = data.data.category || 'Products';
                window.open(`/productpagemain.html?category=${encodeURIComponent(category)}&subcategory=${encodeURIComponent(productName)}`, '_blank');
            } else {
                console.error('Failed to load product details:', data.message);
            }
        } catch (error) {
            console.error('Error loading product:', error);
        }
    }

    // Refactored editProduct to use productId directly (like deleteProduct)
    async editProduct(productId) {
        try {
            // The unified products controller doesn't have a GET by product ID endpoint.
            // We must fetch all products and find the one with the matching ID.
            // This is inefficient but matches the current backend capabilities.
            const allProducts = await this.fetchContent('product');
            console.log('Looking for product with ID:', productId);
            console.log('All products:', allProducts);
            console.log('Product IDs:', allProducts.map(p => ({ id: p._id, name: p.name })));

            // Find product by _id or name (since old products might not have _id)
            const productToEdit = allProducts.find(p => {
                // Try matching by _id first
                if (p._id && String(p._id) === String(productId)) {
                    return true;
                }
                // Fallback to matching by name
                if (p.name && String(p.name) === String(productId)) {
                    return true;
                }
                return false;
            });

            this.editingItem = null;

            if (productToEdit) {
                this.editingItem = productToEdit;
                document.getElementById('modal-title').textContent = 'Edit Product';
                this.generateProductForm();
                this.populateProductForm(productToEdit);
                this.showModal();
            } else {
                console.error('Failed to load product for editing: Product not found');
                console.error('Searched for ID:', productId);
                console.error('Available products:', allProducts.map(p => ({ _id: p._id, name: p.name })));
            }
        } catch (error) {
            console.error('Error loading product for edit:', error);
        }
    }


    // Categories-specific methods
    async editCategory(categoryId) {
        try {
            const allCategories = await this.fetchContent('category');
            const categoryToEdit = allCategories.find(c => String(c._id) === String(categoryId) && c.type === 'category');
            
            this.editingItem = null;
            if (categoryToEdit) {
                this.editingItem = categoryToEdit;
                document.getElementById('modal-title').textContent = 'Edit Category';
                this.generateCategoryForm();
                this.populateCategoryForm(categoryToEdit);
                this.showModal();
            } else {
                console.error('Failed to load category for editing');
            }
        } catch (error) {
            console.error('Error loading category for edit:', error);
        }
    }

    async editSubcategory(categoryId, subcategoryId) {
        try {
            const allCategories = await this.fetchContent('category');
            const subcategoryToEdit = allCategories.find(c => String(c._id) === String(subcategoryId) && c.type === 'subcategory');
            
            this.editingItem = null;
            if (subcategoryToEdit) {
                this.editingItem = subcategoryToEdit;
                document.getElementById('modal-title').textContent = 'Edit Subcategory';
                this.generateSubcategoryForm();
                this.populateSubcategoryForm(subcategoryToEdit);
                this.showModal();
            } else {
                console.error('Failed to load subcategory for editing');
            }
        } catch (error) {
            console.error('Error loading subcategory for edit:', error);
        }
    }

    generateCategoryForm() {
        const form = document.getElementById('content-form');
        form.innerHTML = `
            <div class="form-group">
                <label class="form-label" for="categoryName">Category Name (Read Only)</label>
                <input type="text" class="form-input" id="categoryName" name="categoryName" disabled>
            </div>
            <div class="form-group">
                <label class="form-label" for="headerImageUpload">Header Image</label>
                <input type="file" class="form-input" id="headerImageUpload" name="headerImageUpload" accept="image/*">
                <div id="header-image-preview-container" style="margin-top:8px;"></div>
            </div>
            <div class="form-group">
                <label class="form-label" for="description">Description (Hero Content)</label>
                <textarea class="form-input form-textarea" id="description" name="description" rows="5"></textarea>
            </div>
        `;

        form.onsubmit = (e) => {
            e.preventDefault();
            this.saveCategory();
        };

        const headerImageInput = document.getElementById('headerImageUpload');
        const headerPreviewContainer = document.getElementById('header-image-preview-container');
        this.selectedHeaderImageFile = null;
        if (headerImageInput) {
            headerImageInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                this.selectedHeaderImageFile = file || null;
                headerPreviewContainer.innerHTML = '';
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                        headerPreviewContainer.innerHTML = '<img src="' + evt.target.result + '" alt="Preview" style="max-width:100%;max-height:120px;">';
                    };
                    reader.readAsDataURL(file);
                }
            });
        }
    }

    populateCategoryForm(category) {
        document.getElementById('categoryName').value = category.title || '';
        document.getElementById('description').value = category.description || '';
        this.currentHeaderImage = category.headerImage || '';
        
        const previewContainer = document.getElementById('header-image-preview-container');
        if (previewContainer && this.currentHeaderImage) {
            previewContainer.innerHTML = `<img src="${this.getImagePath(this.currentHeaderImage)}" alt="Preview" style="max-width:100%;max-height:120px;">`;
        }
    }

    generateSubcategoryForm() {
        const form = document.getElementById('content-form');
        form.innerHTML = `
            <div class="form-group">
                <label class="form-label" for="subcategoryName">Subcategory Name (Read Only)</label>
                <input type="text" class="form-input" id="subcategoryName" name="subcategoryName" disabled>
            </div>
            <div class="form-group">
                <label class="form-label" for="subcategoryImageUpload">Image</label>
                <input type="file" class="form-input" id="subcategoryImageUpload" name="subcategoryImageUpload" accept="image/*">
                <div id="subcategory-image-preview-container" style="margin-top:8px;"></div>
            </div>
            <div class="form-group">
                <label class="form-label" for="description">Description (Hero Content)</label>
                <textarea class="form-input form-textarea" id="description" name="description" rows="5"></textarea>
            </div>
        `;

        form.onsubmit = (e) => {
            e.preventDefault();
            this.saveSubcategory();
        };

        const imageInput = document.getElementById('subcategoryImageUpload');
        const previewContainer = document.getElementById('subcategory-image-preview-container');
        this.selectedImageFile = null;
        if (imageInput) {
            imageInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                this.selectedImageFile = file || null;
                previewContainer.innerHTML = '';
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                        previewContainer.innerHTML = '<img src="' + evt.target.result + '" alt="Preview" style="max-width:100%;max-height:120px;">';
                    };
                    reader.readAsDataURL(file);
                }
            });
        }
    }

    populateSubcategoryForm(subcategory) {
        document.getElementById('subcategoryName').value = subcategory.title || '';
        document.getElementById('description').value = subcategory.description || '';
        this.currentImage = subcategory.image || '';
        
        const previewContainer = document.getElementById('subcategory-image-preview-container');
        if (previewContainer && this.currentImage) {
            previewContainer.innerHTML = `<img src="${this.getImagePath(this.currentImage)}" alt="Preview" style="max-width:100%;max-height:120px;">`;
        }
    }

    async saveCategory() {
        if (!this.editingItem || this.editingItem.type !== 'category') return;

        const saveBtn = document.getElementById('modal-save');
        const originalText = saveBtn ? saveBtn.innerHTML : '';
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
        }

        try {
            const formData = new FormData();
            formData.append('description', document.getElementById('description').value);
            
            if (this.selectedHeaderImageFile) {
                formData.append('headerImage', this.selectedHeaderImageFile);
            } else if (this.currentHeaderImage) {
                formData.append('existingHeaderImage', this.currentHeaderImage);
            }

            const endpoint = getApiUrl(`api/unifiedproducts/category/${this.editingItem._id}`);
            const headers = getAuthHeaders();
            delete headers['Content-Type']; // Let browser set multipart/form-data with boundary
            
            const response = await fetch(endpoint, {
                method: 'PATCH',
                headers: headers,
                body: formData
            });

            const result = await response.json();
            if (result.success) {
                this.hideModal();
                await this.fetchContent('category', {}, true);
                this.loadSectionContent('categories');
                alert('Category updated successfully');
            } else {
                throw new Error(result.message || 'Failed to update category');
            }
        } catch (error) {
            console.error('Error saving category:', error);
            alert('Error updating category: ' + error.message);
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = originalText;
            }
        }
    }

    async saveSubcategory() {
        if (!this.editingItem || this.editingItem.type !== 'subcategory') return;

        const saveBtn = document.getElementById('modal-save');
        const originalText = saveBtn ? saveBtn.innerHTML : '';
        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
        }

        try {
            const formData = new FormData();
            formData.append('description', document.getElementById('description').value);
            
            if (this.selectedImageFile) {
                formData.append('image', this.selectedImageFile);
            } else if (this.currentImage) {
                formData.append('existingImage', this.currentImage);
            }

            const endpoint = getApiUrl(`api/unifiedproducts/category/${this.editingItem.categoryId}/subcategory/${this.editingItem._id}`);
            const headers = getAuthHeaders();
            delete headers['Content-Type'];
            
            const response = await fetch(endpoint, {
                method: 'PATCH',
                headers: headers,
                body: formData
            });

            const result = await response.json();
            if (result.success) {
                this.hideModal();
                await this.fetchContent('category', {}, true);
                this.loadSectionContent('categories');
                alert('Subcategory updated successfully');
            } else {
                throw new Error(result.message || 'Failed to update subcategory');
            }
        } catch (error) {
            console.error('Error saving subcategory:', error);
            alert('Error updating subcategory: ' + error.message);
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = originalText;
            }
        }
    }

    async deleteProduct(productName) {
        this.deletingItemName = productName;
        this.deletingItemType = 'product';
        this.showDeleteModal();
    }

    // Helper to resolve image paths
    getImagePath(path) {
        if (!path) return '';
        if (path.startsWith('http')) return path;
        if (path.startsWith('/public/') || path.startsWith('public/')) return path.startsWith('/') ? path : '/' + path;
        return '/public/' + path;
    }

    populateProductForm(product) {
        document.getElementById('name').value = product.name || '';
        document.getElementById('category').value = product.category || '';
        document.getElementById('subcategory').value = product.subcategory || '';

        // Store the current image for later use in save
        this.currentProductImage = product.imageUrl || '';


        // Show preview if editing and image exists
        const previewContainer = document.getElementById('image-preview-container');
        if (previewContainer && product.imageUrl) {
            previewContainer.innerHTML = `<img src="${this.getImagePath(product.imageUrl)}" alt="Preview" style="max-width:100%;max-height:120px;">`;
        }


        // Handle description
        if (product.overview && product.overview.description) {
            document.getElementById('description').value = product.overview.description || '';
        } else if (product.overview && product.overview.body) {
            // Fallback for old data
            document.getElementById('description').value = Array.isArray(product.overview.body) ? product.overview.body.join('\n') : (product.overview.body || '');
        } else {
            document.getElementById('description').value = '';
        }

        // Trigger category change to populate subcategories
        document.getElementById('category').dispatchEvent(new Event('change'));
        document.getElementById('subcategory').value = product.subcategory || '';

        // Handle features
        if (product.overview && product.overview.features) {
            if (Array.isArray(product.overview.features)) {
                document.getElementById('features').value = product.overview.features.join('\n');
            } else {
                document.getElementById('features').value = product.overview.features || '';
            }
        } else {
            document.getElementById('features').value = '';
        }

        // Handle applications
        if (product.overview && product.overview.applications) {
            if (Array.isArray(product.overview.applications)) {
                document.getElementById('applications').value = product.overview.applications.join('\n');
            } else {
                document.getElementById('applications').value = product.overview.applications || '';
            }
        } else {
            document.getElementById('applications').value = '';
        }

        // Table Specs
        if (product.specifications && product.specifications.table) {
            const headers = product.specifications.table.headers || [];
            document.getElementById('tableHeaders').value = headers.join(', ');

            if (product.specifications.table.rows && Array.isArray(product.specifications.table.rows)) {
                product.specifications.table.rows.forEach(row => {
                    this.addDynamicTableRow(row, headers);
                });
            }
        }

        // Detailed Specifications
        if (product.specifications) {
            if (product.specifications.electrical && Array.isArray(product.specifications.electrical)) {
                product.specifications.electrical.forEach(item => {
                    this.addDynamicItem('electrical-specs-container', 'electrical', item);
                });
            }
            if (product.specifications.mechanical && Array.isArray(product.specifications.mechanical)) {
                product.specifications.mechanical.forEach(item => {
                    this.addDynamicItem('mechanical-specs-container', 'mechanical', item);
                });
            }
        }

        // Library
        if (product.library) {
            // Datasheet
            if (product.library.datasheet) {
                document.getElementById('datasheet').value = product.library.datasheet;
                const linkContainer = document.getElementById('current-datasheet-link');
                if (linkContainer) {
                    linkContainer.innerHTML = `Current: <a href="${product.library.datasheet}" target="_blank">View Datasheet</a>`;
                }
            }

            // Documents
            if (product.library.documents && Array.isArray(product.library.documents)) {
                const docContainer = document.getElementById('current-documents-list');
                if (docContainer) {
                    let html = '<strong>Current Documents:</strong><ul style="padding-left: 20px; margin: 5px 0;">';
                    product.library.documents.forEach((doc, index) => {
                        html += `
                            <li id="doc-item-${index}">
                                <a href="${doc}" target="_blank">${doc.split('/').pop()}</a>
                                <button type="button" class="btn btn-sm btn-danger" style="padding: 0 5px; margin-left: 10px;" onclick="document.getElementById('doc-item-${index}').remove(); cms.markDocumentRemoved('${doc}')">
                                    <i class="fas fa-times"></i>
                                </button>
                                <input type="hidden" name="existing_documents[]" value="${doc}">
                            </li>`;
                    });
                    html += '</ul>';
                    docContainer.innerHTML = html;
                }
            }

            // Execution Files (Handle as array or plain text)
            let execFilesVal = '';
            if (product.library.executionFiles) {
                if (Array.isArray(product.library.executionFiles)) {
                    execFilesVal = product.library.executionFiles.join('\n');
                } else {
                    execFilesVal = product.library.executionFiles;
                }
            }
            document.getElementById('executionFiles').value = execFilesVal;
        }
    }

    async saveContent() {
        const saveBtn = document.getElementById('modal-save');

        // Use button disabled state for double-submit prevention (more reliable than flag)
        if (saveBtn && saveBtn.disabled) {
            return;
        }

        const originalBtnText = saveBtn ? saveBtn.innerHTML : '';

        try {
            // Disable button and show loading state
            if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
            }

            const form = document.getElementById('content-form');
            // This is a workaround because `new FormData(form)` doesn't pick up disabled fields.
            // The category dropdown is disabled during subcategory population, so we re-enable it.
            if (document.getElementById('category')) {
                document.getElementById('category').disabled = false;
            }

            const formData = new FormData(form);
            const data = Object.fromEntries(formData.entries());

            // If image file is selected, read as base64 and add to data (ONLY for testimonials)
            if (this.selectedImageFile && this.currentContentType === 'testimonial') {
                data.uploadedImage = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(this.selectedImageFile);
                });
            } else {
                data.uploadedImage = '';
            }



            if (!this.validateFormData(data)) {
                return; // Button will be re-enabled in finally block
            }

            // Map content types to their respective save methods
            const contentHandlers = {
                'product': () => this.saveProduct(data),
                'event': () => this.saveEvent(data),
                'blog': () => this.saveBlog(data),
                'newsletter': () => this.saveNewsletter(data),
                'testimonial': () => this.saveTestimonial(data)
            };

            const handler = contentHandlers[this.currentContentType];
            if (handler) {
                await handler();
                // Invalidate cache after successful save
                if (this.cache?.data?.[this.currentContentType]) {
                    delete this.cache.data[this.currentContentType];
                    delete this.cache.lastFetch[this.currentContentType];
                }
            } else {
                throw new Error(`Unsupported content type: ${this.currentContentType}`);
            }

            this.hideModal();
            // Force refresh to get truly fresh data from DB (bypass cache)
            await this.fetchContent(this.currentContentType, {}, true);
            // Reload the section to show updated content
            this.loadSectionContent(this.currentSection);
        } catch (error) {
            console.error('Error saving content:', error);
            alert(`Error saving content: ${error.message}`);
        } finally {
            // Re-enable button and restore text
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = originalBtnText || 'Save';
            }
        }
    }


    async saveProduct(formData) {
        const data = new FormData();

        // Append basic fields
        data.append('name', formData.name);
        data.append('category', formData.category);
        data.append('subcategory', formData.subcategory);

        // If editing, send original name to help backend find the product if ID is missing
        if (this.isEditing() && this.editingItem) {
            data.append('originalName', this.editingItem.name);
        }

        // Append files
        if (this.selectedImageFile) {
            data.append('productImage', this.selectedImageFile);
        }


        const datasheetFile = document.getElementById('datasheetFile');
        if (datasheetFile && datasheetFile.files[0]) {
            data.append('datasheet', datasheetFile.files[0]);
        }

        const documentsFiles = document.getElementById('documentsFiles');
        if (documentsFiles && documentsFiles.files.length > 0) {
            for (let i = 0; i < documentsFiles.files.length; i++) {
                data.append('documents', documentsFiles.files[i]);
            }
        }

        // Prepare and append complex objects as JSON strings
        const productData = this.prepareProductData(formData);

        data.append('overview', JSON.stringify(productData.overview));
        data.append('tableSpecs', JSON.stringify(productData.tableSpecs));
        data.append('specifications', JSON.stringify(productData.specifications));
        data.append('library', JSON.stringify(productData.library));

        // If no new product image was selected, send the existing imageUrl
        // so the backend can preserve it (important for Mixed-type subdocuments)
        if (!this.selectedImageFile && this.currentProductImage) {
            data.append('existingImageUrl', this.currentProductImage);
        }



        console.log('Sending Product FormData:');
        for (const [key, value] of data.entries()) {
            if (value instanceof File) {
                console.log(`  ${key}: [File] ${value.name} (${value.size} bytes)`);
            } else {
                console.log(`  ${key}: ${typeof value === 'string' && value.length > 100 ? value.substring(0, 100) + '...' : value}`);
            }
        }

        const endpoint = this.isEditing() && this.editingItem?._id
            ? `${getApiUrl(API_CONFIG.ENDPOINTS.PRODUCTS)}/${encodeURIComponent(this.editingItem._id)}`
            : getApiUrl(API_CONFIG.ENDPOINTS.PRODUCTS);

        const token = localStorage.getItem('token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(endpoint, {
            method: this.isEditing() ? 'PATCH' : 'POST',
            headers: headers,
            body: data // Content-Type header is set automatically by browser
        });

        return this.handleApiResponse(response);
    }

    // ... (saveEvent, saveBlog, etc. remain unchanged)

    prepareProductData(formData) {
        // Helper to collect dynamic items
        const collectDynamicItems = (prefix, fields) => {
            const items = [];
            // Iterate over formData keys to find matching prefixes
            const indices = new Set();
            Object.keys(formData).forEach(key => {
                if (key.startsWith(prefix + '_')) {
                    const parts = key.split('_');
                    const idx = parseInt(parts[parts.length - 1]);
                    if (!isNaN(idx)) indices.add(idx);
                }
            });

            Array.from(indices).sort((a, b) => a - b).forEach(idx => {
                const item = {};
                let hasData = false;
                fields.forEach(field => {
                    const key = `${prefix}_${field}_${idx}`;
                    if (formData[key]) {
                        item[field] = formData[key];
                        hasData = true;
                    }
                });
                if (hasData) items.push(item);
            });
            return items;
        };

        // Resolve Category and Subcategory IDs
        let categoryId = this.isEditing() && this.editingItem ? this.editingItem.categoryId : undefined;
        let subcategoryId = this.isEditing() && this.editingItem ? this.editingItem.subcategoryId : undefined;

        // If IDs are missing (e.g. creating new), try to find them from rawProductData
        if (!categoryId && this.rawProductData && formData.category) {
            const cat = Object.values(this.rawProductData).find(c => c.title === formData.category);
            if (cat) {
                categoryId = cat._id;
                // Try to find subcategory ID if subcategory name is selected
                if (formData.subcategory && cat.items) {
                    const sub = cat.items.find(i => i.name === formData.subcategory);
                    if (sub) subcategoryId = sub._id;
                }
            }
        }

        const productData = {
            name: formData.name,
            category: formData.category,
            categoryId: categoryId, // Include Category ID
            subcategory: formData.subcategory,
            subcategoryId: subcategoryId, // Include Subcategory ID
            imageUrl: formData.uploadedImage || this.currentProductImage || '',

            _id: this.isEditing() ? this.editingItem._id : undefined,

            overview: {
                description: formData.description || '',
                body: formData.description ? formData.description.split('\n').filter(line => line.trim()) : [],
                features: formData.features ? formData.features.split('\n').filter(line => line.trim()) : [],
                applications: formData.applications ? formData.applications.split('\n').filter(line => line.trim()) : []
            },

            tableSpecs: this.collectTableData(formData),

            specifications: {
                electrical: collectDynamicItems('electrical', ['param', 'spec']).map(i => ({ parameter: i.param, specification: i.spec })),
                mechanical: collectDynamicItems('mechanical', ['item', 'body']),
                table: this.collectTableData(formData) // Table data lives here in the DB
            },

            library: {
                datasheet: formData.datasheet || '', // Existing path if not replaced
                executionFiles: formData.executionFiles ? formData.executionFiles.split('\n').filter(line => line.trim()) : [],
                documents: this.collectExistingDocuments() // Collect remaining existing docs
            }
        };



        return productData;
    }

    async saveEvent(formData) {
        const data = new FormData();

        // Append all fields except image
        // Append fields explicitly to avoid sending the file input twice
        data.append('title', formData.title);
        data.append('body', formData.body);
        data.append('status', formData.status || 'upcoming');

        if (formData.time) data.append('time', formData.time);
        if (formData.location) data.append('location', formData.location);

        if (formData.date) {
            data.set('date', new Date(formData.date).toISOString().split('T')[0]);
        }

        // Append file if selected
        if (this.selectedImageFile) {
            data.append('featuredImage', this.selectedImageFile);
        }

        const endpoint = this.isEditing()
            ? `${getApiUrl(API_CONFIG.ENDPOINTS.EVENTS)}/${this.editingItem._id}`
            : getApiUrl(API_CONFIG.ENDPOINTS.EVENTS);

        const token = localStorage.getItem('token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(endpoint, {
            method: this.isEditing() ? 'PATCH' : 'POST',
            headers: headers,
            body: data
        });

        return this.handleApiResponse(response);
    }

    async saveBlog(formData) {
        const data = new FormData();

        // Append basic fields
        data.append('title', formData.title);
        data.append('author', formData.author);
        data.append('body', formData.body);
        data.append('status', formData.status);
        data.append('type', 'blog');

        if (formData.date) {
            data.append('date', new Date(formData.date).toISOString().split('T')[0]);
        }

        if (formData.excerpt) data.append('excerpt', formData.excerpt);
        if (formData.metaTitle) data.append('metaTitle', formData.metaTitle);
        if (formData.metaDescription) data.append('metaDescription', formData.metaDescription);

        if (formData.tags) {
            data.append('tags', formData.tags);
        }

        // Append file if selected
        if (this.selectedImageFile) {
            data.append('featuredImage', this.selectedImageFile);
        }

        const endpoint = this.isEditing()
            ? `${getApiUrl(API_CONFIG.ENDPOINTS.BLOGS)}/${this.editingItem._id}`
            : getApiUrl(API_CONFIG.ENDPOINTS.BLOGS);

        const token = localStorage.getItem('token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(endpoint, {
            method: this.isEditing() ? 'PATCH' : 'POST',
            headers: headers,
            body: data
        });

        return this.handleApiResponse(response);
    }

    async saveNewsletter(formData) {
        const data = new FormData();

        data.append('subject', formData.subject);
        data.append('htmlBody', formData.htmlBody);
        data.append('status', formData.status || 'draft');
        data.append('audience', 'all-subscribers');

        // Append file if selected
        if (this.selectedImageFile) {
            data.append('featuredImage', this.selectedImageFile);
        }

        const endpoint = this.isEditing()
            ? `${getApiUrl(API_CONFIG.ENDPOINTS.NEWSLETTERS)}/${this.editingItem._id}`
            : getApiUrl(API_CONFIG.ENDPOINTS.NEWSLETTERS);

        const token = localStorage.getItem('token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(endpoint, {
            method: this.isEditing() ? 'PATCH' : 'POST',
            headers: headers,
            body: data
        });

        // Show feedback to admin
        let result;
        try {
            result = await this.handleApiResponse(response);
            if (formData.status === 'published') {
                alert('Newsletter published and sent to all subscribers!');
            } else {
                alert('Newsletter saved as draft.');
            }
        } catch (err) {
            alert('Failed to save or send newsletter: ' + err.message);
            throw err;
        }
        return result;
    }

    async saveTestimonial(formData) {
        const testimonialData = { ...formData };
        // Attach uploaded image (base64) if present
        if (formData.uploadedImage) {
            testimonialData.image = formData.uploadedImage;
        }
        delete testimonialData.uploadedImage;

        const endpoint = this.isEditing()
            ? `${getApiUrl(API_CONFIG.ENDPOINTS.TESTIMONIALS)}/${this.editingItem._id}`
            : getApiUrl(API_CONFIG.ENDPOINTS.TESTIMONIALS);

        const token = localStorage.getItem('token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(endpoint, {
            method: this.isEditing() ? 'PATCH' : 'POST',
            headers: headers,
            body: JSON.stringify(testimonialData)
        });

        return this.handleApiResponse(response);
    }


    async deleteContent(id) {
        this.itemToDelete = id;
        this.showDeleteModal();
    }

    async confirmDelete() {
        if (!this.itemToDelete) {
            console.error('No item specified for deletion');
            this.hideDeleteModal();
            return;
        }

        try {
            // Map sections to their API endpoints for consistent deletion
            const endpointMap = {
                'products': API_CONFIG?.ENDPOINTS?.UNIFIED_PRODUCTS || 'api/unifiedproducts',
                'events': 'api/events',
                'blogs': 'api/blogs',
                'newsletters': 'api/newsletters',
                'testimonials': 'api/testimonials'
            };

            const endpoint = endpointMap[this.currentSection];
            if (!endpoint) {
                console.error(`Unknown section for deletion: ${this.currentSection}`);
                this.hideDeleteModal();
                return;
            }

            const token = localStorage.getItem('token');
            const headers = {};
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const response = await fetch(`${getApiUrl(endpoint)}/${encodeURIComponent(this.itemToDelete)}`, {
                method: 'DELETE',
                headers: headers
            });

            if (!response.ok) {
                throw new Error(`HTTP error: ${response.status}`);
            }

            const result = await response.json();

            if (result.success) {
                this.hideDeleteModal();
                // Invalidate cache for the deleted content type
                const contentType = this.currentSection.slice(0, -1);
                if (this.cache?.data?.[contentType]) {
                    delete this.cache.data[contentType];
                    delete this.cache.lastFetch[contentType];
                }
                this.loadSectionContent(this.currentSection);
            } else {
                console.error('Failed to delete content:', result.message);
                alert(`Failed to delete: ${result.message || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Error deleting content:', error);
            alert(`Error deleting content: ${error.message}`);
        }

    }

    handleSearch(query, section) {
        if (this.searchDebounceTimer) {
            clearTimeout(this.searchDebounceTimer);
        }
        this.searchDebounceTimer = setTimeout(() => {
            if (!this.pagination) {
                this.pagination = { currentPage: 1, itemsPerPage: 10 };
            }
            if (!this.filters) {
                this.filters = { searchQuery: '', category: '', status: '' };
            }

            this.filters.searchQuery = query.toLowerCase().trim();
            this.pagination.currentPage = 1; // Reset to first page

            // Re-render list with new filters
            let contentType = section.slice(0, -1);
            if (section === 'categories') contentType = 'category';
            const content = this.cache && this.cache.data ? (this.cache.data[contentType] || []) : [];
            this.renderContentList(content, section);
        }, 300); // 300ms debounce
    }

    handleCategoryFilter(category, section) {
        if (!this.filters) {
            this.filters = { searchQuery: '', category: '', status: '' };
        }
        if (!this.pagination) {
            this.pagination = { currentPage: 1, itemsPerPage: 10 };
        }

        this.filters.category = category;
        this.pagination.currentPage = 1;

        let contentType = section.slice(0, -1);
        if (section === 'categories') contentType = 'category';
        const content = this.cache && this.cache.data ? (this.cache.data[contentType] || []) : [];
        this.renderContentList(content, section);
    }

    getFilteredContent(content, section) {
        if (!content) return [];
        let filtered = content;

        // Ensure filters exist
        if (!this.filters) {
            this.filters = { searchQuery: '', category: '', status: '' };
        }

        // 1. Search Filter
        if (this.filters.searchQuery) {
            const q = this.filters.searchQuery;
            filtered = filtered.filter(item => {
                const title = (item.title || item.name || item.subject || '').toLowerCase();
                const desc = (item.description || item.body || item.htmlBody || '').toLowerCase();
                return title.includes(q) || desc.includes(q);
            });
        }

        // 2. Category Filter (mainly for Products)
        if (this.filters.category && section === 'products') {
            console.log('Category filter active. Filter value:', this.filters.category);
            console.log('Sample product categories:', filtered.slice(0, 5).map(p => p.category));
            filtered = filtered.filter(item => item.category === this.filters.category);
            console.log('Filtered count:', filtered.length);
        }

        // 3. Status Filter (if implemented)
        if (this.filters.status) {
            filtered = filtered.filter(item => item.status === this.filters.status);
        }

        return filtered;
    }

    changePage(pageNum, section) {
        if (!this.pagination) return;
        this.pagination.currentPage = pageNum;
        let contentType = section.slice(0, -1);
        if (section === 'categories') contentType = 'category';
        const content = this.cache && this.cache.data ? (this.cache.data[contentType] || []) : [];
        this.renderContentList(content, section);
    }

    renderPaginationControls(totalItems, section) {
        const listElement = document.getElementById(`${section}-list`);
        if (!listElement) return;

        if (!this.pagination) {
            this.pagination = { currentPage: 1, itemsPerPage: 10 };
        }

        // Check if controls already exist, else create
        let controlsDiv = document.getElementById(`${section}-pagination`);
        if (!controlsDiv) {
            controlsDiv = document.createElement('div');
            controlsDiv.id = `${section}-pagination`;
            controlsDiv.className = 'pagination-controls';
            controlsDiv.style.marginTop = '20px';
            controlsDiv.style.display = 'flex';
            controlsDiv.style.justifyContent = 'center';
            controlsDiv.style.gap = '10px';
            listElement.after(controlsDiv);
        }

        const totalPages = Math.ceil(totalItems / this.pagination.itemsPerPage);

        if (totalPages <= 1) {
            controlsDiv.innerHTML = '';
            controlsDiv.style.display = 'none';
            return;
        }

        controlsDiv.style.display = 'flex';

        let html = '';

        // Prev Button
        html += `<button class="btn btn-sm btn-secondary" ${this.pagination.currentPage === 1 ? 'disabled' : ''} onclick="cms.changePage(${this.pagination.currentPage - 1}, '${section}')">Prev</button>`;

        // Page Info
        html += `<span style="align-self:center;">Page ${this.pagination.currentPage} of ${totalPages}</span>`;

        // Next Button
        html += `<button class="btn btn-sm btn-secondary" ${this.pagination.currentPage === totalPages ? 'disabled' : ''} onclick="cms.changePage(${this.pagination.currentPage + 1}, '${section}')">Next</button>`;

        controlsDiv.innerHTML = html;
    }

    showModal() {

        const modalOverlay = document.getElementById('modal-overlay');

        modalOverlay.classList.add('active');

    }

    hideModal() {
        document.getElementById('modal-overlay').classList.remove('active');
        document.getElementById('content-form').reset();
    }

    showDeleteModal() {
        document.getElementById('delete-modal').classList.add('active');
    }

    hideDeleteModal() {
        document.getElementById('delete-modal').classList.remove('active');
        this.itemToDelete = null;
        this.deletingItemId = null;
        this.deletingItemType = null;
    }

    // Fix Bug 9: Add form validation method
    validateFormData(data) {
        const requiredFields = [];

        // Define required fields based on content type
        if (this.currentContentType === 'product') {
            requiredFields.push('name', 'category');
        } else if (this.currentContentType === 'event') {
            requiredFields.push('title', 'date', 'body');
        } else if (this.currentContentType === 'blog') {
            requiredFields.push('title', 'date', 'body', 'author');
        } else if (this.currentContentType === 'newsletter') {
            requiredFields.push('subject', 'htmlBody');
        } else if (this.currentContentType === 'testimonial') {
            requiredFields.push('name', 'text', 'rating');
        }

        // Check required fields
        for (const field of requiredFields) {
            if (!data[field] || data[field].trim() === '') {
                alert(`Please fill in the required field: ${field}`);
                return false;
            }
        }

        // Additional newsletter validation for custom audience
        if (this.currentContentType === 'newsletter' && data.audience === 'custom') {
            const parsedRecipients = (data.recipients || '')
                .split(/[\n,]/)
                .map(v => v.trim())
                .filter(Boolean);
            if (parsedRecipients.length === 0) {
                alert('Please provide at least one recipient email');
                return false;
            }
        }

        // Validate date format
        if (data.date) {
            const dateValue = new Date(data.date);
            if (isNaN(dateValue.getTime())) {
                alert('Please enter a valid date');
                return false;
            }
        }

        return true;
    }

    // Helper to collect existing documents from the list
    collectExistingDocuments() {
        const inputs = document.querySelectorAll('input[name="existing_documents[]"]');
        const docs = [];
        inputs.forEach(input => {
            if (input.value) docs.push(input.value);
        });
        return docs;
    }

    // Helper to mark document as removed (optional, if we want to track deletions explicitly)
    markDocumentRemoved(docPath) {
        console.log('Document removed from list:', docPath);
    }

    addDynamicTableRow(rowData = {}, headers = []) {
        const container = document.getElementById('table-rows-container');
        if (!container) return;

        // If headers are not provided, try to get them from input
        if (headers.length === 0) {
            const headersInput = document.getElementById('tableHeaders');
            if (headersInput && headersInput.value) {
                headers = headersInput.value.split(',').map(h => h.trim()).filter(h => h);
            }
        }

        const index = container.children.length;
        const itemDiv = document.createElement('div');
        itemDiv.className = 'dynamic-item';
        itemDiv.style.marginBottom = '10px';
        itemDiv.style.padding = '10px';
        itemDiv.style.border = '1px solid #eee';
        itemDiv.style.borderRadius = '4px';
        itemDiv.style.display = 'flex';
        itemDiv.style.gap = '10px';
        itemDiv.style.alignItems = 'center';
        itemDiv.style.flexWrap = 'wrap';

        let fieldsHTML = '';
        if (headers.length > 0) {
            headers.forEach(header => {
                const val = rowData[header] || '';
                fieldsHTML += `
                    <div style="flex: 1; min-width: 150px;">
                        <label style="font-size: 0.8em; color: #666;">${header}</label>
                        <input type="text" class="form-input" placeholder="${header}" name="table_row_${index}_${header}" value="${val}">
                    </div>
                `;
            });
        } else {
            // Fallback if no headers defined yet
            fieldsHTML = `<div style="color: #666; font-style: italic;">Define headers above to add fields</div>`;
        }

        itemDiv.innerHTML = `
            ${fieldsHTML}
            <button type="button" class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">
                <i class="fas fa-trash"></i>
            </button>
        `;
        container.appendChild(itemDiv);
    }

    collectTableData(formData) {
        const headersStr = formData.tableHeaders || '';
        const headers = headersStr.split(',').map(h => h.trim()).filter(h => h);

        const rows = [];
        // Find all row indices
        const indices = new Set();
        Object.keys(formData).forEach(key => {
            if (key.startsWith('table_row_')) {
                const parts = key.split('_');
                // Format: table_row_INDEX_HEADER
                if (parts.length >= 4) {
                    const idx = parseInt(parts[2]);
                    if (!isNaN(idx)) indices.add(idx);
                }
            }
        });

        Array.from(indices).sort((a, b) => a - b).forEach(idx => {
            const row = {};
            let hasData = false;
            headers.forEach(header => {
                const key = `table_row_${idx}_${header}`;
                if (formData[key] !== undefined) {
                    row[header] = formData[key];
                    hasData = true;
                }
            });
            if (hasData) rows.push(row);
        });

        return {
            headers: headers,
            rows: rows
        };
    }



    // Add this method to the CMS class
    async viewEventInfo(eventTitle) {
        // Redirect to the event registrations page with the event_title as a query parameter
        window.location.href = `/html/event-registrations.html?event_title=${encodeURIComponent(eventTitle)}`;
    }

    // Add generic editor for blogs/newsletters based on current section
    async editContent(id) {
        try {
            let endpoint = null;
            let type = null;
            if (this.currentSection === 'blogs') {
                type = 'blog';
                endpoint = `${getApiUrl('api/blogs')}/${id}`;
            } else if (this.currentSection === 'newsletters') {
                type = 'newsletter';
                endpoint = `${getApiUrl('api/newsletters')}/${id}`;
            } else if (this.currentSection === 'events') {
                type = 'event';
                endpoint = `${getApiUrl('api/events')}/${id}`;
            } else if (this.currentSection === 'testimonials') {
                type = 'testimonial';
                endpoint = `${getApiUrl('api/testimonials')}/${id}`;
            }

            if (!endpoint) return;

            const res = await fetch(endpoint);
            if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
            const result = await res.json();
            if (!result.success) return;

            this.editingItem = result.data;
            this.currentContentType = type;
            document.getElementById('modal-title').textContent = `Edit ${type.charAt(0).toUpperCase() + type.slice(1)}`;

            if (type === 'blog') {
                this.generateForm();
                // Populate blog fields
                document.getElementById('title').value = this.editingItem.title || '';
                document.getElementById('date').value = this.editingItem.date ? new Date(this.editingItem.date).toISOString().split('T')[0] : '';
                document.getElementById('author').value = this.editingItem.author || '';
                document.getElementById('body').value = this.editingItem.body || '';
                const tagsStr = Array.isArray(this.editingItem.tags) ? this.editingItem.tags.join(', ') : '';
                const excerptEl = document.getElementById('excerpt'); if (excerptEl) excerptEl.value = this.editingItem.excerpt || '';
                const tagsEl = document.getElementById('tags'); if (tagsEl) tagsEl.value = tagsStr;
                const metaTitleEl = document.getElementById('metaTitle'); if (metaTitleEl) metaTitleEl.value = this.editingItem.metaTitle || '';
                const metaDescEl = document.getElementById('metaDescription'); if (metaDescEl) metaDescEl.value = this.editingItem.metaDescription || '';
                document.getElementById('status').value = this.editingItem.status || 'draft';
                // Show existing featured image preview
                const previewContainer = document.getElementById('image-preview-container');
                if (previewContainer && this.editingItem.featuredImage) {
                    previewContainer.innerHTML = `<img src="${this.getImagePath(this.editingItem.featuredImage)}" alt="Preview" style="max-width:100%;max-height:120px;">`;
                }
            } else if (type === 'newsletter') {
                this.generateForm();
                document.getElementById('subject').value = this.editingItem.subject || '';
                document.getElementById('htmlBody').value = this.editingItem.htmlBody || '';
                const statusEl = document.getElementById('status'); if (statusEl) statusEl.value = this.editingItem.status || 'draft';
                const audienceEl = document.getElementById('audience'); if (audienceEl && this.editingItem.audience) audienceEl.value = this.editingItem.audience;
                const recipientsEl = document.getElementById('recipients'); if (recipientsEl && Array.isArray(this.editingItem.recipients)) recipientsEl.value = this.editingItem.recipients.join(', ');
                // Ensure recipients visibility reflects edited audience
                const recipientsGroupEl = document.getElementById('recipients-group');
                if (audienceEl && recipientsGroupEl && recipientsEl) {
                    if (audienceEl.value === 'custom') {
                        recipientsGroupEl.style.display = 'block';
                        recipientsEl.required = true;
                    } else {
                        recipientsGroupEl.style.display = 'none';
                        recipientsEl.required = false;
                    }
                }
            } else if (type === 'event') {
                this.generateForm();
                document.getElementById('title').value = this.editingItem.title || '';
                document.getElementById('date').value = this.editingItem.date ? new Date(this.editingItem.date).toISOString().split('T')[0] : '';
                const timeEl = document.getElementById('time'); if (timeEl) timeEl.value = this.editingItem.time || '';
                const locEl = document.getElementById('location'); if (locEl) locEl.value = this.editingItem.location || '';
                document.getElementById('body').value = this.editingItem.body || '';
                document.getElementById('status').value = this.editingItem.status || 'upcoming';
                // Show existing event image preview
                const previewContainer = document.getElementById('image-preview-container');
                if (previewContainer && this.editingItem.image) {
                    previewContainer.innerHTML = `<img src="${this.getImagePath(this.editingItem.image)}" alt="Preview" style="max-width:100%;max-height:120px;">`;
                }
            }
            else if (type === 'testimonial') {
                this.generateForm();
                document.getElementById('name').value = this.editingItem.name || '';
                document.getElementById('title').value = this.editingItem.title || '';
                document.getElementById('text').value = this.editingItem.text || '';
                document.getElementById('rating').value = this.editingItem.rating || 5;
                document.getElementById('status').value = this.editingItem.status || 'published';
                // Show existing testimonial image preview
                const previewContainer = document.getElementById('image-preview-container');
                if (previewContainer && this.editingItem.image) {
                    previewContainer.innerHTML = `<img src="${this.getImagePath(this.editingItem.image)}" alt="Preview" style="max-width:100%;max-height:120px;">`;
                }
            }

            this.showModal();
        } catch (error) {
            console.error('Error loading content for edit:', error);
        }
    }


}

// Initialize CMS when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.cms = new CMS();
});