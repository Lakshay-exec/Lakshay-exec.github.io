import React, { useState } from 'react';

/**
 * Geometric chamfered "LX" monogram SVG.
 */
export function Monogram({ className = 'w-full h-auto', color = 'currentColor' }) {
  return (
    <svg
      viewBox="0 0 420 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="LX Monogram"
    >
      {/* Geometric L */}
      <path d="M16 0H92V84H196V120H0V16L16 0Z" fill={color} />
      {/* Geometric X */}
      <path
        d="M220 0H286L320 42L354 0H420V16L360 60L420 104V120H354L320 78L286 120H220V104L280 60L220 16V0Z"
        fill={color}
      />
    </svg>
  );
}

/**
 * Full-bleed edge-to-edge Hero Wordmark ("LAKSHAY").
 * Uses bold wide geometric grotesk proportions so 7 characters span 100% of the inner grid cleanly.
 */
export function HeroWordmark({ text = 'LAKSHAY' }) {
  return (
    <h1
      id="ho-he-0-ti"
      className="w-full m-0 p-0 uppercase font-bold select-none text-center whitespace-nowrap overflow-hidden"
      style={{
        fontFamily: 'var(--font-body)',
        fontSize: 'clamp(5.2rem, 19.6vw, 28.5rem)',
        lineHeight: 0.82,
        letterSpacing: '-0.045em',
        marginTop: '-0.2rem',
      }}
    >
      {text}
    </h1>
  );
}

/**
 * Soft studio-lit grainy silhouette portrait matching the zoomed #ho-he-1 backdrop.
 */
export function SilhouettePortrait({ className = '', softBlur = false }) {
  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{
        background: 'radial-gradient(circle at 50% 34%, #ebebeb 0%, #bcbcbc 62%, #8e8e8e 100%)',
      }}
    >
      {/* Film grain texture */}
      <div className="absolute inset-0 grain-overlay opacity-75 pointer-events-none z-20" />

      <svg
        viewBox="0 0 240 290"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`relative z-10 w-full h-full transition-all duration-300 ${
          softBlur ? 'blur-[2.2px] scale-[1.03]' : ''
        }`}
        preserveAspectRatio="xMidYMax meet"
      >
        <defs>
          <filter id="silhouetteSoft" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="1.4" />
          </filter>
        </defs>
        <g filter="url(#silhouetteSoft)">
          {/* Shoulders / Torso */}
          <path
            d="M18 290C24 222 54 184 96 174L104 156H136L144 174C186 184 216 222 222 290H18Z"
            fill="#141414"
          />
          {/* Head */}
          <ellipse cx="120" cy="106" rx="34" ry="42" fill="#141414" />
          {/* Hairline contour */}
          <path
            d="M84 98C84 68 102 50 128 52C148 54 158 74 156 100C150 82 136 76 120 78C104 80 92 86 84 98Z"
            fill="#141414"
          />
        </g>
      </svg>
    </div>
  );
}

/**
 * Interactive 3D metallic LX emblem inside the About drawer portrait
 * responding smoothly to pointer coordinates.
 */
export function Interactive3DMark() {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50 });

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -ny * 26,
      ry: nx * 34,
      gx: Math.round((nx + 0.5) * 100),
    });
  };

  const onLeave = () => setTilt({ rx: 0, ry: 0, gx: 50 });

  return (
    <div
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className="relative w-full aspect-[0.9] overflow-hidden cursor-crosshair"
    >
      <SilhouettePortrait className="w-full h-full" />

      {/* 3D Metallic LX Emblem */}
      <div
        className="absolute inset-x-0 bottom-[22%] z-30 flex justify-center pointer-events-none"
        style={{ perspective: '600px' }}
      >
        <div
          className="w-[26%] transition-transform duration-150 ease-out"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(16px)`,
            filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.65))',
          }}
        >
          <svg viewBox="0 0 420 120" className="w-full h-auto">
            <defs>
              <linearGradient id="metalSheen" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6b6b6b" />
                <stop offset={`${Math.max(10, tilt.gx - 18)}%`} stopColor="#d9d9d9" />
                <stop offset={`${tilt.gx}%`} stopColor="#ffffff" />
                <stop offset={`${Math.min(90, tilt.gx + 18)}%`} stopColor="#a3a3a3" />
                <stop offset="100%" stopColor="#4a4a4a" />
              </linearGradient>
            </defs>
            <path d="M16 0H92V84H196V120H0V16L16 0Z" fill="url(#metalSheen)" />
            <path
              d="M220 0H286L320 42L354 0H420V16L360 60L420 104V120H354L320 78L286 120H220V104L280 60L220 16V0Z"
              fill="url(#metalSheen)"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
