/**
 * Validates MONGO_URI, seeds admin, optionally imports product data.
 * Usage (from backend/):
 *   node scripts/maintenance/setup-atlas.js
 *   node scripts/maintenance/setup-atlas.js --sync-products
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { spawn } = require('child_process');
const path = require('path');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const syncProducts = process.argv.includes('--sync-products');

async function main() {
  if (!MONGO_URI || MONGO_URI.includes('<username>') || MONGO_URI.includes('localhost:27017')) {
    console.error('\n❌ MONGO_URI is not configured for MongoDB Atlas.');
    console.error('   Edit backend/.env and set MONGO_URI to your Atlas connection string, e.g.:');
    console.error('   MONGO_URI=mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/innovatelectronics\n');
    process.exit(1);
  }

  console.log('Connecting to MongoDB Atlas...');
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 15000 });
    console.log(`✅ Connected: ${mongoose.connection.host}`);
    console.log(`   Database: ${mongoose.connection.name}`);
  } catch (err) {
    console.error('\n❌ Connection failed:', err.message);
    console.error('\nCommon fixes:');
    console.error('  • Replace <password> in the URI with your database user password');
    console.error('  • URL-encode special characters in the password (@ → %40, # → %23, etc.)');
    console.error('  • In Atlas → Network Access → Add IP Address → Allow Access from Anywhere (0.0.0.0/0) for dev');
    process.exit(1);
  }

  await mongoose.disconnect();

  const run = (script) =>
    new Promise((resolve, reject) => {
      const child = spawn('node', [script], {
        cwd: path.join(__dirname, '../..'),
        stdio: 'inherit',
        shell: true,
      });
      child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${script} exited with ${code}`))));
    });

  console.log('\nSeeding admin user...');
  await run('scripts/maintenance/seedAdmin.js');

  if (syncProducts) {
    console.log('\nImporting product catalog (this may take a few minutes)...');
    await run('scripts/upload/unified_upload.js');
  }

  console.log('\n✅ Atlas setup complete.');
  console.log('   Website: http://localhost:5000');
  console.log('   Admin:   http://localhost:5000/html/employeezone.html');
  console.log('   Login:   admin / admin123  (change after first login)\n');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
