/**
 * backend/routes/deposits.js
 *
 * POST /api/deposits/submit    { txHash: "0x..." }  -> verify onchain, persist
 * GET  /api/deposits           -> list persisted deposits
 *
 * Persistence:
 *  - If process.env.DATABASE_URL is set, uses Postgres (pg Pool) and inserts into deposits table.
 *  - Otherwise falls back to backend/data/deposits.json (simple append).
 *
 * Environment variables:
 *  - ETH_PROVIDER_URL         (required) e.g. https://eth-mainnet.alchemyapi.io/v2/KEY or an RPC url
 *  - MEME_TOKEN_ADDRESS       (required) ERC20 token contract address expected for deposits
 *  - BURN_ADDRESS             (optional) address to consider as the burn address (defaults to 0x...dEaD)
 *  - MIN_CONFIRMATIONS        (optional) confirmations required, default 1
 *  - DATABASE_URL             (optional) Postgres connection string
 */

const express = require('express');
const router = express.Router();
const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const ETH_PROVIDER_URL = process.env.ETH_PROVIDER_URL;
const MEME_TOKEN_ADDRESS = (process.env.MEME_TOKEN_ADDRESS || '').toLowerCase();
const BURN_ADDRESS = (process.env.BURN_ADDRESS || '0x000000000000000000000000000000000000dEaD').toLowerCase();
const MIN_CONFIRMATIONS = Number(process.env.MIN_CONFIRMATIONS || 1);

if (!ETH_PROVIDER_URL) {
  console.warn('WARNING: ETH_PROVIDER_URL not set. Deposit verification will fail until configured.');
}
if (!MEME_TOKEN_ADDRESS) {
  console.warn('WARNING: MEME_TOKEN_ADDRESS not set. The endpoint will accept any token transfer logs if not set.');
}

const provider = ETH_PROVIDER_URL ? new ethers.providers.JsonRpcProvider(ETH_PROVIDER_URL) : null;

// ERC20 Transfer topic
const TRANSFER_TOPIC = ethers.utils.id('Transfer(address,address,uint256)');

let pgPool = null;
if (process.env.DATABASE_URL) {
  pgPool = new Pool({ connectionString: process.env.DATABASE_URL });
}

// Helper: persist deposit either to Postgres or JSON file
async function persistDeposit(deposit) {
  if (pgPool) {
    const insert = `INSERT INTO deposits
      (tx_hash, token_address, from_address, to_address, amount, block_number, tx_timestamp)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (tx_hash) DO NOTHING
      RETURNING id`;
    const vals = [
      deposit.txHash,
      deposit.tokenAddress,
      deposit.from,
      deposit.to,
      deposit.amount,
      deposit.blockNumber,
      deposit.timestamp
    ];
    try {
      const res = await pgPool.query(insert, vals);
      return { saved: true, id: res.rows[0] ? res.rows[0].id : null };
    } catch (err) {
      console.error('DB insert failed:', err);
      throw err;
    }
  } else {
    // Fallback: append to backend/data/deposits.json
    const dataDir = path.join(__dirname, '..', 'data');
    const file = path.join(dataDir, 'deposits.json');
    try {
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      let arr = [];
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, 'utf8');
        arr = JSON.parse(raw || '[]');
      }
      // Prevent duplicates
      if (!arr.find((d) => d.txHash === deposit.txHash)) {
        arr.push(Object.assign({ created_at: new Date().toISOString() }, deposit));
        fs.writeFileSync(file, JSON.stringify(arr, null, 2), 'utf8');
      }
      return { saved: true };
    } catch (err) {
      console.error('File persist failed:', err);
      throw err;
    }
  }
}

// GET /api/deposits
router.get('/', async (req, res) => {
  try {
    if (pgPool) {
      const q = `SELECT tx_hash as "txHash", token_address as "tokenAddress", from_address as "from",
        to_address as "to", amount, block_number as "blockNumber", tx_timestamp as "timestamp", created_at
        FROM deposits ORDER BY created_at DESC LIMIT 200`;
      const r = await pgPool.query(q);
      return res.json(r.rows);
    } else {
      const file = path.join(__dirname, '..', 'data', 'deposits.json');
      if (!fs.existsSync(file)) return res.json([]);
      const raw = fs.readFileSync(file, 'utf8');
      const arr = JSON.parse(raw || '[]');
      // return newest first
      return res.json(arr.reverse().slice(0, 200));
    }
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// POST /api/deposits/submit
// Body: { txHash: "0x..." }
// Verifies: transaction receipt exists, status success, includes a Transfer event to BURN_ADDRESS (and optional token filter)
router.post('/submit', express.json(), async (req, res) => {
  try {
    const { txHash } = req.body || {};
    if (!txHash || typeof txHash !== 'string' || !txHash.match(/^0x[0-9a-fA-F]{64}$/)) {
      return res.status(400).json({ error: 'invalid_txhash' });
    }
    if (!provider) {
      return res.status(500).json({ error: 'no_eth_provider_configured' });
    }

    // fetch receipt
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt) return res.status(404).json({ error: 'tx_not_found' });
    if (receipt.status === 0) return res.status(400).json({ error: 'tx_failed' });
    const latest = await provider.getBlockNumber();
    const confs = latest - receipt.blockNumber + 1;
    if (confs < MIN_CONFIRMATIONS) {
      return res.status(400).json({ error: 'insufficient_confirmations', confirmations: confs });
    }

    // find transfer to burn address
    let found = null;
    for (const log of receipt.logs) {
      // If MEME_TOKEN_ADDRESS is set, require the log address to match it.
      if (MEME_TOKEN_ADDRESS && log.address.toLowerCase() !== MEME_TOKEN_ADDRESS) continue;
      if (!log.topics || log.topics.length === 0) continue;
      if (log.topics[0] !== TRANSFER_TOPIC) continue;

      // topics[2] is 'to' (indexed)
      const topicTo = log.topics[2]; // 32-byte hex
      // normalize to lower-case 20-byte hex for compare
      const normalizedTo = ethers.utils.getAddress('0x' + topicTo.slice(26)).toLowerCase();
      if (normalizedTo !== BURN_ADDRESS) continue;

      // decode amount from data (uint256)
      const amount = ethers.BigNumber.from(log.data).toString();
      const from = ethers.utils.getAddress('0x' + log.topics[1].slice(26));

      found = {
        logIndex: log.logIndex,
        tokenAddress: log.address.toLowerCase(),
        from: from.toLowerCase(),
        to: normalizedTo,
        amount,
      };
      break;
    }

    if (!found) {
      return res.status(400).json({ error: 'no_burn_transfer_found' });
    }

    // fetch block timestamp
    const block = await provider.getBlock(receipt.blockNumber);
    const timestamp = block ? new Date(block.timestamp * 1000).toISOString() : null;

    const deposit = {
      txHash: txHash.toLowerCase(),
      tokenAddress: found.tokenAddress,
      from: found.from,
      to: found.to,
      amount: found.amount,
      blockNumber: receipt.blockNumber,
      timestamp
    };

    await persistDeposit(deposit);

    return res.json({ ok: true, deposit });
  } catch (err) {
    console.error('submit error', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

module.exports = router;