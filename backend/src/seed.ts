import 'dotenv/config';
import prisma from './lib/prisma';
import bcrypt from 'bcryptjs';

async function main() {
  // Permissions for ALL application pages & modules
  const modules = [
    'dashboard',
    'clients',
    'client-works',
    'enquiries',
    'tasks',
    'task-groups',
    'works',
    'reports',
    'quotations',
    'payments',
    'products',
    'calendar',
    'attendance',
    'activity-logs',
    'notifications',
    'files',
    'users',
    'roles',
    'credentials',
    'social-media',
  ];
  const actions = ['view', 'create', 'edit', 'delete'];

  const permissionsData = modules.flatMap((m) =>
    actions.map((a) => ({ module: m, action: a, description: `${a} ${m}` }))
  );

  for (const p of permissionsData) {
    await prisma.permission.upsert({
      where: { module_action: { module: p.module, action: p.action } },
      update: { description: p.description },
      create: p,
    });
  }

  const allPerms = await prisma.permission.findMany();

  /**
   * Create a built-in role. Default permissions are applied ONLY when the role is first created,
   * so edits made on the Roles & Permissions page survive redeploys (this seed runs on every container start).
   * Admin is the exception: it always gets every permission, including modules added in newer versions.
   */
  async function ensureRole(name: string, description: string, perms: { id: number }[], alwaysSync = false) {
    const existing = await prisma.role.findUnique({ where: { name } });
    const role = existing ?? (await prisma.role.create({ data: { name, description } }));
    if (!existing || alwaysSync) {
      await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
      await prisma.rolePermission.createMany({
        data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
        skipDuplicates: true,
      });
    }
    return role;
  }

  const adminRole = await ensureRole('admin', 'Full system access', allPerms, true);

  // Manager - everything except user & role administration
  const managerRole = await ensureRole(
    'manager',
    'Manage all operations',
    allPerms.filter((p) => !['users', 'roles'].includes(p.module))
  );

  // Employee - day-to-day work: tasks, works, reports, enquiries, clients, social media, attendance
  const employeeRole = await ensureRole(
    'employee',
    'Task and report access',
    allPerms.filter(
      (p) =>
        ['tasks', 'task-groups', 'works', 'reports', 'enquiries', 'clients', 'client-works', 'calendar', 'attendance', 'notifications', 'files', 'social-media'].includes(p.module) &&
        ['view', 'create', 'edit'].includes(p.action)
    )
  );

  // Accountant - finance + client lookups (+ own attendance and calendar, since every login is checked in)
  const accountantRole = await ensureRole(
    'accountant',
    'Financial access',
    allPerms.filter(
      (p) =>
        ['payments', 'quotations', 'products', 'clients', 'dashboard'].includes(p.module) ||
        (['attendance', 'calendar', 'notifications', 'files'].includes(p.module) && ['view', 'create', 'edit'].includes(p.action))
    )
  );

  // Ensure an admin user exists (credentials can be set via ADMIN_EMAIL / ADMIN_PASSWORD)
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@webbeacrm.com').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const adminExists = await prisma.user.findFirst({ where: { roleId: adminRole.id } });
  if (!adminExists) {
    await prisma.user.create({
      data: {
        name: 'Admin User',
        email: adminEmail,
        password: await bcrypt.hash(adminPassword, 10),
        phone: '9876543210',
        roleId: adminRole.id,
      },
    });
    console.log(`Created admin user ${adminEmail}${process.env.ADMIN_PASSWORD ? '' : ' with the DEFAULT password - change it after first login!'}`);
  }

  // Optional demo users so every role can be tried out (SEED_DEMO_USERS=true). Never enable in production.
  if (process.env.SEED_DEMO_USERS === 'true') {
    const demo = [
      { name: 'Manager User', email: 'manager@webbeacrm.com', password: 'manager123', roleId: managerRole.id },
      { name: 'Employee User', email: 'employee@webbeacrm.com', password: 'employee123', roleId: employeeRole.id },
      { name: 'Accountant User', email: 'accountant@webbeacrm.com', password: 'accountant123', roleId: accountantRole.id },
    ];
    for (const u of demo) {
      const found = await prisma.user.findUnique({ where: { email: u.email } });
      if (!found) {
        await prisma.user.create({ data: { ...u, password: await bcrypt.hash(u.password, 10) } });
        console.log(`Created demo user ${u.email}`);
      }
    }
  }

  console.log('✅ System permissions & roles synchronized successfully (no dummy data created)');
}

main().catch(console.error).finally(() => prisma.$disconnect());
