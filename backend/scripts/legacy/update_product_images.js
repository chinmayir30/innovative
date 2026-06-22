const mongoose = require('mongoose');

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!MONGO_URI) {
    console.error('Error: MONGO_URI not found. Set it in backend/.env');
    process.exit(1);
}

// Map sub-product names to their NO BG images
const categoryImageMapping = {
  'Band-Reject Filters': 'Band reject filter images_no_bg.png',
  'Ceramic Filters': 'Filter-Group-Product-Image_no_bg.png',
  'Diplexer Filters': 'Diplexers images_no_bg.png',
  'Highpass Filters': 'Filter-Group-Product-Image_no_bg.png',
  'Lowpass Filters': 'Low pass filter Image_no_bg.png',
  'Multiplexer Filters': 'Multiplexers images_no_bg.png',
  'Tubular Lowpass Filters': 'Tubular Filter Image_no_bg.png',
  'Tunable Filters': 'Tunable Filter Image_no_bg.png',
  'Band-Pass Filters': 'Band pass filter images_no_bg.png'
};

mongoose.connect(MONGO_URI).then(async () => {
  const Product = require('../../models/UnifiedProduct');

  // Find RF & Microwave
  const rfmw = await Product.findOne({ title: { $regex: /RF.*Microwave/i } });
  if (!rfmw) {
    console.log('RF & Microwave not found');
    process.exit(1);
  }

  // Find Filters
  const filtersCat = rfmw.items.find(i => i.name && i.name.toLowerCase().includes('filter'));
  if (!filtersCat) {
    console.log('FILTER Products not found');
    process.exit(1);
  }

  console.log('=== Updating filter product images to NO_BG versions ===\n');

  let totalUpdated = 0;

  for (const subProd of filtersCat.products) {
    const categoryImage = categoryImageMapping[subProd.name];
    if (!categoryImage) {
      console.log(`Skipping ${subProd.name} - no mapping found`);
      continue;
    }

    console.log(`\n--- ${subProd.name} ---`);
    console.log(`  Current image: "${subProd.image}"`);
    console.log(`  New image: "${categoryImage}"`);

    // Update the sub-product image
    if (subProd.image !== categoryImage) {
      const oldImage = subProd.image;
      subProd.image = categoryImage;
      console.log(`  Sub-product image: ${oldImage} -> ${categoryImage}`);
    }

    // Update nested products
    if (subProd.products && subProd.products.length > 0) {
      let updated = 0;
      subProd.products.forEach(p => {
        if (p.image !== categoryImage) {
          const oldImage = p.image;
          p.image = categoryImage;
          console.log(`  ${p.name}: "${oldImage}" -> "${categoryImage}"`);
          updated++;
          totalUpdated++;
        }
      });
      if (updated > 0) {
        console.log(`  Updated ${updated} products`);
      }
    }
  }

  // Mark as modified and save
  rfmw.markModified('items');
  await rfmw.save();

  console.log(`\n=== Total products updated: ${totalUpdated} ===`);

  mongoose.disconnect();
  process.exit(0);
}).catch(e => {
  console.error(e);
  process.exit(1);
});
