import React, { useEffect, useRef, useState } from 'react';
import { Monogram, SilhouettePortrait } from './Monogram';
import { ProjectArtwork } from './ProjectVisuals';
import { PROJECTS } from '../data/portfolioData';

/**
 * 11-card horizontal filmstrip Preloader (#lo) with outward stagger entrance,
 * progress indicator, and smooth morph transition into the Hero lockup.
 */
export function Preloader({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [entered, setEntered] = useState(false);
  const [phase, setPhase] = useState('loading'); // 'loading' | 'morph' | 'done'
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const enterTimer = setTimeout(() => setEntered(true), 40);
    const start = performance.now();
    const loadMs = 1350;
    let rafId;
    let morphTimer;

    const tick = (now) => {
      const elapsed = Math.max(0, now - start);
      const pct = Math.min(100, (elapsed / loadMs) * 100);
      setProgress(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      } else {
        setPhase('morph');
        morphTimer = setTimeout(() => {
          setPhase('done');
          onCompleteRef.current?.();
        }, 720);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      clearTimeout(enterTimer);
      clearTimeout(morphTimer);
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (phase === 'done') return null;

  // 11 cards (0..10), center card 5 is the hero portrait
  const slots = Array.from({ length: 11 }, (_, idx) => {
    if (idx === 5) return { isCenter: true };
    const projIdx = (idx > 5 ? idx - 1 : idx) % PROJECTS.length;
    return { isCenter: false, project: PROJECTS[projIdx] };
  });

  const isMorphing = phase === 'morph';

  return (
    <div
      id="lo"
      role="status"
      aria-label="Loading portfolio"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-700 ${
        isMorphing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        backgroundColor: 'var(--b)',
        transitionTimingFunction: 'var(--o6)',
      }}
    >
      {/* Top Centered Monogram morphing down */}
      <div
        className={`w-[9.603rem] mb-[1.6rem] transition-all duration-700 ${
          isMorphing ? 'translate-y-[36svh] opacity-0' : 'translate-y-0 opacity-100'
        }`}
        style={{ transitionTimingFunction: 'var(--o6)' }}
      >
        <Monogram color="var(--w)" />
      </div>

      {/* 11-Card Filmstrip Row */}
      <div className="flex items-center justify-center gap-[1.4rem] md:gap-[2.6rem] px-4">
        {slots.map((slot, idx) => {
          const dist = Math.abs(idx - 5);
          const delayMs = dist * 55;
          const flyX = (idx - 5) * 44;

          if (slot.isCenter) {
            return (
              <div
                key={idx}
                className={`w-[6.4rem] md:w-[9.6rem] aspect-[0.827586] shrink-0 transition-all duration-700 ${
                  isMorphing ? 'translate-y-[36svh] scale-100' : 'translate-y-0 scale-100'
                }`}
                style={{ transitionTimingFunction: 'var(--o6)' }}
              >
                <SilhouettePortrait className="w-full h-full" />
              </div>
            );
          }

          return (
            <div
              key={idx}
              className="w-[6.4rem] md:w-[9.6rem] aspect-[0.827586] shrink-0 overflow-hidden transition-all duration-700"
              style={{
                transitionDelay: isMorphing ? `${delayMs}ms` : `${delayMs}ms`,
                transitionTimingFunction: 'var(--o6)',
                transform: isMorphing
                  ? `translate(${flyX}px, -110vh) scale(0.82)`
                  : entered
                    ? 'translateY(0) scale(1)'
                    : 'translateY(16px) scale(0.88)',
                opacity: isMorphing ? 0 : entered ? 0.94 : 0,
              }}
            >
              <ProjectArtwork project={slot.project} className="w-full h-full !p-2" />
            </div>
          );
        })}
      </div>

      {/* Bottom Status & 1px Progress Line */}
      <div
        className={`absolute bottom-[var(--g)] inset-x-[var(--g)] flex flex-col gap-3 transition-opacity duration-300 ${
          isMorphing ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="flex justify-between text-[1.1rem] tracking-widest opacity-80">
          <span>LOADING PORTFOLIO</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="w-full h-[1px] bg-[var(--track)] overflow-hidden">
          <div
            className="h-full bg-[var(--w)] transition-transform duration-150 ease-linear origin-left"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
        </div>
      </div>
    </div>
  );
}
