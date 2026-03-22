const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');

const shouldRunBootstrap = () => {
  const setting = String(process.env.ADMIN_BOOTSTRAP_ON_START || 'true').toLowerCase();
  return setting !== 'false';
};

const bootstrapAdminOnStart = async () => {
  if (!shouldRunBootstrap()) {
    return;
  }

  const adminUsername = String(process.env.ADMIN_USERNAME || '').trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (!adminUsername || !adminPassword) {
    // eslint-disable-next-line no-console
    console.log('ℹ️ Admin bootstrap skipped (ADMIN_USERNAME or ADMIN_PASSWORD not set).');
    return;
  }

  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  const existingAdmin = await Admin.findOne({ username: adminUsername });

  if (existingAdmin) {
    existingAdmin.password = hashedPassword;
    await existingAdmin.save();
    // eslint-disable-next-line no-console
    console.log(`✅ Admin bootstrap: password synced for '${adminUsername}'.`);
    return;
  }

  await Admin.create({
    username: adminUsername,
    password: hashedPassword,
  });
  // eslint-disable-next-line no-console
  console.log(`✅ Admin bootstrap: created '${adminUsername}'.`);
};

module.exports = bootstrapAdminOnStart;
