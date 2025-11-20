import React from 'react';

/**
 * Simple grave SVG component used as the project icon.
 */
export default function Grave({ size = 64 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      className="grave-icon"
      aria-hidden="true"
    >
      <rect x="22" y="6" width="20" height="32" rx="3" fill="#222" />
      <rect x="18" y="36" width="28" height="22" rx="3" fill="#111" />
      <circle cx="32" cy="18" r="6" fill="#eee" />
      <path d="M26 28c2 2 10 2 12 0" stroke="#eee" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}