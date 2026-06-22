const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../../.env') });
const UnifiedProduct = require('../../models/UnifiedProduct');

(async () => {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  const category = await UnifiedProduct.findOne({ title: 'RF & Microwave' }).lean();
  console.log('category found:', !!category);
  const ampl = category.items.find(i => i.name === 'AMPLIFIER Products');
  console.log('AMPLIFIER image direct=', ampl.image);
  const gaN = ampl.products.find(p => p.name === 'GaN Radar Lineup (L, S & C Band)');
  console.log('GaN image direct=', gaN.image);
  if (gaN.products && gaN.products.length) {
    console.log('Child0 image direct=', gaN.products[0].image);
  }
  await mongoose.disconnect();
})();
