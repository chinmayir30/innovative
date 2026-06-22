#!/usr/bin/env node
/**
 * upload_software.js
 *
 * Lightweight script to upload `Software.json` into MongoDB using MONGO_URI
 * from .env. Uses mongoose and performs upsert by `title` for each top-level
 * object in the JSON array. Supports --drop to wipe the target collection first
 * and --file / --collection CLI flags.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

const DEFAULT_FILE = path.join(__dirname, '..', 'Software.json');
const DEFAULT_COLLECTION = 'software';

const argv = require('minimist')(process.argv.slice(2));
const filePath = argv.file || argv.f || DEFAULT_FILE;
const collectionName = argv.collection || argv.c || DEFAULT_COLLECTION;
const doDrop = argv.drop || false;

async function main() {
  const MONGO_URI = process.env.MONGO_URI;
  if (!MONGO_URI) {
    console.error('MONGO_URI not set in environment. Add it to your .env file.');
    process.exit(1);
  }

  if (!fs.existsSync(filePath)) {
    console.error('Data file not found:', filePath);
    process.exit(1);
  }

  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    console.error('Failed to read file:', err.message);
    process.exit(1);
  }

  let data;
  try {
    data = JSON.parse(raw);
    if (!Array.isArray(data)) data = [data];
  } catch (err) {
    console.error('Invalid JSON in file:', err.message);
    process.exit(1);
  }

  console.log(`Connecting to MongoDB and writing ${data.length} document(s) to collection: ${collectionName}`);

  // Connect using default options — modern drivers do not accept the keepAlive option
  await mongoose.connect(MONGO_URI);

  // Flexible schema so we can insert arbitrary JSON
  const flexibleSchema = new mongoose.Schema({}, { strict: false });
  const Model = mongoose.model(collectionName, flexibleSchema, collectionName);

  try {
    if (doDrop) {
      console.log('Dropping existing collection (if present)...');
      try { await mongoose.connection.db.dropCollection(collectionName); } catch (e) {/* ignore if missing */}
    }

    for (const doc of data) {
      if (doc.title) {
        // Upsert by title
        const res = await Model.findOneAndUpdate({ title: doc.title }, doc, { upsert: true, new: true, setDefaultsOnInsert: true });
        console.log('Upserted:', res.title || res._id);
      } else {
        // Insert documents without title
        const res = await Model.create(doc);
        console.log('Inserted id:', res._id);
      }
    }

    console.log('Upload finished successfully.');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error while writing to DB:', err.message || err);
    await mongoose.disconnect();
    process.exit(1);
  }
}

main();
