const mongoose = require('mongoose');

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!MONGO_URI) {
    console.error('Error: MONGO_URI not found. Set it in backend/.env');
    process.exit(1);
}

mongoose.connect(MONGO_URI).then(async () => {
  const Product = require('../../models/UnifiedProduct');

  // Find RF & Microwave
  const rfmw = await Product.findOne({ title: { $regex: /RF.*Microwave/i } });
  if (rfmw) {
    // Find Filters
    const filtersCat = rfmw.items.find(i => i.name && i.name.toLowerCase().includes('filter'));
    if (filtersCat) {
      console.log('=== Verifying FILTER Products images ===\n');

      for (const subProd of filtersCat.products) {
        console.log('\n---', subProd.name, '---');
        console.log('Sub-product image:', subProd.image);

        if (subProd.products && subProd.products.length > 0) {
          console.log('Nested products:', subProd.products.length);

          // Check if all nested products have the correct image
          const wrongImages = subProd.products.filter(p => p.image !== subProd.image);
          if (wrongImages.length > 0) {
            console.log('Products with WRONG images:', wrongImages.length);
            wrongImages.slice(0, 3).forEach(p => {
              console.log(`  - ${p.name}: ${p.image} (should be ${subProd.image})`);
            });
          } else {
            console.log('All nested products have correct image!');
          }

          // Show first 2 as sample
          console.log('Sample:');
          subProd.products.slice(0, 2).forEach(p => {
            console.log(`  - ${p.name}: ${p.image}`);
          });
        }
      }
    }
  }

  mongoose.disconnect();
}).catch(e => console.error(e));
