const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Make sure to load environment variables if run from root
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!MONGO_URI) {
    console.error('Error: MONGO_URI not found. Set it in backend/.env');
    process.exit(1);
}

function isMissing(val) {
    if (val === undefined || val === null) return true;
    if (typeof val === 'string' && val.trim() === '') return true;
    if (Array.isArray(val) && val.length === 0) return true;
    if (typeof val === 'object' && Object.keys(val).length === 0) return true;
    return false;
}

async function runAudit() {
    console.log('Connecting to MongoDB...');
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected natively to MongoDB.');

        const Product = require('../../models/UnifiedProduct');
        const categories = await Product.find({});
        console.log(`Found ${categories.length} categories.`);

        const auditResults = [];
        let totalProductsChecked = 0;
        let productsWithMissingData = 0;

        function processProduct(product, categoryName, subcategoryName, parentProductName = null) {
            if (!product || !product.name) return;

            totalProductsChecked++;
            const missing = {
                overview: [],
                specifications: [],
                library: []
            };

            // Check Overview
            const overview = product.overview || {};
            if (isMissing(overview.description)) missing.overview.push('Description');
            if (isMissing(overview.applications)) missing.overview.push('Applications');
            if (isMissing(overview.features)) missing.overview.push('Features');

            // Check Specifications
            const specs = product.specifications || {};
            if (isMissing(specs.mechanical)) missing.specifications.push('Mechanical');
            if (isMissing(specs.electrical)) missing.specifications.push('Electrical');
            if (isMissing(specs.product)) missing.specifications.push('Product');

            // Check Library
            const library = product.library || {};
            if (isMissing(library.datasheet)) missing.library.push('Datasheet');
            if (isMissing(library.documents)) missing.library.push('Documents');
            if (isMissing(library.executionFiles)) missing.library.push('Execution Files');

            // Images could be in library.images or top-level product.image
            const hasImage = !isMissing(product.image) || !isMissing(product.images) || !isMissing(library.images) || !isMissing(library.image);
            if (!hasImage) missing.library.push('Images of products');

            const isMissingAnything = missing.overview.length > 0 || missing.specifications.length > 0 || missing.library.length > 0;

            if (isMissingAnything) {
                productsWithMissingData++;
                auditResults.push({
                    category: categoryName,
                    subcategory: subcategoryName,
                    parentProduct: parentProductName,
                    productName: product.name,
                    missing
                });
            }

            // Process nested products if any
            if (product.products && Array.isArray(product.products)) {
                for (const nestedProduct of product.products) {
                    processProduct(nestedProduct, categoryName, subcategoryName, product.name);
                }
            }
        }

        for (const category of categories) {
            if (!category.items || !Array.isArray(category.items)) continue;

            for (const item of category.items) {
                if (!item.products || !Array.isArray(item.products)) continue;

                for (const product of item.products) {
                    processProduct(product, category.title, item.name);
                }
            }
        }

        const reportPathJson = path.resolve(__dirname, 'audit_report.json');
        fs.writeFileSync(reportPathJson, JSON.stringify(auditResults, null, 2));

        // Generate Markdown content
        let mdContent = '# Product Data Audit Report\n\n';
        mdContent += `**Total Products Checked:** ${totalProductsChecked}\n\n`;
        mdContent += `**Products with Missing Data:** ${productsWithMissingData}\n\n`;
        mdContent += '---\n\n';

        for (const res of auditResults) {
            mdContent += `### ${res.productName}\n`;
            mdContent += `- **Category Path:** ${res.category} > ${res.subcategory}${res.parentProduct ? ` > ${res.parentProduct}` : ''}\n`;
            if (res.missing.overview.length > 0) mdContent += `- **Missing Overview:** ${res.missing.overview.join(', ')}\n`;
            if (res.missing.specifications.length > 0) mdContent += `- **Missing Specifications:** ${res.missing.specifications.join(', ')}\n`;
            if (res.missing.library.length > 0) mdContent += `- **Missing Library:** ${res.missing.library.join(', ')}\n\n`;
        }

        const reportPathMd = path.resolve(__dirname, 'audit_report.md');
        fs.writeFileSync(reportPathMd, mdContent);

        console.log('--- AUDIT SUMMARY ---');
        console.log(`Total Products Checked: ${totalProductsChecked}`);
        console.log(`Products with missing data: ${productsWithMissingData}`);
        console.log(`Audit report generated and saved to:\n  - JSON: ${reportPathJson}\n  - Markdown: ${reportPathMd}`);

        // Print a few examples
        if (auditResults.length > 0) {
            console.log('\nSample of missing data (first 3 products):');
            auditResults.slice(0, 3).forEach(res => {
                console.log(`\nProduct: ${res.productName} (Category: ${res.category} > ${res.subcategory})`);
                if (res.missing.overview.length > 0) console.log(`  Missing Overview: ${res.missing.overview.join(', ')}`);
                if (res.missing.specifications.length > 0) console.log(`  Missing Specifications: ${res.missing.specifications.join(', ')}`);
                if (res.missing.library.length > 0) console.log(`  Missing Library: ${res.missing.library.join(', ')}`);
            });
        }

        mongoose.disconnect();
    } catch (error) {
        console.error('Error during audit:', error);
        process.exit(1);
    }
}

runAudit();
