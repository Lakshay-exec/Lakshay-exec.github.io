import React, { useEffect, useMemo, useRef, useState } from 'react';
import { streamAndBuildDots } from './webgl/buildDots';
import { createDotPortraitScene } from './webgl/DotPortraitScene';
import { PROJECTS, PROFILE } from './data/portfolioData';

export default function App() {
  const [phase, setPhase] = useState('loading'); // 'loading' | 'ready'
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const stageRef = useRef(null);

  // Precompute 96 ring circle coordinates around radius 92
  const ringCircles = useMemo(() => {
    return Array.from({ length: 96 }, (_, i) => {
      const angle = (i / 96) * Math.PI * 2 - Math.PI / 2;
      return {
        index: i,
        cx: Number((92 * Math.cos(angle)).toFixed(2)),
        cy: Number((92 * Math.sin(angle)).toFixed(2)),
      };
    });
  }, []);

  useEffect(() => {
    let cleanupScene = null;
    let cancelled = false;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const boot = async () => {
      try {
        const dotResult = await streamAndBuildDots('./lakshay-bust.glb', (p) => {
          if (!cancelled) setProgress(p);
        });
        if (cancelled) {
          dotResult.geometry.dispose();
          return;
        }

        setProgress(1);
        if (!reducedMotion) {
          await new Promise((r) => setTimeout(r, 380));
        }
        if (cancelled || !stageRef.current) return;

        cleanupScene = createDotPortraitScene(stageRef.current, dotResult, {
          reducedMotion,
          onReadyPhase: () => {
            if (!cancelled) setPhase('ready');
          },
        });
      } catch (err) {
        console.error('Failed to initialize 66,000-dot portrait:', err);
        if (!cancelled) setLoadError(true);
      }
    };

    boot();

    return () => {
      cancelled = true;
      cleanupScene?.();
    };
  }, []);

  const pctInt = Math.round(progress * 100);
  const counterText = loadError
    ? 'Could not load'
    : String(Math.min(100, Math.max(0, pctInt))).padStart(3, '0');
  const labelText = loadError ? 'Refresh to try again' : '132,000 dots';

  return (
    <main
      className="page"
      data-phase={phase}
      data-drawer={drawerOpen ? 'open' : 'closed'}
    >
      <div className="stage" ref={stageRef} aria-hidden="true" />

      <div
        className="loader"
        role="progressbar"
        aria-label="Loading the dots"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pctInt}
      >
        <svg className="loader-ring" viewBox="-110 -110 220 220" aria-hidden="true">
          {ringCircles.map((c) => {
            const isLit = !loadError && c.index / 96 < progress;
            return (
              <circle
                key={c.index}
                cx={c.cx}
                cy={c.cy}
                data-on={isLit ? 'true' : undefined}
              />
            );
          })}
        </svg>
        <span className="loader-counter">{counterText}</span>
        <span className="loader-label">{labelText}</span>
      </div>

      <a className="logo" href="./">
        Lakshay.
      </a>

      <h1 className="name">Lakshay</h1>
      <p className="tagline">Loves solving problems</p>
      <p className="hint">Move the light</p>

      <a
        href="#how-this-was-made"
        className="pill"
        onClick={(e) => {
          e.preventDefault();
          setDrawerOpen(true);
        }}
      >
        How this page was made &rarr;
      </a>

      {drawerOpen && (
        <div
          className="drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="drawer-card" role="dialog" aria-label="About and selected work">
            <div className="drawer-header">
              <h2 className="drawer-title">Lakshay.</h2>
              <button
                type="button"
                className="drawer-close"
                onClick={() => setDrawerOpen(false)}
              >
                Close &times;
              </button>
            </div>

            <p className="drawer-sub">
              A WebGL point-cloud bust sculpted from 132,000 additive Gaussian dots in three.js
              (streamed GLB geometry, MeshSurfaceSampler, 3D voxel density balancing, spatial-hash
              ridge &amp; thin depth shading, 8-bit pixel meme glasses, 900 dust motes, and
              cursor-driven head turn + key light).
            </p>

            <div className="drawer-section-label">Selected Work</div>
            <div className="drawer-projects">
              {PROJECTS.map((proj) => (
                <a
                  key={proj.slug}
                  href={proj.liveUrl || proj.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="drawer-project"
                >
                  <div>
                    <div className="drawer-project-name">{proj.name}</div>
                    <div className="drawer-project-desc">
                      {proj.specs[0]} &middot; {proj.year}
                    </div>
                  </div>
                  <span className="drawer-project-stack">{proj.stack} &rarr;</span>
                </a>
              ))}
            </div>

            <div className="drawer-links">
              <a href={PROFILE.instagramUrl} target="_blank" rel="noreferrer">
                Instagram ({PROFILE.instagramHandle})
              </a>
              <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
                GitHub (Lakshay-exec)
              </a>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
