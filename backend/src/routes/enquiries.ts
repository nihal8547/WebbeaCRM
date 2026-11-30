import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// Fire-and-forget webhook to n8n (non-blocking)
async function fireN8nWebhook(event: string, enquiry: any) {
  const webhookUrl = process.env.N8N_ENQUIRY_WEBHOOK_URL;
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        id: enquiry.id,
        name: enquiry.name,
        phone: enquiry.phone,
        email: enquiry.email,
        subject: enquiry.subject,
        status: enquiry.status,
        priority: enquiry.priority,
        source: enquiry.source,
        description: enquiry.description,
        followUpDate: enquiry.followUpDate,
        enquiry,
        timestamp: new Date().toISOString(),
      }),
    });
  } catch (err) {
    console.warn('[n8n] Webhook delivery failed:', (err as any).message);
  }
}

router.get('/', async (req: AuthRequest, res: Response) => {
  const { status, search } = req.query;
  const where: any = status ? { status: String(status) } : {};
  if (search) where.OR = [
    { name: { contains: String(search), mode: 'insensitive' } },
    { subject: { contains: String(search), mode: 'insensitive' } },
    { phone: { contains: String(search), mode: 'insensitive' } },
  ];
  const enquiries = await prisma.enquiry.findMany({
    where,
    include: { client: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(enquiries);
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = { ...req.body };
    if (data.followUpDate) data.followUpDate = new Date(data.followUpDate);
    const enquiry = await prisma.enquiry.create({ data, include: { client: true } });
    res.json(enquiry);
    // Notify n8n (after response sent — non-blocking)
    fireN8nWebhook('enquiry.created', enquiry);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const data = { ...req.body };
    if (data.followUpDate) data.followUpDate = new Date(data.followUpDate);
    const enquiry = await prisma.enquiry.update({
      where: { id: Number(req.params.id) },
      data,
      include: { client: true },
    });
    res.json(enquiry);
    // Notify n8n for status changes
    if (req.body.status) {
      fireN8nWebhook('enquiry.status_changed', enquiry);
    }
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.enquiry.delete({ where: { id: Number(req.params.id) } });
  res.json({ message: 'Deleted' });
});

export default router;
