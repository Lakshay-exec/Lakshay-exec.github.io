import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { streamAndBuildDots } from './webgl/buildDots';
import { createDotPortraitScene } from './webgl/DotPortraitScene';
import {
  buildProjectMorphTarget,
  buildSectionAmbientTarget,
} from './webgl/buildMorphTargets';
import {
  buildSectionsWithGitHub,
  FALLBACK_REPOS,
  PROFILE,
} from './data/portfolioData';

const CACHE_KEY = 'lakshay_github_repos_v4';
const CACHE_TTL_MS = 5 * 60 * 1000;

function CardGlyph({ type, muted = false }) {
  const cls = `card-glyph${muted ? ' card-glyph-muted' : ''}`;
  if (type === 'aetherroute') {
    return (
      <svg className={cls} viewBox="0 0 256 256" fill="none" aria-hidden="true">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M54 164C37 128 44 82 77 57C110 32 154 35 185 55C210 71 222 101 218 128" stroke="#eef0f3" strokeWidth="14" />
          <path d="M218 128C221 160 204 191 174 207C145 223 111 219 86 203C69 192 58 177 54 164" stroke="#7fd8e8" strokeWidth="14" />
          <path d="M76 88C95 61 127 54 153 67C179 80 191 106 181 132C172 159 144 177 118 167C99 160 91 142 99 126" stroke="#4fb7eb" strokeWidth="11" />
        </g>
        <circle cx="54" cy="164" r="9" fill="#7fd8e8" />
        <circle cx="218" cy="128" r="8" fill="#eef0f3" />
        <path d="M128 111L145 128L128 145L111 128Z" fill="#eef0f3" />
      </svg>
    );
  }
  if (type === 'pulse') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="21" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" />
        <path
          d="M11 33H20L25 20L31 44L37 26L41 33H53"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === 'mobile') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="20" y="10" width="24" height="44" rx="5" stroke="currentColor" strokeWidth="2.5" />
        <line x1="28" y1="47" x2="36" y2="47" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M26 28C29 24 35 24 38 28M29 33C31 30.5 33 30.5 35 33" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'bitcoin') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="2.4" />
        <path
          d="M27 20V44M35 20V44M23 24H35.5C38.5 24 40.5 25.8 40.5 28.2C40.5 30.6 38.5 32 35.5 32H23M23 32H36.5C39.8 32 42 33.8 42 36.4C42 39 39.8 40.5 36.5 40.5H23"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === 'wave') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M10 32C16 20 22 20 28 32C34 44 40 44 46 32C49 26 52 24 55 24" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M10 42C16 32 22 32 28 42C34 52 40 52 46 42" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
        <circle cx="32" cy="18" r="2.5" fill="currentColor" />
      </svg>
    );
  }
  if (type === 'threads-at') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M44 31c0-9.5-6.2-15.5-14.5-15.5-9.2 0-16 7-16 16.5s6.8 16.5 16.3 16.5c5 0 9.1-1.6 12-4.4"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M38.5 31.5c0 4.8-3.4 8.2-7.8 8.2-4.2 0-7.2-3-7.2-7.4 0-4.6 3.2-7.8 7.6-7.8 4.2 0 7.4 3 7.4 7v2.4c0 3.2 2 5 4.4 5 2.5 0 4.6-2.3 4.6-6.8"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (type === 'instagram') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="13" y="13" width="38" height="38" rx="11" stroke="currentColor" strokeWidth="3.2" />
        <circle cx="32" cy="32" r="9" stroke="currentColor" strokeWidth="3.2" />
        <circle cx="43.5" cy="20.5" r="2.4" fill="currentColor" />
      </svg>
    );
  }
  if (type === 'youtube') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="10" y="17" width="44" height="30" rx="8" stroke="currentColor" strokeWidth="2.8" strokeDasharray="4 3" />
        <path d="M27 25.5L39.5 32L27 38.5V25.5Z" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'examformfit') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="13" y="10" width="30" height="40" rx="5" stroke="currentColor" strokeWidth="2.6" />
        <rect x="19" y="16" width="12" height="14" rx="2" stroke="currentColor" strokeWidth="2" />
        <circle cx="25" cy="21" r="2.3" fill="currentColor" />
        <path d="M21 28c0-2 1.8-3.2 4-3.2s4 1.2 4 3.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="19" y1="36" x2="35" y2="36" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="19" y1="42" x2="30" y2="42" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="44" cy="44" r="10" fill="#0e0f11" stroke="currentColor" strokeWidth="2.6" />
        <path d="M39.8 44.2L42.8 47.2L48.5 41.2" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'matrix') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        {[14, 28, 42].map((y) =>
          [14, 28, 42].map((x) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="8"
              height="8"
              rx="1.5"
              fill={x === 28 && y === 28 ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2"
            />
          ))
        )}
      </svg>
    );
  }
  if (type === 'portfolio') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="32" rx="20" ry="8.5" transform="rotate(-25 32 32)" stroke="currentColor" strokeWidth="2.4" />
        <ellipse cx="32" cy="32" rx="20" ry="8.5" transform="rotate(35 32 32)" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="32" cy="32" r="4" fill="currentColor" />
      </svg>
    );
  }
  if (type === 'oss') {
    return (
      <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="21" cy="20" r="4" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="21" cy="44" r="4" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="43" cy="32" r="4" stroke="currentColor" strokeWidth="2.4" />
        <path d="M21 24V40M25 22C33 22 33 32 39 32" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3 3" />
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="15" y="15" width="34" height="34" rx="6" stroke="currentColor" strokeWidth="2.2" strokeDasharray="4 4" />
      <circle cx="32" cy="32" r="3" fill="currentColor" opacity="0.6" />
    </svg>
  );
}

