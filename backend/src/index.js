import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import projectRoutes from './routes/projects.js';
import { startRefreshCron } from './cron/refresh.js';

const PORT = process.env.PORT || 4000;
const app = express();

app.use(cors());
app.use(express.json());
app.use('/api', projectRoutes);

app.get('/health', (_, res) => res.json({ ok: true }));

// Always send JSON on errors (avoids empty or HTML responses)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(500).json({ error: err?.message || 'Server error' });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  startRefreshCron();
});
