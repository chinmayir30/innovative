const mongoose = require('mongoose');

// Need to match your database name from before. Assuming 'innovate_electronics' based on mongosh command
mongoose.connect('mongodb://localhost:27017/innovate_electronics')
  .then(async () => {
    // Basic schema for unified products to query
    const schema = new mongoose.Schema({}, { strict: false, collection: 'unifiedproducts' });
    const UnifiedProduct = mongoose.model('UnifiedProduct', schema);
    
    const doc = await UnifiedProduct.findOne({ title: 'Software' });
    if (doc) {
      console.log("Raw items in DB for Software:");
      console.log(JSON.stringify(doc.items.map(i => ({ name: i.name, image: i.image })), null, 2));
    } else {
      console.log("Not found");
    }
    process.exit(0);
  }).catch(err => {
    console.error(err);
    process.exit(1);
  });
