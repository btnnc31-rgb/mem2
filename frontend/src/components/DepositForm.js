import React, { useState } from 'react';
import { ethers } from 'ethers';

/**
 * DepositForm: transfers ERC-20 token to a burn address using the connected wallet.
 */
export default function DepositForm({ provider, connectedAddress, tokenAddress, burnAddress }) {
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState(null);
  const [working, setWorking] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus(null);

    if (!provider || !connectedAddress) {
      setStatus('Connect your wallet first.');
      return;
    }
    if (!tokenAddress) {
      setStatus('Token address not configured (REACT_APP_MEME_TOKEN_ADDRESS).');
      return;
    }
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      setStatus('Enter a valid amount.');
      return;
    }

    setWorking(true);
    try {
      const signer = provider.getSigner();
      const erc20Abi = [
        'function decimals() view returns (uint8)',
        'function symbol() view returns (string)',
        'function transfer(address to, uint256 value) returns (bool)',
        'function balanceOf(address) view returns (uint256)'
      ];
      const token = new ethers.Contract(tokenAddress, erc20Abi, signer);
      const decimals = await token.decimals().catch(() => 18);
      const parsed = ethers.utils.parseUnits(String(amount), decimals);

      // Optional: check balance
      const balance = await token.balanceOf(connectedAddress);
      if (balance.lt(parsed)) {
        setStatus('Insufficient token balance for this amount.');
        setWorking(false);
        return;
      }

      setStatus('Sending transaction to burn tokens — confirm in wallet...');
      const tx = await token.transfer(burnAddress, parsed);
      setStatus(`Submitted TX ${tx.hash} — waiting for confirmation...`);
      await tx.wait();
      setStatus(`Burn successful — TX ${tx.hash}`);
    } catch (err) {
      console.error(err);
      setStatus('Transaction failed or was rejected by user.');
    } finally {
      setWorking(false);
      setAmount('');
    }
  }

  return (
    <form className="deposit-form" onSubmit={handleSubmit}>
      <label>
        MEME token address:
        <input type="text" value={tokenAddress || ''} readOnly />
      </label>

      <label>
        Burn address:
        <input type="text" value={burnAddress} readOnly />
      </label>

      <label>
        Amount:
        <input
          type="number"
          min="0"
          step="any"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="e.g. 100"
          required
        />
      </label>

      <button type="submit" disabled={working}>
        {working ? 'Processing…' : 'Deposit (burn)'}
      </button>

      {status && <div className="status">{status}</div>}
    </form>
  );
}