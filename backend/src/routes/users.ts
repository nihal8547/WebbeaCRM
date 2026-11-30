import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../lib/prisma';
import { authenticate, authorize, clearAuthCache, AuthRequest } from '../middleware/auth';

async function isLastActiveAdmin(userId: number) {
  const target = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!target || target.role.name !== 'admin' || !target.isActive) return false;
  const others = await prisma.user.count({ where: { id: { not: userId }, isActive: true, role: { name: 'admin' } } });
  return others === 0;
}

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  const users = await prisma.user.findMany({
    include: { role: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(users.map((u) => ({ ...u, password: undefined })));
});

router.post('/', authorize('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const { name, password, phone, roleId } = req.body;
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!name || !email || !roleId) return res.status(400).json({ message: 'Name, email and role are required' });
    if (!password || String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, password: hashed, phone, roleId: Number(roleId) },
      include: { role: true },
    });
    res.json({ ...user, password: undefined });
  } catch (err: any) {
    if (err.code === 'P2002') return res.status(400).json({ message: 'Email already exists' });
    res.status(500).json({ message: 'Server error' });
  }
});

// Self profile update (name, phone only)
router.put('/:id/profile', async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (req.user?.id !== id && req.user?.roleName !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const { name, phone } = req.body;
    const user = await prisma.user.update({
      where: { id },
      data: { name, phone },
      include: { role: true },
    });
    res.json({ ...user, password: undefined });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// Self password change
router.put('/:id/password', async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (req.user?.id !== id) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const { oldPassword, newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const valid = await bcrypt.compare(oldPassword, user.password);
    if (!valid) return res.status(400).json({ message: 'Current password is incorrect' });

    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id }, data: { password: hashed } });
    res.json({ message: 'Password changed successfully' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin full update
router.put('/:id', authorize('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { name, phone, roleId, isActive, password } = req.body;
    const data: any = { name, phone };
    if (req.body.email) data.email = String(req.body.email).trim().toLowerCase();
    if (roleId !== undefined && roleId !== '') data.roleId = Number(roleId);
    if (isActive !== undefined) data.isActive = Boolean(isActive);
    if (password) {
      if (String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
      data.password = await bcrypt.hash(password, 10);
    }

    // Never let the system end up with no active admin
    const demotes = data.isActive === false || (data.roleId !== undefined && data.roleId !== (await prisma.user.findUnique({ where: { id } }))?.roleId);
    if (demotes && (await isLastActiveAdmin(id))) {
      return res.status(400).json({ message: 'You cannot deactivate or change the role of the last active admin' });
    }

    const user = await prisma.user.update({ where: { id }, data, include: { role: true } });
    clearAuthCache(id);
    res.json({ ...user, password: undefined });
  } catch (err: any) {
    if (err.code === 'P2002') return res.status(400).json({ message: 'Email already exists' });
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', authorize('admin'), async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (id === req.user!.id) return res.status(400).json({ message: 'You cannot delete your own account' });
  if (await isLastActiveAdmin(id)) return res.status(400).json({ message: 'You cannot delete the last active admin' });
  try {
    await prisma.user.delete({ where: { id } });
    clearAuthCache(id);
    res.json({ message: 'Deleted' });
  } catch (err: any) {
    if (err.code === 'P2003') {
      return res.status(409).json({ message: 'This user has tasks, works, reports or attendance linked to them. Deactivate the user instead of deleting.' });
    }
    throw err;
  }
});

export default router;