export default function App() {
  const [phase, setPhase] = useState('loading');
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [sections, setSections] = useState(() => buildSectionsWithGitHub(FALLBACK_REPOS));
  const [syncState, setSyncState] = useState('syncing');
  const [displayPage, setDisplayPage] = useState(0);
  const [activeProject, setActiveProject] = useState(null);
  const [detailHudVisible, setDetailHudVisible] = useState(false);

  const stageRef = useRef(null);
  const pageRef = useRef(null);
  const sceneCtrlRef = useRef(null);
  const morphCacheRef = useRef(new Map());

  const detailRef = useRef({
    project: null,
    sectionIdx: 0,
    current: 0,
    target: 0,
    active: false,
  });

  const scrollRef = useRef({
    current: 0,
    target: 0,
    anchorPage: 0,
    dir: 1,
    settleTimer: null,
    touchStartY: 0,
    lastRounded: 0,
  });

  const totalPages = 1 + sections.length;
  const totalPagesRef = useRef(totalPages);
  totalPagesRef.current = totalPages;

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

  const getTargetByKey = useCallback((key) => {
    if (!key || key === 'hero') return null;
    const existing = morphCacheRef.current.get(key);
    if (existing) return existing;

    let built = null;
    if (key.startsWith('section:')) {
      const idx = Number(key.slice('section:'.length)) || 0;
      built = buildSectionAmbientTarget(idx, 132000);
    } else if (key.startsWith('project:')) {
      const slug = key.slice('project:'.length);
      const proj = detailRef.current.project?.slug === slug ? detailRef.current.project : null;
      if (proj) built = buildProjectMorphTarget(proj, 132000);
    }
    if (built) morphCacheRef.current.set(key, built);
    return built;
  }, []);

  const openProjectDetail = useCallback(
    (card, secIdx) => {
      if (!card || card.status !== 'complete') return;
      getTargetByKey(`section:${secIdx}`);
      detailRef.current.project = card;
      detailRef.current.sectionIdx = secIdx;
      morphCacheRef.current.set(`project:${card.slug}`, buildProjectMorphTarget(card, 132000));
      detailRef.current.active = true;
      detailRef.current.target = 1;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      detailRef.current.current = reduced ? 1 : 0;
      setDetailHudVisible(reduced);
      setActiveProject({ ...card, sectionIdx: secIdx });
    },
    [getTargetByKey]
  );

  const closeProjectDetail = useCallback(() => {
    if (!detailRef.current.active) return;
    detailRef.current.target = 0;
    setDetailHudVisible(false);
  }, []);

  const jumpToPage = useCallback((idx) => {
    if (detailRef.current.active) {
      detailRef.current.target = 0;
      setDetailHudVisible(false);
    }
    const maxPage = Math.max(0, totalPagesRef.current - 1);
    const clamped = Math.max(0, Math.min(maxPage, idx));
    const st = scrollRef.current;
    clearTimeout(st.settleTimer);
    st.dir = clamped >= st.current ? 1 : -1;
    st.anchorPage = clamped;
    st.target = clamped;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadRepos = async () => {
      try {
        const cachedRaw = sessionStorage.getItem(CACHE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && Array.isArray(parsed.repos) && Date.now() - parsed.ts < CACHE_TTL_MS) {
            if (!cancelled) {
              setSections(buildSectionsWithGitHub(parsed.repos));
              setSyncState('live');
            }
            return;
          }
        }
      } catch {
        // Ignore storage errors
      }

      try {
        const url = `https://api.github.com/users/${PROFILE.githubUsername}/repos?sort=created&direction=asc&per_page=100`;
        const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) throw new Error(`GitHub API ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error('Invalid payload');

        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), repos: data }));
        } catch {
          // Ignore quota issues
        }
        if (!cancelled) {
          setSections(buildSectionsWithGitHub(data));
          setSyncState('live');
        }
      } catch (err) {
        console.warn('GitHub sync using fallback snapshot:', err);
        if (!cancelled) setSyncState('cached');
      }
    };

    loadRepos();
    return () => {
      cancelled = true;
    };
  }, []);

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

        setTimeout(() => {
          if (!cancelled) getTargetByKey('section:0');
        }, 600);
      } catch (err) {
        console.error('Failed to initialize WebGL scene:', err);
        if (!cancelled) setLoadError(true);
      }
    };

    boot();
    return () => {
      cancelled = true;
      sceneCtrlRef.current?.destroy();
      sceneCtrlRef.current = null;
    };
  }, [getTargetByKey]);

  useEffect(() => {
    let rafId = null;
    let lastMs = performance.now();

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastMs) * 0.001);
      lastMs = now;

      const dRef = detailRef.current;
      const st = scrollRef.current;

      if (dRef.active) {
        const dDiff = dRef.target - dRef.current;
        if (Math.abs(dDiff) > 0.001) {
          dRef.current += dDiff * (1 - Math.exp(-dt * 4.4));
        } else {
          dRef.current = dRef.target;
        }

        if (dRef.target === 1 && dRef.current > 0.55) {
          setDetailHudVisible(true);
        }

        if (dRef.target === 0 && dRef.current <= 0.015) {
          dRef.current = 0;
          dRef.active = false;
          dRef.project = null;
          setActiveProject(null);
          setDetailHudVisible(false);
        } else if (sceneCtrlRef.current && phase === 'ready' && dRef.project) {
          const secKey = `section:${dRef.sectionIdx}`;
          const projKey = `project:${dRef.project.slug}`;
          const dir = dRef.target >= 0.5 ? 1 : -1;
          sceneCtrlRef.current.setTransition(secKey, projKey, dRef.current, dir, getTargetByKey);
        }

        if (pageRef.current) {
          const secOpacity = Math.max(0, 1 - dRef.current * 4.2);
          pageRef.current.style.setProperty('--hud-opacity', secOpacity.toFixed(3));
        }
      } else {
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
          const keyA = pageA === 0 ? 'hero' : `section:${pageA - 1}`;
          const keyB = pageB === 0 ? 'hero' : `section:${pageB - 1}`;
          sceneCtrlRef.current.setTransition(keyA, keyB, morphT, st.dir, getTargetByKey);
        }

        const nearest = Math.round(cur);
        const distFromPage = Math.abs(cur - nearest);
        const pageHudOpacity = Math.max(0, 1 - distFromPage * 3.1);

        if (pageRef.current) {
          pageRef.current.style.setProperty('--hud-opacity', pageHudOpacity.toFixed(3));
        }

        if (nearest !== st.lastRounded) {
          st.lastRounded = nearest;
          setDisplayPage(nearest);
          if (nearest > 0 && nearest < totalPagesRef.current) {
            getTargetByKey(`section:${nearest - 1}`);
          }
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [phase, getTargetByKey]);

  useEffect(() => {
    const onWheel = (e) => {
      if (phase !== 'ready') return;
      if (detailRef.current.active) return;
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
      if (e.key === 'Escape' && detailRef.current.active) {
        closeProjectDetail();
        return;
      }
      if (detailRef.current.active) return;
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
      if (detailRef.current.active) return;
      const dy = e.changedTouches[0].clientY - scrollRef.current.touchStartY;
      const cur = Math.round(scrollRef.current.target);
      if (dy < -48) jumpToPage(cur + 1);
      else if (dy > 48) jumpToPage(cur - 1);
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
  }, [phase, jumpToPage, closeProjectDetail]);

  const pctInt = Math.round(progress * 100);
  const counterText = loadError
    ? 'Could not load'
    : String(Math.min(100, Math.max(0, pctInt))).padStart(3, '0');
  const labelText = loadError ? 'Refresh to try again' : '132,000 dots';

  const activeSectionIdx = displayPage > 0 ? displayPage - 1 : -1;
  const activeSection = activeSectionIdx >= 0 ? sections[activeSectionIdx] : null;
  const detailSection =
    activeProject && typeof activeProject.sectionIdx === 'number'
      ? sections[activeProject.sectionIdx]
      : null;

  return (
    <main
      ref={pageRef}
      className="page"
      data-phase={phase}
      data-page={activeProject ? 'detail' : displayPage === 0 ? 'hero' : 'section'}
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
      <a
        className="logo"
        href="./"
        onClick={(e) => {
          if (displayPage > 0 || activeProject) {
            e.preventDefault();
            jumpToPage(0);
          }
        }}
        aria-label="Back to Lakshay portrait home"
      >
        {PROFILE.monogram}
      </a>

      {/* Page 0 Hero HUD + Top Social Links */}
      {displayPage === 0 && !activeProject && (
        <>
          <nav className="hero-top-socials" aria-label="Social links">
            <a href={PROFILE.instagramUrl} target="_blank" rel="noreferrer">
              Instagram
            </a>
            <span aria-hidden="true">&middot;</span>
            <a href={PROFILE.linkedinUrl} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
            <span aria-hidden="true">&middot;</span>
            <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <span aria-hidden="true">&middot;</span>
            <a href={PROFILE.xUrl} target="_blank" rel="noreferrer">
              X
            </a>
          </nav>

          <div className="morph-hud">
            <h1 className="name">{PROFILE.name}</h1>
            <p className="tagline">{PROFILE.tagline}</p>
            <p className="hint">Move the light &middot; Scroll down</p>
          </div>
        </>
      )}

      {/* Pages 1..4: Category Sections with 3 Vertical Project Cards Each */}
      {activeSection && !activeProject && (
        <section className="section-stage" aria-label={activeSection.title}>
          <header className="section-header">
            <div className="section-eyebrow">
              <span className="status-dot" data-state={syncState} aria-hidden="true" />
              <span>
                SECTION {activeSection.index} / 0{sections.length}
                {' \u00b7 '}
                {syncState === 'live' ? 'LIVE GITHUB SYNC' : 'PORTFOLIO'}
              </span>
            </div>
            <h2 className="section-title">{activeSection.title}</h2>
            <p className="section-subtitle">{activeSection.subtitle}</p>
          </header>

          <div className="cards-grid">
            {activeSection.cards.map((card, i) => {
              const isComplete = card.status === 'complete';
              const isDown = card.status === 'down';
              return (
                <article
                  key={card.slug}
                  className={`project-card project-card--${card.status}`}
                  role={isComplete ? 'button' : undefined}
                  tabIndex={isComplete ? 0 : undefined}
                  onClick={isComplete ? () => openProjectDetail(card, activeSectionIdx) : undefined}
                  onKeyDown={
                    isComplete
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openProjectDetail(card, activeSectionIdx);
                          }
                        }
                      : undefined
                  }
                  aria-label={
                    isComplete
                      ? `Open ${card.title} 3D view`
                      : `${card.title} (${card.statusText})`
                  }
                >
                  <div className="card-top-bar">
                    <span className="card-slot">0{i + 1}</span>
                    <span className="card-badge" data-status={card.status}>
                      <span className="card-badge-dot" aria-hidden="true" />
                      {card.statusText}
                    </span>
                  </div>

                  <div className="card-glyph-wrap">
                    <CardGlyph type={card.logoType} muted={!isComplete} />
                  </div>

                  <div className="card-body">
                    <h3 className="card-title">{card.title}</h3>
                    <p className="card-desc">{card.shortDesc}</p>
                  </div>

                  <div className="card-footer">
                    <span className="card-lang">{card.language || 'Project'}</span>
                    {isComplete ? (
                      <span className="card-cta">Form 3D Logo &rarr;</span>
                    ) : isDown ? (
                      <span className="card-cta card-cta-down">Working on it</span>
                    ) : (
                      <span className="card-cta card-cta-soon">Coming Soon</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Clicked Project Detail View: 132k Dot Logo Above + Project Description Downward */}
      {activeProject && (
        <section
          className={`project-detail-overlay${detailHudVisible ? ' is-visible' : ''}`}
          aria-label={`${activeProject.title} project details`}
        >
          <button
            type="button"
            className="detail-back-btn"
            onClick={closeProjectDetail}
          >
            &larr; Back to {detailSection ? detailSection.title : 'Section'}
          </button>

          <div className="project-detail-downward">
            <div className="detail-eyebrow">
              <span>{detailSection?.index || '01'} &middot; {detailSection?.title}</span>
              {activeProject.language && <span className="repo-lang">{activeProject.language}</span>}
              {activeProject.stargazers_count > 0 && (
                <span className="repo-stars">{'\u2605'} {activeProject.stargazers_count}</span>
              )}
            </div>

            <h2 className="detail-title">{activeProject.title}</h2>
            <p className="detail-desc">{activeProject.fullDesc}</p>

            <div className="detail-actions">
              {activeProject.homepage && (
                <a
                  href={activeProject.homepage}
                  target="_blank"
                  rel="noreferrer"
                  className="repo-link repo-link-live"
                >
                  Live {'\u2197'}
                </a>
              )}
              {activeProject.html_url && (
                <a
                  href={activeProject.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="repo-link"
                >
                  Code &rarr;
                </a>
              )}
              <span className="repo-hud-socials">
                <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
                  @{PROFILE.githubUsername}
                </a>
                <span>&middot;</span>
                <a href={PROFILE.instagramUrl} target="_blank" rel="noreferrer">
                  {PROFILE.instagramHandle}
                </a>
                <span>&middot;</span>
                <a href={PROFILE.linkedinUrl} target="_blank" rel="noreferrer">
                  LinkedIn
                </a>
                <span>&middot;</span>
                <a href={PROFILE.xUrl} target="_blank" rel="noreferrer">
                  X
                </a>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Vertical Page Indicator Rail (00 Hero + 01..04 Sections) */}
      {phase === 'ready' && !activeProject && (
        <nav className="page-rail" aria-label="Portfolio sections">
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
          {sections.map((sec, i) => {
            const idx = i + 1;
            return (
              <button
                key={sec.id}
                type="button"
                className="rail-item"
                data-active={displayPage === idx ? 'true' : undefined}
                onClick={() => jumpToPage(idx)}
                title={sec.title}
                aria-label={`${sec.title} section`}
              >
                <span className="rail-label">{sec.index}</span>
                <span className="rail-dot" />
              </button>
            );
          })}
        </nav>
      )}
    </main>
  );
}
