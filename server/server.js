const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const { Server } = require('socket.io');

dotenv.config();

const connectDB = require('./config/db');
const bootstrapAdminOnStart = require('./utils/bootstrapAdmin');
const bootstrapSuperAdminOnStart = require('./utils/bootstrapSuperAdmin');
const authRoutes = require('./routes/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const orderRoutes = require('./routes/orderRoutes');
const tableRoutes = require('./routes/tableRoutes');
const socketHandler = require('./socket/socketHandler');
const billingRoutes = require('./routes/billingRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const cafeRoutes = require('./routes/cafeRoutes');
const marketingRoutes = require('./routes/marketingRoutes');
const { startCampaignWorker } = require('./utils/campaignWorker');

const app = express();
const server = http.createServer(app);

app.disable('etag');

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use('/api', (_req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
    'Surrogate-Control': 'no-store',
  });
  next();
});
app.use('/api/orders/razorpay/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/cafes', cafeRoutes);
app.use('/api/marketing', marketingRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, message: 'Smart QR Cafe API is running.' });
});

app.get('/api/test-email', async (req, res) => {
  const target = req.query.to || process.env.SMTP_USER || 'salesqrcafe@gmail.com';
  try {
    const { sendTestEmail } = require('./utils/emailService');
    const result = await sendTestEmail(target);
    res.json(result);
  } catch (err) {
    console.error('[TestEmail] Error:', err);
    res.status(500).json({
      error: err.message || String(err),
      code: err.code || null,
      command: err.command || null,
      response: err.response || null,
    });
  }
});

const fs = require('fs');
const clientDistPath = path.join(__dirname, '../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use((req, _res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

app.use((err, _req, res, _next) => {
  if (err?.name === 'MulterError' && err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'Uploaded image is too large. Please choose a smaller image (recommended under 2MB).',
    });
  }

  if (err?.message === 'Only image files are allowed.') {
    return res.status(400).json({ message: err.message });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      message:
        'Uploaded image is too large. Please choose a smaller image (recommended under 2MB).',
    });
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
});

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  await connectDB();
  await bootstrapAdminOnStart();
  await bootstrapSuperAdminOnStart();

  server.listen(PORT, () => {
    const io = new Server(server, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:5173',
        credentials: true,
      },
    });

    app.set('io', io);
    socketHandler(io);

    startCampaignWorker();

    // eslint-disable-next-line no-console
    console.log(`✅ Server running on port ${PORT}`);
  });
};

startServer();
