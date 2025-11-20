// backend/index.js
// Minimal Express server wiring the deposits route and a simple winners endpoint
require('dotenv').config();
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(morgan('tiny'));
app.use(cors());
app.use(express.json());

// Mount deposits router
const depositsRouter = require('./routes/deposits');
app.use('/api/deposits', depositsRouter);

// Example winners endpoint (adjust logic to your pools/winner storage)
app.get('/api/winners', async (req, res) => {
  // Placeholder: read from deposits table or custom logic to compute winners.
  // For demo, return last 10 deposits as winners-like items.
  try {
    // If DATABASE_URL configured, query DB
    if (process.env.DATABASE_URL) {
      const { Pool } = require('pg');
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      const q = `SELECT tx_hash as "txHash", from_address as "winnerAddress", amount, tx_timestamp as "timestamp"
                 FROM deposits ORDER BY created_at DESC LIMIT 10`;
      const r = await pool.query(q);
      await pool.end();
      return res.json(r.rows);
    } else {
      // fallback to file if exists
      const fs = require('fs');
      const file = path.join(__dirname, 'data', 'deposits.json');
      if (!fs.existsSync(file)) return res.json([]);
      const arr = JSON.parse(fs.readFileSync(file, 'utf8') || '[]');
      const out = arr.slice(-10).reverse().map((d) => ({
        txHash: d.txHash,
        winnerAddress: d.from,
        amount: d.amount,
        timestamp: d.timestamp
      }));
      return res.json(out);
    }
  } catch (err) {
    console.error('winners endpoint error', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// Health check
app.get('/healthz', (req, res) => res.json({ ok: true, now: new Date().toISOString() }));

// Serve nothing else — frontend served separately by webserver (VestaCP)
app.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});