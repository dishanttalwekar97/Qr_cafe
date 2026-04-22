const bcrypt = require('bcryptjs');

const SuperAdmin = require('../models/SuperAdmin');

const shouldRunBootstrap = () => {
  const setting = String(process.env.SUPER_ADMIN_BOOTSTRAP_ON_START || 'true').toLowerCase();
  return setting !== 'false';
};

const bootstrapSuperAdminOnStart = async () => {
  if (!shouldRunBootstrap()) {
    return;
  }

  const superAdminUsername = String(process.env.SUPER_ADMIN_USERNAME || 'superadmin').trim();
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD || 'superadmin123';

  if (!superAdminUsername || !superAdminPassword) {
    console.log(
      'Super admin bootstrap skipped (SUPER_ADMIN_USERNAME or SUPER_ADMIN_PASSWORD not set).'
    );
    return;
  }

  const hashedPassword = await bcrypt.hash(superAdminPassword, 10);
  const existingSuperAdmin = await SuperAdmin.findOne({ username: superAdminUsername });

  if (existingSuperAdmin) {
    existingSuperAdmin.password = hashedPassword;
    await existingSuperAdmin.save();
    console.log(`Super admin bootstrap: password synced for '${superAdminUsername}'.`);
    return;
  }

  await SuperAdmin.create({
    username: superAdminUsername,
    password: hashedPassword,
  });
  console.log(`Super admin bootstrap: created '${superAdminUsername}'.`);
};

module.exports = bootstrapSuperAdminOnStart;
