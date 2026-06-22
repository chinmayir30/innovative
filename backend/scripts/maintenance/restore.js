const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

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
}, { timestamps: true, strict: false });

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

const restoreBackup = async () => {
    const backupPath = process.argv[2];
    if (!backupPath) {
        console.error('Usage: node restore.js <path-to-backup-json>');
        console.error('Example: node restore.js ../backups/backup-2026-05-15/unifiedproducts.json');
        process.exit(1);
    }

    await connectDB();
    
    if (!fs.existsSync(backupPath)) {
        console.error(`Backup file not found: ${backupPath}`);
        process.exit(1);
    }

    try {
        console.log(`Reading backup file from ${backupPath}...`);
        const data = JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
        
        console.log(`Dropping existing UnifiedProduct collection...`);
        await UnifiedProduct.deleteMany({});
        
        console.log(`Restoring ${data.length} categories from backup...`);
        await UnifiedProduct.insertMany(data);
        
        console.log(`✅ Restore completed successfully!`);
    } catch (error) {
        console.error(`❌ Restore failed: ${error.message}`);
    } finally {
        process.exit();
    }
};

restoreBackup();
