'use client';

import React from 'react';

interface PlayStationIconProps {
  className?: string;
  size?: number;
}

/**
 * 🎮 Colorful PlayStation-style Controller Icon
 * Designed to sit prominently in the room bottom action bar next to the gift box.
 */
export function PlayStationIcon({ className = '', size = 34 }: PlayStationIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="psBodyGrad" x1="8" y1="14" x2="56" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2B3252" />
          <stop offset="50%" stopColor="#1B2038" />
          <stop offset="100%" stopColor="#111424" />
        </linearGradient>
        <linearGradient id="psRimGrad" x1="6" y1="16" x2="58" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <filter id="psGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#7C3AED" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Main DualSense / DualShock silhouette */}
      <path
        d="M21 17C16.2 17 12.2 20.1 10.6 24.7L6.5 38.2C5.1 42.9 7.8 47.4 11.7 48.1C14.8 48.6 17.5 46.6 19.3 43.2L21.9 38.4C22.6 37.1 24 36.3 25.5 36.3H38.5C40 36.3 41.4 37.1 42.1 38.4L44.7 43.2C46.5 46.6 49.2 48.6 52.3 48.1C56.2 47.4 58.9 42.9 57.5 38.2L53.4 24.7C51.8 20.1 47.8 17 43 17H21Z"
        fill="url(#psBodyGrad)"
        stroke="url(#psRimGrad)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        filter="url(#psGlow)"
      />

      {/* Touchpad */}
      <rect
        x="24.5"
        y="19"
        width="15"
        height="7.5"
        rx="2"
        fill="#0F172A"
        stroke="#38BDF8"
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />

      {/* Left D-Pad */}
      <path
        d="M17.5 23.2H20.3V26H23.1V28.8H20.3V31.6H17.5V28.8H14.7V26H17.5V23.2Z"
        fill="#38BDF8"
      />

      {/* Left & Right Analog Sticks */}
      <circle cx="25.5" cy="32.2" r="3.4" fill="#0F172A" stroke="#818CF8" strokeWidth="1.5" />
      <circle cx="38.5" cy="32.2" r="3.4" fill="#0F172A" stroke="#818CF8" strokeWidth="1.5" />

      {/* PlayStation Colored Action Buttons (Triangle, Circle, Cross, Square) */}
      {/* Triangle - Green (Top) */}
      <path d="M45.5 21.8L47.3 24.8H43.7L45.5 21.8Z" fill="#22C55E" />
      {/* Circle - Red (Right) */}
      <circle cx="49.3" cy="26.8" r="1.7" fill="#EF4444" />
      {/* Cross - Blue (Bottom) */}
      <path
        d="M44.3 29.1L46.7 31.5M46.7 29.1L44.3 31.5"
        stroke="#3B82F6"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      {/* Square - Pink (Left) */}
      <rect x="40.2" y="25.2" width="3.1" height="3.1" rx="0.6" fill="#EC4899" />
    </svg>
  );
}
