const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

const normalizeName = (name) => {
  if (!name) return '';
  return name.toLowerCase().replace(/ & /g, 'and').replace(/\s+/g, '').replace(/&/g, 'and');
};

mongoose.connect(MONGO_URI)
  .then(async () => {
    const schema = new mongoose.Schema({}, { strict: false, collection: 'unifiedproducts' });
    const UnifiedProduct = mongoose.model('UnifiedProduct', schema);
    
    const doc = await UnifiedProduct.findOne({ title: 'RF & Microwave' }).lean();
    if (doc) {
      console.log(`Category: ${doc.title}`);
      const categoryKey = doc.title.toLowerCase().replace(/ & /g, 'and').replace(/\s+/g, '');
      console.log(`Category Key: "${categoryKey}"`);
      
      doc.items.forEach(item => {
        const norm = normalizeName(item.name);
        console.log(` - Item: "${item.name}" -> Normalized: "${norm}"`);
      });
    } else {
      console.log("Category NOT FOUND");
    }
    process.exit(0);
  }).catch(err => {
    console.error(err);
    process.exit(1);
  });
