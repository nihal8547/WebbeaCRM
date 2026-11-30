import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, authorize, clearAuthCache, AuthRequest } from '../middleware/auth';

// Built-in roles drive server-side logic (e.g. employees only see their own tasks), so they cannot be renamed.
const SYSTEM_ROLES = ['admin', 'manager', 'employee', 'accountant'];

const router = Router();
router.use(authenticate);

router.get('/', async (_req: AuthRequest, res: Response) => {
  const roles = await prisma.role.findMany({
    include: { permissions: { include: { permission: true } } },
  });
  res.json(roles);
});

router.get('/permissions', async (_req: AuthRequest, res: Response) => {
  const permissions = await prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { action: 'asc' }] });
  res.json(permissions);
});

router.post('/', authorize('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { description } = req.body;
    const name = String(req.body.name || '').trim().toLowerCase();
    const permissionIds: number[] = Array.isArray(req.body.permissionIds) ? req.body.permissionIds : [];
    if (!name) return res.status(400).json({ message: 'Role name is required' });
    const role = await prisma.role.create({
      data: {
        name,
        description,
        permissions: {
          create: permissionIds.map((id) => ({ permissionId: Number(id) })),
        },
      },
      include: { permissions: { include: { permission: true } } },
    });
    res.json(role);
  } catch (err: any) {
    if (err.code === 'P2002') return res.status(400).json({ message: 'A role with this name already exists' });
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', authorize('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { description } = req.body;
    const id = Number(req.params.id);
    const existing = await prisma.role.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Role not found' });

    const isSystem = SYSTEM_ROLES.includes(existing.name);
    const requested = String(req.body.name ?? existing.name).trim().toLowerCase();
    if (isSystem && requested !== existing.name) {
      return res.status(400).json({ message: `The built-in "${existing.name}" role cannot be renamed` });
    }
    const permissionIds: number[] = Array.isArray(req.body.permissionIds) ? req.body.permissionIds : [];

    // Admin always has full access in code; keep its stored permissions complete so the UI matches
    let finalIds = permissionIds.map(Number);
    if (existing.name === 'admin') {
      finalIds = (await prisma.permission.findMany({ select: { id: true } })).map((p) => p.id);
    }

    const role = await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      return tx.role.update({
        where: { id },
        data: {
          name: requested,
          description,
          permissions: { create: finalIds.map((pid) => ({ permissionId: pid })) },
        },
        include: { permissions: { include: { permission: true } } },
      });
    });
    clearAuthCache(); // permissions changed -> everyone re-reads on next request
    res.json(role);
  } catch (err: any) {
    if (err.code === 'P2002') return res.status(400).json({ message: 'A role with this name already exists' });
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
