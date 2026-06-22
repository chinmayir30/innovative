const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

mongoose.connect(MONGO_URI)
  .then(async () => {
    const schema = new mongoose.Schema({}, { strict: false, collection: 'unifiedproducts' });
    const UnifiedProduct = mongoose.model('UnifiedProduct', schema);
    
    const doc = await UnifiedProduct.findOne({ title: 'RF & Microwave' });
    if (doc) {
      console.log("✅ RF & Microwave category found in DB");
      console.log(`Title: ${doc.title}`);
      console.log(`Subcategories count: ${doc.items ? doc.items.length : 0}`);
      if (doc.items && doc.items.length > 0) {
        console.log("Subcategories:");
        doc.items.forEach(item => {
          console.log(` - ${item.name} (${item.products ? item.products.length : 0} top-level products)`);
        });
      }
    } else {
      console.log("❌ NOT FOUND");
    }
    process.exit(0);
  }).catch(err => {
    console.error(err);
    process.exit(1);
  });
