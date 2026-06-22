const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const UnifiedProduct = require('../models/UnifiedProduct');

// Load env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/innovate_electronics');
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    }
};

const importData = async () => {
    await connectDB();

    try {
        const jsonPath = path.join(__dirname, '../rfnmc copy.json');
        if (!fs.existsSync(jsonPath)) {
            console.error('rfnmc copy.json not found at:', jsonPath);
            process.exit(1);
        }

        const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));

        // Recursive function to transform a product while preserving nested structure
        const transformProduct = (item, depth = 0) => {
            if (!item || typeof item !== 'object') return null;

            console.log(`${'  '.repeat(depth)}📦 Processing: ${item.name}`);

            // Transform specs if specifications exist
            let transformedSpecs = null;
            if (item.specifications) {
                const electricalSpecs = [];
                const mechanicalSpecs = [];

                // Handle electrical array strings
                if (Array.isArray(item.specifications.electrical)) {
                    item.specifications.electrical.forEach(specStr => {
                        if (typeof specStr === 'string' && specStr.trim() !== '') {
                            const colonIndex = specStr.indexOf(':');
                            if (colonIndex > 0) {
                                const parameter = specStr.substring(0, colonIndex).trim();
                                const specification = specStr.substring(colonIndex + 1).trim();
                                electricalSpecs.push({ parameter, specification });
                            } else {
                                electricalSpecs.push({
                                    parameter: "Spec",
                                    specification: specStr.trim()
                                });
                            }
                        }
                    });
                }

                // Handle mechanical array
                if (Array.isArray(item.specifications.mechanical)) {
                    item.specifications.mechanical.forEach(spec => {
                        if (typeof spec === 'string' && spec.trim() !== '') {
                            const colonIndex = spec.indexOf(':');
                            if (colonIndex > 0) {
                                const itemName = spec.substring(0, colonIndex).trim();
                                const body = spec.substring(colonIndex + 1).trim();
                                mechanicalSpecs.push({ item: itemName, body });
                            } else {
                                mechanicalSpecs.push({
                                    item: "Mechanical",
                                    body: spec.trim()
                                });
                            }
                        } else if (typeof spec === 'object' && spec !== null) {
                            mechanicalSpecs.push(spec);
                        }
                    });
                }

                transformedSpecs = {
                    electrical: electricalSpecs,
                    mechanical: mechanicalSpecs,
                    table: item.specifications.table || { headers: [], rows: [] }
                };
            }

            // Recursively transform nested products (if any)
            let nestedProducts = [];
            if (Array.isArray(item.products) && item.products.length > 0) {
                console.log(`${'  '.repeat(depth)}  └─ Has ${item.products.length} nested products`);
                nestedProducts = item.products
                    .map(p => transformProduct(p, depth + 1))
                    .filter(p => p !== null);
            }

            // Build the product object
            const product = {
                name: item.name,
                image: item.image || ''
            };

            // Add overview if it exists
            if (item.overview) {
                // If features is an array, join it with newlines to match the pattern in TnM
                const features = Array.isArray(item.overview.features) 
                    ? item.overview.features.join('\n') 
                    : (item.overview.features || '');
                
                product.overview = {
                    description: item.overview.description || '',
                    features: features,
                    applications: item.overview.applications || []
                };
            }

            // Add specifications if they exist
            if (transformedSpecs) {
                product.specifications = transformedSpecs;
            }

            // Add library if it exists
            if (item.library) {
                product.library = {
                    datasheet: item.library.datasheet || '',
                    documents: item.library.documents || [],
                    executionFiles: item.library.executionFiles || []
                };
            }

            // Add nested products array (preserving hierarchy)
            if (nestedProducts.length > 0) {
                product.products = nestedProducts;
            }

            return product;
        };

        for (const categoryData of data) {
            console.log(`\n🏷️  Processing category: ${categoryData.title}\n`);

            // Process each subcategory, preserving nested structure
            const items = categoryData.items.map(subcat => {
                console.log(`📑 Subcategory: ${subcat.name}`);

                // Transform all products in this subcategory (maintaining nesting)
                const transformedProducts = [];
                if (Array.isArray(subcat.products)) {
                    subcat.products.forEach(prod => {
                        const transformed = transformProduct(prod, 1);
                        if (transformed) {
                            transformedProducts.push(transformed);
                        }
                    });
                }

                console.log(`  ➜ ${transformedProducts.length} top-level products\n`);

                return {
                    name: subcat.name,
                    image: subcat.image || '',
                    products: transformedProducts
                };
            });

            // Upsert the category
            try {
                await UnifiedProduct.findOneAndUpdate(
                    { title: categoryData.title },
                    {
                        title: categoryData.title,
                        headerImage: categoryData.headerImage || '',
                        items: items
                    },
                    { upsert: true, new: true, runValidators: true }
                );

                console.log(`✅ Successfully uploaded category: ${categoryData.title}`);
            } catch (updateErr) {
                console.error(`❌ Error updating category ${categoryData.title}:`, updateErr.message);
                console.error('Full error:', updateErr);
            }
        }

        console.log('\n🎉 Data import completed successfully!');
        process.exit();
    } catch (err) {
        console.error('❌ Import failed:', err);
        process.exit(1);
    }
};

importData();
