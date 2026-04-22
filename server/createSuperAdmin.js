const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

const SuperAdmin = require('./models/SuperAdmin');

dotenv.config();

const createOrResetSuperAdmin = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is required in environment variables.');
    }

    const superAdminUsername = String(
      process.env.SUPER_ADMIN_USERNAME || 'superadmin'
    ).trim();
    const superAdminPassword =
      process.env.SUPER_ADMIN_PASSWORD || 'superadmin123';

    if (!superAdminUsername || !superAdminPassword) {
      throw new Error(
        'SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD must be non-empty.'
      );
    }

    await mongoose.connect(process.env.MONGO_URI);

    const hashedPassword = await bcrypt.hash(superAdminPassword, 10);

    const existing = await SuperAdmin.findOne({ username: superAdminUsername });

    if (existing) {
      existing.password = hashedPassword;
      await existing.save();
      // eslint-disable-next-line no-console
      console.log(`Updated password for super admin: ${superAdminUsername}`);
    } else {
      await SuperAdmin.create({
        username: superAdminUsername,
        password: hashedPassword,
      });
      // eslint-disable-next-line no-console
      console.log(`Created super admin: ${superAdminUsername}`);
    }

    const count = await SuperAdmin.countDocuments();
    // eslint-disable-next-line no-console
    console.log(`Total super admin accounts: ${count}`);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('create-super-admin failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
};

createOrResetSuperAdmin();
