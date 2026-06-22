const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

const envPath = path.join(__dirname, '../../.env');
dotenv.config({ path: envPath });

const UnifiedProduct = require('../../models/UnifiedProduct');
const uri = process.env.MONGO_URI || process.env.MONGODB_URI;

if (!uri) {
  console.error('MONGO_URI or MONGODB_URI is not set in backend/.env');
  process.exit(1);
}

const oldImage = 'rf_assets/Amplifiers/images/Amplifier GaN_RadarLineup_L,S&C Band.png';
const newImage = 'rf_assets/Amplifiers/images/Amplifier SSPA Ku Band.jpeg';

async function updateNode(node) {
  let count = 0;
  if (!node || typeof node !== 'object') return count;
  if (node.image === oldImage) {
    node.image = newImage;
    count += 1;
  }

  if (Array.isArray(node.products)) {
    for (const product of node.products) {
      count += await updateNode(product);
    }
  }
  return count;
}

(async () => {
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  const category = await UnifiedProduct.findOne({ title: 'RF & Microwave' });
  if (!category) {
    console.error('Category RF & Microwave not found');
    await mongoose.disconnect();
    process.exit(1);
  }

  let totalUpdates = 0;
  for (const item of category.items) {
    if (item.name === 'AMPLIFIER Products') {
      if (item.image === oldImage) {
        item.image = newImage;
        totalUpdates += 1;
      }
      totalUpdates += await updateNode(item);
    }
  }

  if (totalUpdates > 0) {
    await category.save();
  }

  console.log('Live DB updates applied:', totalUpdates);
  await mongoose.disconnect();
  process.exit(0);
})();
