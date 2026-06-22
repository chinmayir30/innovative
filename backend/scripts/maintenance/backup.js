require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const backup = async () => {
  try {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
      console.error('Error: MONGO_URI not found in .env file');
      process.exit(1);
    }

    console.log('Connecting to MongoDB...');
    await mongoose.connect(uri);
    console.log('Connected successfully!');

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = path.join(__dirname, '../../backups', `backup-${timestamp}`);

    if (!fs.existsSync(path.join(__dirname, '../../backups'))) {
      fs.mkdirSync(path.join(__dirname, '../../backups'));
    }
    fs.mkdirSync(backupDir);

    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log(`Found ${collections.length} collections. Starting backup...`);

    for (const collection of collections) {
      const name = collection.name;
      console.log(`Backing up collection: ${name}...`);
      
      const data = await mongoose.connection.db.collection(name).find({}).toArray();
      const filePath = path.join(backupDir, `${name}.json`);
      
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      console.log(`Saved ${data.length} documents to ${name}.json`);
    }

    console.log(`\nBackup completed successfully!`);
    console.log(`Backup location: ${backupDir}`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Backup failed:', error);
    process.exit(1);
  }
};

backup();
