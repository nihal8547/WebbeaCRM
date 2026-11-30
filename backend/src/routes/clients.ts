import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// Only accept known columns (the body used to go straight into Prisma)
function clientData(body: any) {
  const d: any = {};
  for (const k of ['name', 'email', 'phone', 'address', 'company', 'gst', 'status', 'notes']) {
    if (body[k] !== undefined) d[k] = body[k] === '' && k !== 'name' && k !== 'phone' ? null : body[k];
  }
  return d;
}

router.get('/', async (req: AuthRequest, res: Response) => {
  const search = req.query.search as string | undefined;
  const clients = await prisma.client.findMany({
    where: search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { company: { contains: search, mode: 'insensitive' } },
      ]
    } : undefined,
    orderBy: { createdAt: 'desc' },
  });
  res.json(clients);
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  const client = await prisma.client.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      enquiries: { orderBy: { createdAt: 'desc' } },
      quotations: { orderBy: { createdAt: 'desc' } },
      payments: { orderBy: { createdAt: 'desc' } },
      works: {
        orderBy: { createdAt: 'desc' },
        include: {
          assignedTo: { select: { id: true, name: true } },
          works: { select: { id: true, title: true, status: true, workDate: true, hoursWorked: true } },
        },
      },
    },
  });
  if (!client) return res.status(404).json({ message: 'Not found' });
  res.json(client);
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = clientData(req.body);
    if (!data.name || !data.phone) return res.status(400).json({ message: 'Name and phone are required' });
    const client = await prisma.client.create({ data });
    res.json(client);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const client = await prisma.client.update({ where: { id: Number(req.params.id) }, data: clientData(req.body) });
    res.json(client);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.client.delete({ where: { id: Number(req.params.id) } });
  res.json({ message: 'Deleted' });
});

export default router;
