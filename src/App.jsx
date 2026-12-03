import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { streamAndBuildDots } from './webgl/buildDots';
import { createDotPortraitScene } from './webgl/DotPortraitScene';
import { FALLBACK_REPOS, PROFILE } from './data/portfolioData';
import GitHubPortfolio from './components/GitHubPortfolio';

export default function App() {
  const [phase, setPhase] = useState('loading'); // 'loading' | 'ready'
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeView, setActiveView] = useState('hero'); // 'hero' | 'work'

  const stageRef = useRef(null);
  const pageRef = useRef(null);
  const portfolioPanelRef = useRef(null);
  const isPausedRef = useRef(false);

  // Horizontal scroll animation state (0 = hero portrait, 1 = right-side portfolio)
  const navRef = useRef({
    current: 0,
    target: 0,
    view: 'hero',
    settleTimer: null,
    touchStartX: 0,
    touchStartY: 0,
  });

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

  const goToView = useCallback((nextView) => {
    const nav = navRef.current;
    clearTimeout(nav.settleTimer);
    nav.target = nextView === 'work' ? 1 : 0;
    nav.view = nextView;
    setActiveView(nextView);
    if (nextView === 'hero' && portfolioPanelRef.current) {
      portfolioPanelRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    let cleanupScene = null;
    let cancelled = false;
    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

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
          isPausedRef,
          onReadyPhase: () => {
            if (!cancelled) setPhase('ready');
          },
        });
      } catch (err) {
        console.error('Failed to initialize 132,000-dot portrait:', err);
        if (!cancelled) setLoadError(true);
      }
    };

    boot();

    return () => {
      cancelled = true;
      cleanupScene?.();
    };
  }, []);

  // Continuous horizontal track damping loop
  useEffect(() => {
    let rafId = null;
    let lastMs = performance.now();

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastMs) * 0.001);
      lastMs = now;
      const nav = navRef.current;

      const diff = nav.target - nav.current;
      if (Math.abs(diff) > 0.0005) {
        nav.current += diff * (1 - Math.exp(-dt * 9.5));
      } else {
        nav.current = nav.target;
      }

      if (pageRef.current) {
        pageRef.current.style.setProperty('--hx', nav.current.toFixed(4));
      }

      // Pause WebGL drawing once portrait is completely scrolled off-screen
      isPausedRef.current = nav.current > 0.996;
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Downward wheel -> horizontal left-to-right scroll (and vertical list scroll inside portfolio)
  useEffect(() => {
    const onWheel = (e) => {
      if (drawerOpen) return;
      const nav = navRef.current;
      const panel = portfolioPanelRef.current;
      const primaryDelta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;

      if (nav.view === 'hero' || nav.current < 0.96) {
        // On hero (or actively transitioning): downward/right scroll scrubs horizontally toward portfolio
        if (primaryDelta !== 0) {
          e.preventDefault();
          const next = Math.max(0, Math.min(1, nav.target + primaryDelta * 0.0024));
          nav.target = next;
          clearTimeout(nav.settleTimer);
          nav.settleTimer = setTimeout(() => {
            if (nav.target >= 0.14) {
              goToView('work');
            } else {
              goToView('hero');
            }
          }, 95);
        }
        return;
      }

      // Inside right-side portfolio: allow normal downward/upward scroll through repos;
      // scrolling upward at the very top returns left to the portrait
      const atTop = !panel || panel.scrollTop <= 2;
      const isHorizontalLeft = e.deltaX < -18 && Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if ((atTop && e.deltaY < -14) || isHorizontalLeft) {
        e.preventDefault();
        goToView('hero');
      }
    };

    const onKeyDown = (e) => {
      if (drawerOpen) {
        if (e.key === 'Escape') setDrawerOpen(false);
        return;
      }
      if (e.key === 'ArrowRight' || (e.key === 'PageDown' && navRef.current.view === 'hero')) {
        goToView('work');
      } else if (e.key === 'ArrowLeft') {
        goToView('hero');
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      navRef.current.touchStartX = e.touches[0].clientX;
      navRef.current.touchStartY = e.touches[0].clientY;
    };

    const onTouchEnd = (e) => {
      if (drawerOpen || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - navRef.current.touchStartX;
      const dy = e.changedTouches[0].clientY - navRef.current.touchStartY;
      const nav = navRef.current;
      const panel = portfolioPanelRef.current;

      if (nav.view === 'hero') {
        // Swiping left or swiping up (scrolling down) reveals the right-side portfolio
        if (dx < -45 || (dy < -45 && Math.abs(dy) > Math.abs(dx))) {
          goToView('work');
        }
      } else {
        const atTop = !panel || panel.scrollTop <= 2;
        if (dx > 55 || (atTop && dy > 65 && Math.abs(dy) > Math.abs(dx))) {
          goToView('hero');
        }
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      clearTimeout(navRef.current.settleTimer);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [drawerOpen, goToView]);

  const pctInt = Math.round(progress * 100);
  const counterText = loadError
    ? 'Could not load'
    : String(Math.min(100, Math.max(0, pctInt))).padStart(3, '0');
  const labelText = loadError ? 'Refresh to try again' : '132,000 dots';

  return (
    <main
      ref={pageRef}
      className="page"
      data-phase={phase}
      data-view={activeView}
      data-drawer={drawerOpen ? 'open' : 'closed'}
    >
      <div className="track">
        {/* Left Panel: 132,000-Dot WebGL Portrait Hero */}
        <section className="hero-panel" aria-label="Portrait Hero">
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

          <a className="logo" href="./" aria-label="Reload Lakshay home">
            {PROFILE.monogram}
          </a>

          <h1 className="name">{PROFILE.name}</h1>
          <p className="tagline">{PROFILE.tagline}</p>
          <p className="hint">Move the light &middot; Scroll down &rarr;</p>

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

          <button
            type="button"
            className="work-cue"
            onClick={() => goToView('work')}
          >
            Work &rarr;
          </button>
        </section>

        {/* Right Panel: Live Auto-Updating GitHub Portfolio */}
        <GitHubPortfolio
          panelRef={portfolioPanelRef}
          onBackToHero={() => goToView('hero')}
          onOpenDrawer={() => setDrawerOpen(true)}
        />
      </div>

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
              ridge &amp; thin depth shading, 8-bit pixel meme glasses, 900 dust motes, cursor-driven
              head turn + key light, and a horizontal scroll-linked live GitHub repository index).
            </p>

            <div className="drawer-section-label">Latest Repositories</div>
            <div className="drawer-projects">
              {FALLBACK_REPOS.map((repo) => (
                <a
                  key={repo.id}
                  href={repo.homepage || repo.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="drawer-project"
                >
                  <div>
                    <div className="drawer-project-name">{repo.name}</div>
                    <div className="drawer-project-desc">{repo.description}</div>
                  </div>
                  <span className="drawer-project-stack">{repo.language || 'Repo'} &rarr;</span>
                </a>
              ))}
            </div>

            <div className="drawer-links">
              <a href={PROFILE.instagramUrl} target="_blank" rel="noreferrer">
                Instagram ({PROFILE.instagramHandle})
              </a>
              <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
                GitHub ({PROFILE.githubUsername})
              </a>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
