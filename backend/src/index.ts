import './loadEnv.js';
import express from 'express';
import cors from 'cors';
import balanceRoutes from './routes/balance.js';
import aggregationRoutes from './routes/aggregation.js';
import transactionRoutes from './routes/transaction.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors({ origin: true }));
app.use(express.json());
app.use('/api', balanceRoutes);
app.use('/api/aggregation', aggregationRoutes);
app.use('/api/transaction', transactionRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\nPort ${PORT} is already in use. To free it on Windows:\n  1. Find PID: netstat -ano | findstr :${PORT}\n  2. Kill it:   taskkill /PID <PID> /F\nOr set another port in .env: PORT=3002\n`);
  } else {
    console.error('Server error:', err.message);
  }
  process.exit(1);
});
