import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

const ENQUIRY_STATUSES = ['new', 'contacted', 'qualified', 'converted', 'lost'];

function enquiryData(body: any) {
  const d: any = {};
  for (const k of ['name', 'email', 'phone', 'subject', 'description', 'source', 'status', 'priority']) {
    if (body[k] !== undefined) d[k] = body[k] === '' && !['name', 'phone', 'subject'].includes(k) ? null : body[k];
  }
  if (body.clientId !== undefined) d.clientId = body.clientId ? Number(body.clientId) : null;
  if (body.followUpDate !== undefined) d.followUpDate = body.followUpDate ? new Date(body.followUpDate) : null;
  return d;
}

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
    const data = enquiryData(req.body);
    if (!data.name || !data.phone || !data.subject) {
      return res.status(400).json({ message: 'Name, phone and subject are required' });
    }
    if (data.status && !ENQUIRY_STATUSES.includes(data.status)) return res.status(400).json({ message: 'Invalid status' });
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
    const data = enquiryData(req.body);
    if (data.status && !ENQUIRY_STATUSES.includes(data.status)) return res.status(400).json({ message: 'Invalid status' });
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

// POST /:id/convert — turn a lead into a client (re-uses a client with the same phone/email) and mark it converted
router.post('/:id/convert', async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const enquiry = await prisma.enquiry.findUnique({ where: { id } });
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found' });

    let clientId = enquiry.clientId;
    if (!clientId) {
      const match = await prisma.client.findFirst({
        where: { OR: [{ phone: enquiry.phone }, ...(enquiry.email ? [{ email: enquiry.email }] : [])] },
      });
      const client = match ?? (await prisma.client.create({
        data: {
          name: enquiry.name,
          phone: enquiry.phone,
          email: enquiry.email,
          notes: `Created from enquiry #${enquiry.id}: ${enquiry.subject}`,
        },
      }));
      clientId = client.id;
    }

    const updated = await prisma.enquiry.update({
      where: { id },
      data: { clientId, status: 'converted' },
      include: { client: true },
    });
    res.json(updated);
    fireN8nWebhook('enquiry.status_changed', updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.enquiry.delete({ where: { id: Number(req.params.id) } });
  res.json({ message: 'Deleted' });
});

export default router;
