import React, { useEffect, useState } from 'react';

/**
 * PoolList: fetches pool/winner data from your backend and displays it.
 * Expects API at: {apiBase}/api/winners
 */
export default function PoolList({ apiBase = '' }) {
  const [winners, setWinners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setErr(null);
      try {
        const url = (apiBase || '') + '/api/winners';
        const res = await fetch(url, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setWinners(Array.isArray(data) ? data : []);
      } catch (e) {
        console.warn('Failed to fetch winners', e);
        setErr('Could not load winners. Ensure backend API is running and REACT_APP_API_URL is configured.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [apiBase]);

  if (loading) return <div>Loading winners…</div>;
  if (err) return <div className="error">{err}</div>;

  if (winners.length === 0) {
    return <div>No winners yet.</div>;
  }

  return (
    <ul className="pool-list">
      {winners.map((w, i) => (
        <li key={i} className="pool-item">
          <div className="pool-id">Pool #{w.poolId ?? i + 1}</div>
          <div className="winner">Winner: <span className="mono">{shorten(w.winnerAddress)}</span></div>
          <div className="amount">Prize: {w.amount ?? '—'}</div>
          <div className="when">{w.timestamp ? new Date(w.timestamp).toLocaleString() : ''}</div>
        </li>
      ))}
    </ul>
  );
}

function shorten(addr = '') {
  if (!addr) return '';
  if (addr.length <= 10) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}