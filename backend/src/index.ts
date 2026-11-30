import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

dotenv.config();

import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import roleRoutes from './routes/roles';
import clientRoutes from './routes/clients';
import clientWorkRoutes from './routes/clientWorks';
import enquiryRoutes from './routes/enquiries';
import taskRoutes from './routes/tasks';
import taskGroupRoutes from './routes/taskGroups';
import quotationRoutes from './routes/quotations';
import paymentRoutes from './routes/payments';
import reportRoutes from './routes/reports';
import workRoutes from './routes/works';
import dashboardRoutes from './routes/dashboard';
import productRoutes from './routes/products';
import attendanceRoutes from './routes/attendance';
import notificationRoutes from './routes/notifications';
import activityLogRoutes from './routes/activity-logs';
import fileRoutes from './routes/files';
import settingsRoutes from './routes/settings';
import credentialRoutes from './routes/credentials';
import socialMediaRoutes from './routes/socialMedia';
import { startSocialPublisherWorker } from './workers/socialPublisher';
import { authenticate, requirePermission, requireAnyView, AuthRequest } from './middleware/auth';

// ---- Fail fast on missing / unsafe configuration ----
const isProd = process.env.NODE_ENV === 'production';
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not set. Copy backend/.env.example to backend/.env and fill it in.');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('FATAL: DATABASE_URL is not set. Copy backend/.env.example to backend/.env and fill it in.');
  process.exit(1);
}
if (isProd && !process.env.CREDENTIAL_SECRET) {
  console.error('FATAL: CREDENTIAL_SECRET must be set in production (it encrypts stored client credentials).');
  process.exit(1);
}

const app = express();

// Trust reverse proxy (Nginx) for correct client IP & SSL detection
app.set('trust proxy', 1);

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// CORS — in production restrict to your domain
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : ['http://localhost:3000', 'http://localhost:5173'];

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

// Rate limiting — login endpoint stricter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { message: 'Too many attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

app.use(express.json({ limit: '10mb' }));
const uploadsDir = [
  path.join(__dirname, '../uploads'),
  path.join(__dirname, '../../uploads'),
  path.join(process.cwd(), 'uploads'),
].find((d) => fs.existsSync(d)) || path.join(process.cwd(), 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use('/uploads', express.static(uploadsDir));

// Routes
// Strict limiter only on the login attempt itself (/me and /logout are hit on every page load)
app.use('/api/auth/login', authLimiter);
app.use('/api/auth', apiLimiter, authRoutes);
// Every module router is guarded by the role's permission (module:view/create/edit/delete,
// derived from the HTTP method). Admin bypasses. Lookups needed by several pages stay open to any signed-in user.
const guard = (module: string) => [authenticate, requirePermission(module)];

app.use('/api/users', apiLimiter, userRoutes);          // GET = staff lookup; writes are admin-only inside the router
app.use('/api/roles', apiLimiter, roleRoutes);          // GET = lookup; writes are admin-only inside the router
app.use('/api/clients', apiLimiter, ...guard('clients'), clientRoutes);
app.use('/api/client-works', apiLimiter, ...guard('client-works'), clientWorkRoutes);
app.use('/api/enquiries', apiLimiter, ...guard('enquiries'), enquiryRoutes);
app.use('/api/tasks', apiLimiter, ...guard('tasks'), taskRoutes);
app.use('/api/task-groups', apiLimiter, ...guard('task-groups'), taskGroupRoutes);
app.use('/api/quotations', apiLimiter, ...guard('quotations'), quotationRoutes);
app.use('/api/payments', apiLimiter, ...guard('payments'), paymentRoutes);
app.use('/api/reports', apiLimiter, ...guard('reports'), reportRoutes);
app.use('/api/works', apiLimiter, ...guard('works'), workRoutes);
app.use('/api/dashboard', apiLimiter, ...guard('dashboard'), dashboardRoutes);
app.use('/api/products', apiLimiter, ...guard('products'), productRoutes);
app.use('/api/attendance', apiLimiter, ...guard('attendance'), attendanceRoutes);
app.use('/api/activity-logs', apiLimiter, ...guard('activity-logs'), activityLogRoutes);
app.use('/api/notifications', apiLimiter, notificationRoutes); // own notifications only
app.use('/api/files', apiLimiter, fileRoutes);                 // attachments follow the parent module in the UI
app.use('/api/settings', apiLimiter, settingsRoutes);          // GET = app settings; PUT is admin-only inside the router
app.use(
  '/api/credentials',
  apiLimiter,
  authenticate,
  // password-free account list is shared with the Social Media planner; everything else needs credentials permission
  (req: AuthRequest, res: Response, next: NextFunction) =>
    req.path === '/accounts' && req.method === 'GET'
      ? requireAnyView('credentials', 'social-media')(req, res, next)
      : requirePermission('credentials')(req, res, next),
  credentialRoutes
);
app.use('/api/social-media', apiLimiter, ...guard('social-media'), socialMediaRoutes);

// Serve frontend static build in production (if present)
if (process.env.NODE_ENV === 'production') {
  const frontendDist = path.join(__dirname, '../../frontend/dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }
}

// Global error handler — translate common database errors into friendly responses
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err?.code === 'P2002') return res.status(409).json({ message: 'A record with the same unique value already exists.' });
  if (err?.code === 'P2003') return res.status(409).json({ message: 'This record is linked to other data and cannot be deleted. Remove or reassign the linked records first.' });
  if (err?.code === 'P2025') return res.status(404).json({ message: 'Record not found.' });
  console.error('[Error]', err?.message || err);
  const status = err?.status && err.status < 600 ? err.status : 500;
  res.status(status).json({ message: status === 500 && isProd ? 'Internal Server Error' : err?.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
  startSocialPublisherWorker();
});
