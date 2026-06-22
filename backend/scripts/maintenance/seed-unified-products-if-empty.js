const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const UnifiedProduct = require('../../models/UnifiedProduct');
const Blog = require('../../models/Blog');
const Event = require('../../models/Event');
const Testimonial = require('../../models/Testimonial');

const BASE_DIR = path.resolve(__dirname, '../../..');
dotenv.config({ path: path.join(BASE_DIR, 'backend/.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const backupDir = path.join(BASE_DIR, 'backend/backups/backup-2026-04-24T21-03-39-158Z');

const seedTargets = [
  {
    label: 'unified product categories',
    model: UnifiedProduct,
    file: 'unifiedproducts.json'
  },
  {
    label: 'blogs',
    model: Blog,
    file: 'blogs.json'
  },
  {
    label: 'events',
    model: Event,
    file: 'events.json'
  },
  {
    label: 'testimonials',
    model: Testimonial,
    file: 'testimonials.json'
  }
];

const loadBackupData = (backupPath) => {
  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${backupPath}`);
  }

  const data = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  if (!Array.isArray(data)) {
    throw new Error(`Backup file does not contain an array: ${backupPath}`);
  }

  return data;
};

const seedIfEmpty = async () => {
  if (!MONGO_URI) {
    throw new Error('MONGO_URI not found. Set it in backend/.env or the container environment.');
  }

  await mongoose.connect(MONGO_URI);

  for (const target of seedTargets) {
    const existingCount = await target.model.countDocuments();
    if (existingCount > 0) {
      console.log(`${target.label} already seeded (${existingCount} records). Skipping.`);
      continue;
    }

    const backupPath = path.join(backupDir, target.file);
    const data = loadBackupData(backupPath);
    if (data.length === 0) {
      console.log(`No ${target.label} found in ${backupPath}. Skipping.`);
      continue;
    }

    await target.model.insertMany(data);
    console.log(`Seeded ${data.length} ${target.label} from ${backupPath}.`);
  }
};

seedIfEmpty()
  .catch((error) => {
    console.error(`Unified product seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
