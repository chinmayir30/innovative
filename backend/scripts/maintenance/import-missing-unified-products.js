const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const UnifiedProduct = require('../../models/UnifiedProduct');

const BACKEND_DIR = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(BACKEND_DIR, '.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const backupPath = path.join(BACKEND_DIR, 'backups/backup-2026-04-24T21-03-39-158Z/unifiedproducts.json');

const normalizeTitle = (value) => String(value || '').trim().toLowerCase();

const run = async () => {
  if (!MONGO_URI) {
    throw new Error('MONGO_URI not found. Set MONGO_URI before running this script.');
  }

  const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  if (!Array.isArray(backupData)) {
    throw new Error(`Backup file must contain an array: ${backupPath}`);
  }

  await mongoose.connect(MONGO_URI);

  const existing = await UnifiedProduct.find({}, { title: 1 }).lean();
  const existingTitles = new Set(existing.map((doc) => normalizeTitle(doc.title)));

  let inserted = 0;
  let skipped = 0;

  for (const category of backupData) {
    const titleKey = normalizeTitle(category.title);
    if (!titleKey) {
      skipped += 1;
      continue;
    }

    if (existingTitles.has(titleKey)) {
      console.log(`Skipping existing category: ${category.title}`);
      skipped += 1;
      continue;
    }

    const cleanCategory = { ...category };
    delete cleanCategory._id;
    delete cleanCategory.__v;

    await UnifiedProduct.create(cleanCategory);
    existingTitles.add(titleKey);
    inserted += 1;
    console.log(`Inserted missing category: ${category.title}`);
  }

  const finalCategories = await UnifiedProduct.find({}, { title: 1, items: 1 }).lean();
  console.log(`Done. Inserted: ${inserted}. Skipped: ${skipped}. Total categories: ${finalCategories.length}.`);
  finalCategories.forEach((category) => {
    console.log(`- ${category.title}: ${(category.items || []).length} subcategories`);
  });
};

run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });

