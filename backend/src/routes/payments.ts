import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// Based on the highest existing number (not the row count) so deleting a payment can never cause a duplicate
const generatePaymentNo = async () => {
  const last = await prisma.payment.findFirst({ orderBy: { id: 'desc' }, select: { paymentNo: true } });
  const lastNum = last ? parseInt(last.paymentNo.replace(/\D/g, ''), 10) || 0 : 0;
  return `PAY-${String(lastNum + 1).padStart(4, '0')}`;
};

router.get('/', async (_req: AuthRequest, res: Response) => {
  const payments = await prisma.payment.findMany({
    include: { client: true, quotation: { select: { quotationNo: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(payments);
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = { ...req.body };
    delete data.client; delete data.quotation; delete data.id; delete data.createdAt; delete data.updatedAt;
    if (!data.clientId || !data.amount) return res.status(400).json({ message: 'Client and amount are required' });
    data.paymentNo = await generatePaymentNo();
    data.clientId = Number(data.clientId);
    if (data.quotationId) data.quotationId = Number(data.quotationId);
    if (data.paidDate) data.paidDate = new Date(data.paidDate);
    if (data.dueDate) data.dueDate = new Date(data.dueDate);
    data.amount = Number(data.amount);

    const payment = await prisma.payment.create({
      data,
      include: { client: true, quotation: { select: { quotationNo: true } } },
    });
    res.json(payment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const data = { ...req.body };
    delete data.client; delete data.quotation; delete data.id; delete data.paymentNo; delete data.createdAt; delete data.updatedAt;
    if (data.paidDate) data.paidDate = new Date(data.paidDate);
    if (data.dueDate) data.dueDate = new Date(data.dueDate);
    if (data.amount) data.amount = Number(data.amount);
    if (data.clientId) data.clientId = Number(data.clientId);
    if (data.quotationId) data.quotationId = Number(data.quotationId);

    const payment = await prisma.payment.update({
      where: { id: Number(req.params.id) },
      data,
      include: { client: true, quotation: { select: { quotationNo: true } } },
    });
    res.json(payment);
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  await prisma.payment.delete({ where: { id: Number(req.params.id) } });
  res.json({ message: 'Deleted' });
});

export default router;
