const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

const Admin = require('./models/Admin');
const Tenant = require('./models/Tenant');

dotenv.config();

const createOrResetAdmin = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is required in environment variables.');
    }

    const adminUsername = String(process.env.ADMIN_USERNAME || '').trim();
    const adminPassword = process.env.ADMIN_PASSWORD || '';
    const cafeName = String(process.env.ADMIN_CAFE_NAME || 'Main Cafe').trim();
    const cafeCode = String(process.env.ADMIN_CAFE_CODE || 'main-cafe')
      .trim()
      .toLowerCase();

    if (!adminUsername || !adminPassword || !cafeName || !cafeCode) {
      throw new Error(
        'ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_CAFE_NAME and ADMIN_CAFE_CODE are required.'
      );
    }

    await mongoose.connect(process.env.MONGO_URI);

    let tenant = await Tenant.findOne({ cafeCode });
    if (!tenant) {
      tenant = await Tenant.create({ name: cafeName, cafeCode });
    } else if (tenant.name !== cafeName) {
      tenant.name = cafeName;
      await tenant.save();
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    const existing = await Admin.findOne({ username: adminUsername });

    if (existing) {
      existing.password = hashedPassword;
      existing.tenantId = tenant._id;
      await existing.save();
      console.log(`Updated password for admin: ${adminUsername}`);
    } else {
      await Admin.create({
        username: adminUsername,
        password: hashedPassword,
        tenantId: tenant._id,
      });
      console.log(`Created admin: ${adminUsername}`);
    }

    const count = await Admin.countDocuments();
    console.log(`Total admin accounts: ${count}`);
    console.log(`Tenant linked: ${tenant.name} (${tenant.cafeCode})`);
  } catch (error) {
    console.error('create-admin failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
};

createOrResetAdmin();
