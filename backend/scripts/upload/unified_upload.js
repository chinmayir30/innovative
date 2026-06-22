/**
 * UNIFIED UPLOAD SCRIPT
 * Pushes RF, T&M, and Software categories to MongoDB in one go.
 * Handles string-to-object transformation for specifications.
 * 
 * Usage: node backend/scripts/unified_upload.js
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load env vars
const BASE_DIR = path.resolve(__dirname, '../../..');
dotenv.config({ path: path.join(BASE_DIR, 'backend/.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!MONGO_URI) {
    console.error('Error: MONGO_URI not found. Set it in backend/.env');
    process.exit(1);
}

const UnifiedProductSchema = new mongoose.Schema({
  title: { type: String, required: true, unique: true },
  headerImage: { type: String },
  description: { type: String },
  items: [{
    name: { type: String, required: true },
    image: { type: String },
    description: { type: String },
    overview: mongoose.Schema.Types.Mixed,
    products: [mongoose.Schema.Types.Mixed]
  }]
}, { timestamps: true });

const UnifiedProduct = mongoose.models.UnifiedProduct || mongoose.model('UnifiedProduct', UnifiedProductSchema);

const connectDB = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log(`Connected to MongoDB`);
    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    }
};

const transformSpecs = (specs) => {
    if (!specs) return { electrical: [], mechanical: [], table: { headers: [], rows: [] } };
    
    const electrical = [];
    if (Array.isArray(specs.electrical)) {
        specs.electrical.forEach(s => {
            if (typeof s === 'string') {
                const parts = s.split(':');
                if (parts.length > 1) {
                    electrical.push({ parameter: parts[0].trim(), specification: parts.slice(1).join(':').trim() });
                } else {
                    electrical.push({ parameter: 'Spec', specification: s.trim() });
                }
            } else {
                electrical.push(s);
            }
        });
    }

    const mechanical = [];
    if (Array.isArray(specs.mechanical)) {
        specs.mechanical.forEach(s => {
            if (typeof s === 'string') {
                const parts = s.split(':');
                if (parts.length > 1) {
                    mechanical.push({ item: parts[0].trim(), body: parts.slice(1).join(':').trim() });
                } else {
                    mechanical.push({ item: 'Mechanical', body: s.trim() });
                }
            } else {
                mechanical.push(s);
            }
        });
    }

    return {
        electrical,
        mechanical,
        table: specs.table || { headers: [], rows: [] },
        product: specs.product || []
    };
};

const processProduct = (p) => {
    return {
        name: p.name,
        image: p.image || '',
        overview: {
            description: p.overview?.description || '',
            features: Array.isArray(p.overview?.features) ? p.overview.features.join('\n') : (p.overview?.features || ''),
            applications: p.overview?.applications || []
        },
        specifications: transformSpecs(p.specifications),
        library: {
            datasheet: p.library?.datasheet || '',
            documents: p.library?.documents || [],
            executionFiles: p.library?.executionFiles || []
        },
        products: Array.isArray(p.products) ? p.products.map(processProduct) : []
    };
};

const importAll = async () => {
    await connectDB();
    
    const files = [
        { name: 'RF & Microwave', path: path.join(BASE_DIR, 'backend/data/rfnmcOG copy.json') },
        { name: 'Test and Measurement', path: path.join(BASE_DIR, 'backend/data/tnm_enriched.json') },
        { name: 'Software', path: path.join(BASE_DIR, 'backend/data/Software_enriched.json') }
    ];

    for (const f of files) {
        if (!fs.existsSync(f.path)) {
            console.log(`Skipping ${f.name}, file not found: ${f.path}`);
            continue;
        }

        console.log(`\n📂 Processing ${f.name}...`);
        const data = JSON.parse(fs.readFileSync(f.path, 'utf-8'));
        
        for (const cat of data) {
            console.log(`🏷️  Uploading Category: ${cat.title}`);
            
            const items = cat.items.map(item => ({
                name: item.name,
                image: item.image || '',
                description: item.description || '',
                overview: item.overview || {},
                products: (item.products || []).map(processProduct)
            }));

            await UnifiedProduct.findOneAndUpdate(
                { title: cat.title },
                {
                    title: cat.title,
                    headerImage: cat.headerImage || '',
                    description: cat.description || '',
                    items: items
                },
                { upsert: true, new: true }
            );
            console.log(`✅ ${cat.title} synced.`);
        }
    }

    console.log('\n🚀 ALL DATA SYNCED TO MONGODB!');
    process.exit();
};

importAll();
