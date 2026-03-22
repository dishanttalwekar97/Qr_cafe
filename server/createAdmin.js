const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

const Admin = require('./models/Admin');

dotenv.config();

const createOrResetAdmin = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is required in environment variables.');
    }

    const adminUsername = String(process.env.ADMIN_USERNAME || '').trim();
    const adminPassword = process.env.ADMIN_PASSWORD || '';

    if (!adminUsername || !adminPassword) {
      throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD are required.');
    }

    await mongoose.connect(process.env.MONGO_URI);

    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    const existing = await Admin.findOne({ username: adminUsername });

    if (existing) {
      existing.password = hashedPassword;
      await existing.save();
      // eslint-disable-next-line no-console
      console.log(`✅ Updated password for admin: ${adminUsername}`);
    } else {
      await Admin.create({
        username: adminUsername,
        password: hashedPassword,
      });
      // eslint-disable-next-line no-console
      console.log(`✅ Created admin: ${adminUsername}`);
    }

    const count = await Admin.countDocuments();
    // eslint-disable-next-line no-console
    console.log(`Total admin accounts: ${count}`);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('❌ create-admin failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
};

createOrResetAdmin();
