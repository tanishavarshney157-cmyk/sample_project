import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Role, User } from '../models/index.js';
import { ensureDefaultRoles } from '../services/authService.js';

async function main() {
  const email = process.env.ADMIN_EMAIL || process.argv[2];
  const password = process.env.ADMIN_PASSWORD || process.argv[3];
  const name = process.env.ADMIN_NAME || process.argv[4] || 'VASTA Super Admin';

  if (!email || !password) {
    console.error(
      'Usage: ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=StrongPassword123! npm run create-admin'
    );
    process.exit(1);
  }

  if (password.length < 10) {
    console.error('Admin password must be at least 10 characters long.');
    process.exit(1);
  }

  await connectDatabase();
  await ensureDefaultRoles();

  const superAdminRole = await Role.findOne({ name: 'super_admin' });
  if (!superAdminRole) throw new Error('super_admin role missing');

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  const passwordHash = await bcrypt.hash(password, 12);

  if (existing) {
    existing.passwordHash = passwordHash;
    existing.roleId = superAdminRole._id;
    existing.roleName = 'super_admin';
    existing.emailVerified = true;
    existing.status = 'active';
    await existing.save();
    console.log(`Updated existing user ${existing.email} as super_admin.`);
  } else {
    const created = await User.create({
      name,
      email: email.toLowerCase().trim(),
      passwordHash,
      authProviders: ['password'],
      roleId: superAdminRole._id,
      roleName: 'super_admin',
      emailVerified: true,
      status: 'active',
    });
    console.log(`Created super_admin user: ${created.email}`);
  }

  await disconnectDatabase();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
