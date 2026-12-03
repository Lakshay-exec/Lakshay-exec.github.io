import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { streamAndBuildDots } from './webgl/buildDots';
import { createDotPortraitScene } from './webgl/DotPortraitScene';
import { buildRepoMorphTarget } from './webgl/buildMorphTargets';
import { FALLBACK_REPOS, PROFILE } from './data/portfolioData';

const CACHE_KEY = 'lakshay_github_repos_v1';
const CACHE_TTL_MS = 5 * 60 * 1000;

function normalizeRepos(rawList) {
  return rawList
    .filter(
      (repo) =>
        repo &&
        !repo.fork &&
        !repo.archived &&
        repo.name &&
        repo.name.toLowerCase() !== PROFILE.githubUsername.toLowerCase()
    )
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

function formatMonthYear(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export default function App() {
  const [phase, setPhase] = useState('loading'); // 'loading' | 'ready'
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [repos, setRepos] = useState(() => normalizeRepos(FALLBACK_REPOS));
  const [syncState, setSyncState] = useState('syncing'); // 'syncing' | 'live' | 'cached'
  const [displayPage, setDisplayPage] = useState(0); // 0 = Portrait Hero, 1..N = Repo Pages

  const stageRef = useRef(null);
  const pageRef = useRef(null);
  const sceneCtrlRef = useRef(null);
  const morphCacheRef = useRef(new Map());
  const reposRef = useRef(repos);
  reposRef.current = repos;

  const scrollRef = useRef({
    current: 0,
    target: 0,
    anchorPage: 0,
    dir: 1,
    settleTimer: null,
    touchStartY: 0,
    lastRounded: 0,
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

  // Lazy-build & cache 132,000-dot 3D sculpture + typography for any repo page
  const getPageTarget = useCallback((pageIdx) => {
    if (pageIdx <= 0) return null;
    const list = reposRef.current;
    const repo = list[pageIdx - 1];
    if (!repo) return null;
    const cacheKey = `${pageIdx}:${repo.name}`;
    const existing = morphCacheRef.current.get(cacheKey);
    if (existing) return existing;
    const built = buildRepoMorphTarget(repo, pageIdx, 132000);
    morphCacheRef.current.set(cacheKey, built);
    return built;
  }, []);

  const totalPages = 1 + repos.length;
  const totalPagesRef = useRef(totalPages);
  totalPagesRef.current = totalPages;

  const jumpToPage = useCallback((idx) => {
    const maxPage = Math.max(0, totalPagesRef.current - 1);
    const clamped = Math.max(0, Math.min(maxPage, idx));
    const st = scrollRef.current;
    clearTimeout(st.settleTimer);
    st.dir = clamped >= st.current ? 1 : -1;
    st.anchorPage = clamped;
    st.target = clamped;
  }, []);

  // Live GitHub sync on mount
  useEffect(() => {
    let cancelled = false;

    const loadRepos = async () => {
      try {
        const cachedRaw = sessionStorage.getItem(CACHE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && Array.isArray(parsed.repos) && Date.now() - parsed.ts < CACHE_TTL_MS) {
            if (!cancelled) {
              setRepos(normalizeRepos(parsed.repos));
              setSyncState('live');
            }
            return;
          }
        }
      } catch {
        // Ignore storage access errors
      }

      try {
        const url = `https://api.github.com/users/${PROFILE.githubUsername}/repos?sort=created&direction=asc&per_page=100`;
        const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) throw new Error(`GitHub API ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error('Invalid GitHub payload');

        const normalized = normalizeRepos(data);
        try {
          sessionStorage.setItem(
            CACHE_KEY,
            JSON.stringify({ ts: Date.now(), repos: normalized })
          );
        } catch {
          // Ignore quota issues
        }
        if (!cancelled) {
          morphCacheRef.current.clear();
          setRepos(normalized);
          setSyncState('live');
        }
      } catch (err) {
        console.warn('GitHub sync falling back to snapshot:', err);
        if (!cancelled) setSyncState('cached');
      }
    };

    loadRepos();
    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize 132,000-dot WebGL scene
  useEffect(() => {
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

        const ctrl = createDotPortraitScene(stageRef.current, dotResult, {
          reducedMotion,
          onReadyPhase: () => {
            if (!cancelled) setPhase('ready');
          },
        });
        sceneCtrlRef.current = ctrl;

        // Warm up Repo Page 1 target asynchronously right after hero mounts
        setTimeout(() => {
          if (!cancelled && reposRef.current.length > 0) {
            getPageTarget(1);
          }
        }, 600);
      } catch (err) {
        console.error('Failed to initialize 132,000-dot portrait:', err);
        if (!cancelled) setLoadError(true);
      }
    };

    boot();

    return () => {
      cancelled = true;
      sceneCtrlRef.current?.destroy();
      sceneCtrlRef.current = null;
    };
  }, [getPageTarget]);

  // Continuous 60fps morph scroll loop driving NaonTech wave dispersion
  useEffect(() => {
    let rafId = null;
    let lastMs = performance.now();

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastMs) * 0.001);
      lastMs = now;
      const st = scrollRef.current;
      const maxPage = Math.max(0, totalPagesRef.current - 1);

      st.target = Math.max(0, Math.min(maxPage, st.target));
      const diff = st.target - st.current;
      if (Math.abs(diff) > 0.0004) {
        st.current += diff * (1 - Math.exp(-dt * 5.2));
      } else {
        st.current = st.target;
      }

      const cur = Math.max(0, Math.min(maxPage, st.current));
      const pageA = Math.min(maxPage, Math.floor(cur));
      const pageB = Math.min(maxPage, pageA + 1);
      const morphT = cur - pageA;

      if (sceneCtrlRef.current && phase === 'ready') {
        sceneCtrlRef.current.setTransition(pageA, pageB, morphT, st.dir, getPageTarget);
      }

      // Compute clean HUD visibility: fades smoothly out mid-wave when morphing between pages
      const nearest = Math.round(cur);
      const distFromPage = Math.abs(cur - nearest);
      const pageHudOpacity = Math.max(0, 1 - distFromPage * 3.1);

      if (pageRef.current) {
        pageRef.current.style.setProperty('--hud-opacity', pageHudOpacity.toFixed(3));
      }

      if (nearest !== st.lastRounded) {
        st.lastRounded = nearest;
        setDisplayPage(nearest);
        // Pre-warm next page silently
        if (nearest + 1 < totalPagesRef.current) {
          getPageTarget(nearest + 1);
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [phase, getPageTarget]);

  // Vertical wheel, keyboard & touch scroll -> commands dots to disperse & reform
  useEffect(() => {
    const onWheel = (e) => {
      if (phase !== 'ready') return;
      e.preventDefault();
      const st = scrollRef.current;
      const maxPage = Math.max(0, totalPagesRef.current - 1);
      const delta = e.deltaY || e.deltaX;
      if (delta === 0) return;

      st.dir = delta > 0 ? 1 : -1;
      st.target = Math.max(0, Math.min(maxPage, st.target + delta * 0.0014));

      clearTimeout(st.settleTimer);
      st.settleTimer = setTimeout(() => {
        const diffFromAnchor = st.target - st.anchorPage;
        let nextPage = Math.round(st.target);
        if (Math.abs(diffFromAnchor) > 0.14 && nextPage === st.anchorPage) {
          nextPage = st.anchorPage + (diffFromAnchor > 0 ? 1 : -1);
        }
        nextPage = Math.max(0, Math.min(maxPage, nextPage));
        st.anchorPage = nextPage;
        st.target = nextPage;
      }, 145);
    };

    const onKeyDown = (e) => {
      if (phase !== 'ready') return;
      const st = scrollRef.current;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToPage(Math.round(st.target) + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToPage(Math.round(st.target) - 1);
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      scrollRef.current.touchStartY = e.touches[0].clientY;
    };

    const onTouchEnd = (e) => {
      if (phase !== 'ready' || e.changedTouches.length !== 1) return;
      const dy = e.changedTouches[0].clientY - scrollRef.current.touchStartY;
      const cur = Math.round(scrollRef.current.target);
      if (dy < -42) jumpToPage(cur + 1);
      else if (dy > 42) jumpToPage(cur - 1);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      clearTimeout(scrollRef.current.settleTimer);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [phase, jumpToPage]);

  const pctInt = Math.round(progress * 100);
  const counterText = loadError
    ? 'Could not load'
    : String(Math.min(100, Math.max(0, pctInt))).padStart(3, '0');
  const labelText = loadError ? 'Refresh to try again' : '132,000 dots';

  const currentRepo = displayPage > 0 ? repos[displayPage - 1] : null;
  const cleanHome =
    currentRepo &&
    currentRepo.homepage &&
    currentRepo.homepage.trim() &&
    currentRepo.homepage.trim() !== currentRepo.html_url
      ? currentRepo.homepage.trim()
      : null;

  return (
    <main
      ref={pageRef}
      className="page"
      data-phase={phase}
      data-page={displayPage === 0 ? 'hero' : 'repo'}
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

      {/* Persistent minimal top-left reload mark */}
      <a className="logo" href="./" aria-label="Reload Lakshay home">
        {PROFILE.monogram}
      </a>

      {/* Page 0: Portrait Hero HUD */}
      {displayPage === 0 && (
        <div className="morph-hud">
          <h1 className="name">{PROFILE.name}</h1>
          <p className="tagline">{PROFILE.tagline}</p>
          <p className="hint">Move the light &middot; Scroll down</p>
        </div>
      )}

      {/* Pages 1..N: Single Repo Info HUD */}
      {currentRepo && (
        <section className="repo-hud" aria-label={`Repository ${currentRepo.name}`}>
          <div className="repo-hud-eyebrow">
            <span className="status-dot" data-state={syncState} aria-hidden="true" />
            <span>
              {String(displayPage).padStart(2, '0')} / {String(repos.length).padStart(2, '0')}
              {' \u00b7 '}
              {formatMonthYear(currentRepo.created_at)}
              {' \u00b7 '}
              {syncState === 'live' ? 'LIVE GITHUB SYNC' : 'GITHUB REPO'}
            </span>
          </div>

          <div className="repo-hud-title-row">
            <h2 className="repo-hud-title">{currentRepo.name}</h2>
            {currentRepo.language && <span className="repo-lang">{currentRepo.language}</span>}
            {currentRepo.stargazers_count > 0 && (
              <span className="repo-stars">{'\u2605'} {currentRepo.stargazers_count}</span>
            )}
          </div>

          <p className="repo-hud-desc">
            {currentRepo.description || 'Open-source repository synced automatically from GitHub.'}
          </p>

          <div className="repo-hud-actions">
            {cleanHome && (
              <a
                href={cleanHome}
                target="_blank"
                rel="noreferrer"
                className="repo-link repo-link-live"
              >
                Live &nearr;
              </a>
            )}
            <a
              href={currentRepo.html_url}
              target="_blank"
              rel="noreferrer"
              className="repo-link"
            >
              Code &rarr;
            </a>
            <span className="repo-hud-socials">
              <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
                @{PROFILE.githubUsername}
              </a>
              <span>&middot;</span>
              <a href={PROFILE.instagramUrl} target="_blank" rel="noreferrer">
                {PROFILE.instagramHandle}
              </a>
            </span>
          </div>
        </section>
      )}

      {/* Vertical Page Progress Rail */}
      {phase === 'ready' && (
        <nav className="page-rail" aria-label="Scroll pages">
          <button
            type="button"
            className="rail-item"
            data-active={displayPage === 0 ? 'true' : undefined}
            onClick={() => jumpToPage(0)}
            title="Portrait"
            aria-label="Portrait Hero"
          >
            <span className="rail-label">00</span>
            <span className="rail-dot" />
          </button>
          {repos.map((r, i) => {
            const idx = i + 1;
            return (
              <button
                key={r.id || r.name}
                type="button"
                className="rail-item"
                data-active={displayPage === idx ? 'true' : undefined}
                onClick={() => jumpToPage(idx)}
                title={r.name}
                aria-label={`${r.name} repository`}
              >
                <span className="rail-label">{String(idx).padStart(2, '0')}</span>
                <span className="rail-dot" />
              </button>
            );
          })}
        </nav>
      )}
    </main>
  );
}
