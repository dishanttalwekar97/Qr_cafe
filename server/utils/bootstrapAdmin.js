const bcrypt = require('bcryptjs');

const Admin = require('../models/Admin');
const Tenant = require('../models/Tenant');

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
  const cafeName = String(process.env.ADMIN_CAFE_NAME || 'Main Cafe').trim();
  const cafeCode = String(process.env.ADMIN_CAFE_CODE || 'main-cafe')
    .trim()
    .toLowerCase();

  if (!adminUsername || !adminPassword || !cafeName || !cafeCode) {
    console.log(
      'Admin bootstrap skipped (ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_CAFE_NAME, or ADMIN_CAFE_CODE not set).'
    );
    return;
  }

  let tenant = await Tenant.findOne({ cafeCode });
  if (!tenant) {
    tenant = await Tenant.create({ name: cafeName, cafeCode });
    console.log(`Admin bootstrap: created tenant '${tenant.name}'.`);
  } else if (tenant.name !== cafeName) {
    tenant.name = cafeName;
    await tenant.save();
  }

  const hashedPassword = await bcrypt.hash(adminPassword, 10);
  const existingAdmin = await Admin.findOne({ username: adminUsername });

  if (existingAdmin) {
    existingAdmin.password = hashedPassword;
    existingAdmin.tenantId = tenant._id;
    await existingAdmin.save();
    console.log(`Admin bootstrap: password synced for '${adminUsername}'.`);
    return;
  }

  await Admin.create({
    username: adminUsername,
    password: hashedPassword,
    tenantId: tenant._id,
  });
  console.log(`Admin bootstrap: created '${adminUsername}'.`);
};

module.exports = bootstrapAdminOnStart;
