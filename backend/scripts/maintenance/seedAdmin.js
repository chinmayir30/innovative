require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Admin = require('../../models/Admin');
const connectDB = require('../../config/database');

const seedAdmin = async () => {
    try {
        await connectDB();

        const adminExists = await Admin.findOne({ username: 'admin' });
        if (adminExists) {
            console.log('Admin user "admin" already exists.');
        } else {
            const newAdmin = new Admin({
                username: 'admin',
                email: 'admin@example.com',
                password: 'admin123', // Min 6 chars
                role: 'super_admin'
            });
            await newAdmin.save();
            console.log('Default admin user created: admin / admin');
        }
        process.exit(0);
    } catch (error) {
        console.error('Error seeding admin:', error);
        process.exit(1);
    }
};

seedAdmin();
