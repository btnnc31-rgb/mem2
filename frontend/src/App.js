import React, { useState, useEffect } from 'react';
import Grave from './components/Grave';
import PoolList from './components/PoolList';
import DepositForm from './components/DepositForm';

export default function App() {
  const [walletAddress, setWalletAddress] = useState(null);
  const [provider, setProvider] = useState(null);

  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts) => {
        setWalletAddress(accounts?.[0] || null);
      });
    }
  }, []);

  async function connectWallet() {
    if (!window.ethereum) {
      alert('Please install MetaMask or another injected web3 wallet.');
      return;
    }
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setWalletAddress(accounts[0]);
      // lazy-load provider
      const { ethers } = await import('ethers');
      setProvider(new ethers.providers.Web3Provider(window.ethereum));
    } catch (err) {
      console.error(err);
      alert('Wallet connection failed.');
    }
  }

  return (
    <div className="app">
      <header>
        <Grave />
        <h1>MemeGrave</h1>
        <div className="wallet">
          {walletAddress ? (
            <span className="addr">Connected: {walletAddress.slice(0, 6)}…{walletAddress.slice(-4)}</span>
          ) : (
            <button onClick={connectWallet}>Connect Wallet</button>
          )}
        </div>
      </header>

      <main>
        <section className="left">
          <h2>Pool Winners</h2>
          <PoolList apiBase={process.env.REACT_APP_API_URL || ''} />
        </section>

        <section className="right">
          <h2>Deposit MEME (burn)</h2>
          <DepositForm
            provider={provider}
            connectedAddress={walletAddress}
            tokenAddress={process.env.REACT_APP_MEME_TOKEN_ADDRESS}
            burnAddress={process.env.REACT_APP_BURN_ADDRESS || '0x000000000000000000000000000000000000dEaD'}
          />
        </section>
      </main>

      <footer>
        <small>Ensure correct network & token address. This UI simply transfers tokens to a burn address.</small>
      </footer>
    </div>
  );
}