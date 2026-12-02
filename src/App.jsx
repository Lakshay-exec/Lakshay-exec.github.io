import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PROFILE, PROJECTS } from './data/portfolioData';
import {
  HeroWordmark,
  Interactive3DMark,
  Monogram,
  SilhouettePortrait,
} from './components/Monogram';
import { ProjectArtwork } from './components/ProjectVisuals';
import { Preloader } from './components/Preloader';
import { WebGLPreview } from './components/WebGLPreview';
import { useSmoothScroll } from './hooks/useVirtualScroll';

export default function App() {
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [activeProjectSlug, setActiveProjectSlug] = useState(null);
  const [routeWiping, setRouteWiping] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [normMouse, setNormMouse] = useState({ x: 0.5, y: 0.5 });
  const [cursorLabel, setCursorLabel] = useState(null);
  const [footerRipple, setFooterRipple] = useState({ x: 0, y: 0 });
  const [vp, setVp] = useState({ w: 1440, h: 900 });

  const worksRef = useRef(null);
  const heroContainerRef = useRef(null);

  const { y: smoothY, velocity } = useSmoothScroll(!activeProjectSlug);

  // Track viewport size
  useEffect(() => {
    const updateVp = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    updateVp();
    window.addEventListener('resize', updateVp);
    return () => window.removeEventListener('resize', updateVp);
  }, []);

  // Sync URL path on load and browser back/forward
  useEffect(() => {
    const syncFromPath = () => {
      const path = window.location.pathname;
      if (path === '/about') {
        setAboutOpen(true);
        setActiveProjectSlug(null);
      } else if (path.startsWith('/work/')) {
        const slug = path.replace('/work/', '').replace(/\/$/, '');
        const match = PROJECTS.find((p) => p.slug === slug);
        if (match) {
          setActiveProjectSlug(match.slug);
          setAboutOpen(false);
        }
      } else {
        setAboutOpen(false);
        setActiveProjectSlug(null);
      }
    };
    syncFromPath();
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
  }, []);

  // Global mouse tracking for custom cursor + WebGL shader parallax
  useEffect(() => {
    const onMove = (e) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
      setNormMouse({
        x: e.clientX / Math.max(1, window.innerWidth),
        y: e.clientY / Math.max(1, window.innerHeight),
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const openProject = (slug) => {
    setRouteWiping(true);
    setHoveredIdx(null);
    setCursorLabel(null);
    setTimeout(() => {
      window.history.pushState({}, '', `/work/${slug}`);
      setActiveProjectSlug(slug);
      setAboutOpen(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
      setTimeout(() => setRouteWiping(false), 380);
    }, 240);
  };

  const goHome = () => {
    setCursorLabel(null);
    if (activeProjectSlug) {
      setRouteWiping(true);
      setTimeout(() => {
        window.history.pushState({}, '', '/');
        setActiveProjectSlug(null);
        setAboutOpen(false);
        window.scrollTo({ top: 0, behavior: 'instant' });
        setTimeout(() => setRouteWiping(false), 320);
      }, 220);
    } else {
      window.history.pushState({}, '', '/');
      setAboutOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const jumpToProjects = () => {
    setAboutOpen(false);
    setCursorLabel(null);
    if (activeProjectSlug) {
      window.history.pushState({}, '', '/');
      setActiveProjectSlug(null);
      setTimeout(() => {
        worksRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      worksRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const openAbout = () => {
    window.history.pushState({}, '', '/about');
    setAboutOpen(true);
  };

  const closeAbout = () => {
    const backTarget = activeProjectSlug ? `/work/${activeProjectSlug}` : '/';
    window.history.pushState({}, '', backTarget);
    setAboutOpen(false);
    setCursorLabel(null);
  };

  // Scroll choreography math for #ho-he (300svh stage)
  const choreo = useMemo(() => {
    const h = Math.max(600, vp.h);
    const zoomEnd = h * 1.45;
    const raw = Math.min(Math.max(smoothY / zoomEnd, 0), 1);
    // Exact site easing curve: H = I + I*I*(1 - I)
    const eased = Math.min(1, raw + raw * raw * (1 - raw));

    // Portrait scales from 9.6rem (~96px at 1440) to fullscreen cover * 1.53
    const baseW = Math.max(68, Math.min(96, vp.w * 0.066));
    const baseH = baseW / 0.827586;
    const targetScale = Math.max(vp.w / baseW, h / baseH) * 1.53;
    const currentScale = 1 + (targetScale - 1) * eased;

    // Move portrait from bottom center (~y = +38% of vpH) to dead center (0)
    const startOffsetY = h * 0.38;
    const translateY = startOffsetY * (1 - eased);

    // Pin deceleration past 1.8 * h
    const pinThreshold = h * 1.65;
    const pinShift = smoothY > pinThreshold ? -(smoothY - pinThreshold) * 0.35 : 0;

    // Info panel reveals once portrait covers viewport
    const panelReady = raw >= 0.78;
    const heroTextOpacity = Math.max(0, 1 - raw * 2.4);

    // Velocity-reactive kinetic skew on project rows
    const kineticSkew = Math.max(-2.6, Math.min(2.6, velocity * 0.11));
    const kineticScaleY = 1 + Math.min(0.055, Math.abs(velocity) * 0.0022);

    return {
      raw,
      eased,
      currentScale,
      translateY,
      pinShift,
      panelReady,
      heroTextOpacity,
      kineticSkew,
      kineticScaleY,
    };
  }, [smoothY, velocity, vp]);

  const activeProject = PROJECTS.find((p) => p.slug === activeProjectSlug);

  return (
    <div className="min-h-screen bg-[var(--b)] text-[var(--w)] selection:bg-[var(--a)] selection:text-[var(--b)]">
      {/* 1. 11-CARD MORPHING PRELOADER */}
      {!preloaderDone && <Preloader onComplete={() => setPreloaderDone(true)} />}

      {/* INK ROUTE TRANSITION OVERLAY */}
      {routeWiping && (
        <div className="fixed inset-0 z-[9800] bg-[var(--b)] pointer-events-none animate-ink-wipe" />
      )}

      {/* CUSTOM FLOATING CURSOR LABEL */}
      {cursorLabel && (
        <div
          className="hidden md:block fixed z-[9500] pointer-events-none text-[1.25rem] font-bold tracking-wider mix-blend-difference text-white"
          style={{
            left: `${cursorPos.x + 16}px`,
            top: `${cursorPos.y + 12}px`,
          }}
        >
          {cursorLabel}
        </div>
      )}

      {/* 2. PROJECT DETAIL VIEW (/work/:slug, #pr) */}
      {activeProject ? (
        <main id="pr" className="min-h-screen bg-[var(--b)] text-[var(--w)] relative z-20">
          {/* Top Header (#pr-he) */}
          <header className="px-[var(--g)] pt-[1.8rem]">
            <div className="ho-wo-r !pb-0">
              <div className="ho-wo-n">{activeProject.index}</div>
              <div className="ho-wo-c">{activeProject.code}</div>

              {/* 4-Column Metadata Row aligned to Col 7 */}
              <div className="ho-wo-mt !border-white/30 pb-[1.4rem]">
                <div>
                  <button
                    onClick={goHome}
                    className="hover:text-[var(--a)] transition-colors duration-300 cursor-pointer font-bold"
                  >
                    &larr; BACK TO HOME
                  </button>
                </div>
                <div>
                  <span className="la mr-1">NAME:</span>
                  <span>{activeProject.name}</span>
                </div>
                <div className="hidden md:block">
                  <span className="la mr-1">STACK:</span>
                  <span>{activeProject.stack}</span>
                </div>
                <div className="hidden md:block text-right">
                  <span className="la mr-1">YEAR:</span>
                  <span>{activeProject.year}</span>
                </div>
              </div>
            </div>
          </header>

          {/* Split Body: Left 50% Gallery + Right 50% Sticky Info */}
          <div className="px-[var(--g)] pb-[8rem] grid grid-cols-1 md:grid-cols-2 gap-[var(--g)]">
            <div className="flex md:flex-col gap-[1.6rem] overflow-x-auto md:overflow-visible snap-x snap-mandatory pt-[2rem] md:pt-[14rem] no-scrollbar">
              <div className="min-w-[85vw] md:min-w-0 snap-center aspect-[4/3]">
                <ProjectArtwork project={activeProject} variant="cover" className="w-full h-full" />
              </div>
              <div className="min-w-[85vw] md:min-w-0 snap-center grid grid-cols-1 sm:grid-cols-2 gap-[1.6rem]">
                <div className="aspect-square border border-white/20 bg-[#0d0d0d] p-6 flex flex-col justify-between">
                  <span className="la">ARCHITECTURE</span>
                  <div className="space-y-2">
                    {activeProject.specs.slice(0, 2).map((s, i) => (
                      <div key={i} className="border-t border-white/15 pt-2 text-[1.2rem]">
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="aspect-square border border-white/20 bg-[#121212] p-6 flex flex-col justify-between">
                  <span className="la">CAPABILITIES</span>
                  <div className="space-y-2">
                    {activeProject.specs.slice(2, 4).map((s, i) => (
                      <div key={i} className="border-t border-white/15 pt-2 text-[1.2rem]">
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <aside
              className="md:sticky md:top-0 md:h-[100svh] flex flex-col justify-between pt-[3rem] md:pt-[4rem] pb-[3rem] cursor-pointer"
              onMouseEnter={() => setCursorLabel('BACK TO HOME')}
              onMouseLeave={() => setCursorLabel(null)}
              onClick={(e) => {
                if (e.target.closest('a')) return;
                goHome();
              }}
            >
              <div className="hidden md:flex justify-between items-center text-[1.1rem] opacity-60">
                <span>CLICK ANYWHERE TO RETURN</span>
                <span>{activeProject.index}</span>
              </div>

              <div className="mt-auto grid grid-cols-1 md:grid-cols-6 gap-[var(--g)] border-t border-white/25 pt-[2rem]">
                <div className="md:col-span-2">
                  <span className="la block mb-2">INFO:</span>
                  <span className="text-[1.2rem] opacity-70">{activeProject.stack}</span>
                </div>
                <div className="md:col-span-4 space-y-6">
                  <p className="text-[1.45rem] leading-[1.35] normal-case tracking-normal text-white/90">
                    {activeProject.summary}
                  </p>
                  <div className="flex flex-wrap gap-6 pt-2">
                    <a
                      href={activeProject.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4 hover:text-[var(--a)] transition-colors"
                    >
                      GITHUB REPO &rarr;
                    </a>
                    <a
                      href={activeProject.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4 text-[var(--a)] hover:opacity-80 transition-opacity"
                    >
                      {activeProject.liveLabel} &rarr;
                    </a>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </main>
      ) : (
        /* 3. MAIN HOME EXPERIENCE */
        <main className="relative">
          {/* STAGE 1: HERO + SEAMLESS SINGLE-PORTRAIT ZOOM + PANEL REVEAL (#ho-he) */}
          <section
            ref={heroContainerRef}
            id="ho-he"
            className="relative h-[290svh] md:h-[310svh] bg-[var(--b)] text-[var(--w)] z-20"
          >
            <div
              className="sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col justify-between px-[var(--g)] pt-[1.2rem] pb-[2.2rem]"
              style={{ transform: `translate3d(0, ${choreo.pinShift}px, 0)` }}
            >
              {/* SEAMLESSLY ZOOMING PORTRAIT LAYER (Starts at bottom center 9.6rem, zooms to fullscreen 1.53x) */}
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center z-0"
                style={{
                  transform: `translate3d(0, ${choreo.translateY}px, 0)`,
                }}
              >
                <div
                  className="w-[6.4rem] md:w-[9.6rem] aspect-[0.827586] origin-center will-change-transform"
                  style={{
                    transform: `scale(${choreo.currentScale})`,
                  }}
                >
                  <SilhouettePortrait className="w-full h-full" softBlur={choreo.raw > 0.35} />
                </div>
                {/* Soft dark contrast overlay once fullscreen */}
                <div
                  className="absolute inset-0 bg-black transition-opacity duration-300"
                  style={{ opacity: choreo.raw * 0.35 }}
                />
              </div>

              {/* FOREGROUND HERO HEADER + METADATA (#ho-he-0) */}
              <div
                id="ho-he-0"
                className="relative z-10 transition-opacity duration-150"
                style={{
                  opacity: choreo.heroTextOpacity,
                  transform: `translate3d(0, ${-choreo.raw * 60}px, 0)`,
                  pointerEvents: choreo.raw > 0.3 ? 'none' : 'auto',
                }}
              >
                <HeroWordmark text={PROFILE.name} />

                {/* 12-Col Metadata Row: NAV starts at exact Col 7 */}
                <div className="hero-meta-grid mt-[2rem]">
                  <div className="col-span-2 md:col-span-1 max-w-[33rem]">
                    <span className="la mr-2">INFO:</span>
                    <span>{PROFILE.tagline}</span>
                  </div>

                  <nav aria-label="Primary" className="flex flex-wrap gap-x-5 gap-y-2 items-center">
                    <span className="la mr-1">NAV:</span>
                    <button
                      onClick={goHome}
                      className="min-h-[44px] md:min-h-0 hover:text-[var(--a)] transition-colors duration-300 cursor-pointer"
                    >
                      HOME
                    </button>
                    <button
                      onClick={jumpToProjects}
                      className="min-h-[44px] md:min-h-0 hover:text-[var(--a)] transition-colors duration-300 cursor-pointer"
                    >
                      PROJECTS ({PROJECTS.length})
                    </button>
                    <button
                      onClick={openAbout}
                      className="min-h-[44px] md:min-h-0 hover:text-[var(--a)] transition-colors duration-300 cursor-pointer"
                    >
                      ABOUT
                    </button>
                  </nav>

                  <div className="text-right opacity-85">{PROFILE.copyright}</div>
                </div>
              </div>

              {/* BOTTOM CENTER BIO LOCKUP (#ho-he-0-fo) — fades out cleanly as portrait zooms */}
              <div
                id="ho-he-0-fo"
                className="relative z-10 mx-auto w-full max-w-[96rem] flex flex-col items-center pointer-events-none"
                style={{
                  opacity: choreo.heroTextOpacity,
                  transform: `translate3d(0, ${-choreo.raw * 40}px, 0)`,
                }}
              >
                <div className="w-[7.2rem] md:w-[9.603rem] mb-[1.8rem]">
                  <Monogram color="var(--w)" />
                </div>

                <div className="hero-bio-grid w-full text-[1.4rem] md:text-[2rem] leading-[1.02]">
                  <div className="text-right" style={{ gridArea: 'tl' }}>
                    <div>{PROFILE.bioLeftTop}</div>
                    <div>{PROFILE.bioLeftBottom}</div>
                  </div>

                  {/* Spacer matching the zooming portrait slot */}
                  <div
                    className="w-[6.4rem] md:w-[9.6rem] aspect-[0.827586] mb-[0.4rem]"
                    style={{ gridArea: 'im' }}
                  />

                  <div className="text-left" style={{ gridArea: 'tr' }}>
                    <div>{PROFILE.bioRightTop}</div>
                    <div>{PROFILE.bioRightBottom}</div>
                  </div>

                  <div className="text-center mt-[0.6rem]" style={{ gridArea: 'tb' }}>
                    {PROFILE.bioBottom}
                  </div>
                </div>
              </div>

              {/* STAGE 2: ACID-GREEN PANEL REVEAL (#ho-he-1-panel) at ~29% from top */}
              <div
                id="ho-he-1-panel"
                className={`absolute inset-x-0 px-[var(--g)] z-20 flex flex-col md:flex-row items-start transition-opacity duration-300 ${
                  choreo.panelReady ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
                style={{
                  top: vp.w <= 768 ? '16svh' : '29svh',
                  color: 'var(--a)',
                }}
              >
                <div className="w-[var(--col)] shrink-0 mb-6 md:mb-0 -mt-[0.3rem]">
                  <div
                    className={`w-[6.4rem] reveal-line ${choreo.panelReady ? 'is-visible' : ''}`}
                  >
                    <Monogram color="var(--a)" />
                  </div>
                </div>

                <div className="ho-he-1-co">
                  <div className="space-y-3">
                    <div
                      className={`reveal-line ${choreo.panelReady ? 'is-visible' : ''}`}
                      style={{ transitionDelay: '60ms' }}
                    >
                      <span className="la !text-[var(--a)] mr-2">INFO:</span>
                      <span>CRAFTING RELIABLE SYSTEMS, AI AGENTS AND MINIMAL SOFTWARE.</span>
                    </div>

                    <ul className="space-y-1 text-[1.2rem] ml-[var(--lbl)]">
                      {PROFILE.highlights.map((item, idx) => (
                        <li
                          key={idx}
                          className={`reveal-line ${choreo.panelReady ? 'is-visible' : ''}`}
                          style={{ transitionDelay: `${120 + idx * 60}ms` }}
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={`reveal-line ${choreo.panelReady ? 'is-visible' : ''}`}
                    style={{ transitionDelay: '220ms' }}
                  >
                    <span className="la !text-[var(--a)] mr-2">{PROFILE.availableLabel}</span>
                    <span>{PROFILE.availableValue}</span>
                  </div>

                  <div
                    className={`md:w-[var(--col)] md:justify-self-end md:text-right reveal-line ${
                      choreo.panelReady ? 'is-visible' : ''
                    }`}
                    style={{ transitionDelay: '280ms' }}
                  >
                    <button
                      onClick={openAbout}
                      className="font-bold hover:opacity-75 transition-opacity cursor-pointer"
                    >
                      MORE ABOUT &rarr;
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* STAGE 3: WHITE SELECTED WORKS CURTAIN (#ho-wo) */}
          <section
            ref={worksRef}
            id="ho-wo"
            className="relative z-30 bg-[var(--w)] text-[var(--b)] px-[var(--g)] pt-[2.2rem] pb-[var(--g)]"
          >
            {/* WebGL2 Ink-Bleed Floating Hover Preview (#ho-wo-im) */}
            <div
              id="ho-wo-im"
              className="hidden md:block fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[32rem] h-[41.2rem] z-30 pointer-events-none"
            >
              <WebGLPreview
                project={hoveredIdx !== null ? PROJECTS[hoveredIdx] : PROJECTS[0]}
                visible={hoveredIdx !== null}
                scrollVelocity={velocity}
                mousePos={normMouse}
              />
            </div>

            <div className="border-t border-[var(--b)]">
              <ul id="ho-wo-l" className="divide-y divide-[var(--b)] border-b border-[var(--b)] m-0 p-0 list-none">
                {PROJECTS.map((project, idx) => {
                  const isDimmed = hoveredIdx !== null && hoveredIdx !== idx;
                  const isHovered = hoveredIdx === idx;
                  return (
                    <li
                      key={project.slug}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      <a
                        href={`/work/${project.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          openProject(project.slug);
                        }}
                        className={`ho-wo-r transition-colors duration-200 ${
                          isDimmed ? 'text-[#8c8c8c]' : 'text-[var(--b)]'
                        }`}
                      >
                        {/* Giant Display Index & 2-Letter Code with Scroll Velocity Skew */}
                        <div
                          className="ho-wo-n will-change-transform transition-transform duration-75"
                          style={{
                            transform: `skewY(${choreo.kineticSkew}deg) scaleY(${choreo.kineticScaleY})`,
                          }}
                        >
                          {project.index}
                        </div>

                        <div className="relative">
                          <div
                            className="ho-wo-c will-change-transform transition-transform duration-75"
                            style={{
                              transform: `skewY(${choreo.kineticSkew}deg) scaleY(${choreo.kineticScaleY})`,
                            }}
                          >
                            {project.code}
                          </div>

                          {/* Slide-in Hover Arrow */}
                          <span
                            className={`hidden md:inline-block absolute right-0 top-[42%] -translate-y-1/2 text-[5.6rem] leading-none text-[#000000] transition-all duration-150 ${
                              isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4'
                            }`}
                          >
                            &rarr;
                          </span>
                        </div>

                        {/* 4-Col Metadata Strip aligned to Col 7 */}
                        <div className="ho-wo-mt">
                          <div>PROJECT {project.num}</div>
                          <div>
                            <span className="opacity-55 mr-1">NAME:</span>
                            <span>{project.name}</span>
                          </div>
                          <div className="hidden md:block">
                            <span className="opacity-55 mr-1">STACK:</span>
                            <span>{project.stack}</span>
                          </div>
                          <div className="hidden md:block text-right">
                            <span className="opacity-55 mr-1">YEAR:</span>
                            <span>{project.year}</span>
                          </div>
                        </div>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          {/* STAGE 4: STICKY CURTAIN-REVEAL GRAINED FOOTER (#ho-fo) */}
          <footer
            id="ho-fo"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setFooterRipple({
                x: ((e.clientX - rect.left) / rect.width - 0.5) * 18,
                y: ((e.clientY - rect.top) / rect.height - 0.5) * 12,
              });
            }}
            onMouseLeave={() => setFooterRipple({ x: 0, y: 0 })}
            className="relative md:sticky md:bottom-0 z-0 min-h-[45svh] md:min-h-[100svh] bg-[var(--a)] text-[var(--b)] px-[var(--g)] pt-[1.8rem] pb-[1.5rem] flex flex-col justify-between overflow-hidden"
          >
            <div className="absolute inset-0 grain-overlay pointer-events-none" />

            {/* Top 4-Col Navigation & Contact Bar aligned to Col 7 */}
            <div className="relative z-10 ho-fo-me pb-[5rem] md:pb-0">
              <div className="flex flex-wrap gap-x-5 gap-y-2 items-center">
                <span className="opacity-65 mr-1">NAV.:</span>
                <button
                  onClick={goHome}
                  className="hover:opacity-60 transition-opacity cursor-pointer"
                >
                  HOME
                </button>
                <button
                  onClick={jumpToProjects}
                  className="hover:opacity-60 transition-opacity cursor-pointer"
                >
                  PROJECTS ({PROJECTS.length})
                </button>
                <button
                  onClick={openAbout}
                  className="hover:opacity-60 transition-opacity cursor-pointer"
                >
                  ABOUT
                </button>
              </div>

              <div>
                <span className="opacity-65 mr-1">SOCIALS:</span>
                <div className="inline-flex flex-wrap gap-x-2">
                  <a
                    href={PROFILE.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:opacity-60 transition-opacity"
                  >
                    INSTAGRAM
                  </a>
                  <span>/</span>
                  <a
                    href={PROFILE.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:opacity-60 transition-opacity"
                  >
                    GITHUB
                  </a>
                </div>
              </div>

              <div>
                <span className="opacity-65 mr-1">CONTACT:</span>
                <a
                  href={PROFILE.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:opacity-60 transition-opacity"
                >
                  {PROFILE.instagramHandle}
                </a>
              </div>

              <div className="md:text-right">
                <span className="opacity-65 mr-1">PORTFOLIO:</span>
                <span>{PROFILE.name} {PROFILE.copyright}</span>
              </div>
            </div>

            {/* Bottom Edge-to-Edge Geometric Monogram with subtle pointer-ripple shift */}
            <div
              className="relative z-10 w-full mt-auto pt-[3rem] transition-transform duration-300 ease-out"
              style={{
                transform: `translate3d(${footerRipple.x}px, ${footerRipple.y}px, 0)`,
              }}
            >
              <Monogram color="var(--b)" className="w-full h-auto" />
            </div>
          </footer>
        </main>
      )}

      {/* 4. SLIDE-OVER ABOUT DRAWER (/about, #ab) */}
      <div
        className={`fixed inset-0 z-[9000] ${
          aboutOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div
          id="ab-bg"
          onClick={closeAbout}
          onMouseEnter={() => setCursorLabel('CLOSE')}
          onMouseLeave={() => setCursorLabel(null)}
          className={`absolute inset-0 bg-[var(--backdrop)] cursor-pointer transition-opacity duration-300 ${
            aboutOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <aside
          id="ab"
          aria-label="About Lakshay"
          className={`absolute top-0 right-0 h-full w-full md:w-[calc(var(--col)*6+var(--g)*6)] bg-[#ffffff] text-[#000000] overflow-y-auto px-[var(--g)] py-[2.8rem] transition-transform duration-700 ${
            aboutOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          style={{ backgroundColor: '#ffffff', transitionTimingFunction: 'var(--o6)' }}
        >
          <div className="flex justify-end mb-4">
            <button
              id="ab-close"
              onClick={closeAbout}
              className="min-w-[44px] min-h-[44px] px-3 border border-[#000000] hover:bg-[#000000] hover:text-[#ffffff] transition-colors cursor-pointer"
            >
              CLOSE &times;
            </button>
          </div>

          <div className="flex flex-col items-center text-center mb-[4.5rem]">
            <div className="w-[8.6rem] mb-3">
              <Monogram color="#000000" />
            </div>
            <div className="w-[8.6rem] aspect-[0.827586] mb-4">
              <SilhouettePortrait className="w-full h-full" />
            </div>
            <div className="text-[1.6rem] md:text-[1.8rem] leading-[1.1] max-w-[44rem]">
              {PROFILE.bioLeftTop} {PROFILE.bioRightTop}, {PROFILE.bioLeftBottom}{' '}
              {PROFILE.bioRightBottom} {PROFILE.bioBottom}
            </div>
          </div>

          <div className="border-t border-black/20 pt-[2rem] pb-[3.5rem] grid grid-cols-1 md:grid-cols-6 gap-[var(--g)]">
            <div className="md:col-span-2 opacity-60">ABOUT:</div>
            <div className="md:col-span-4 space-y-5 text-[1.3rem] leading-[1.35]">
              {PROFILE.aboutParagraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
              <div className="pt-1">
                <a
                  href={PROFILE.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 font-bold hover:opacity-60 transition-opacity"
                >
                  {PROFILE.instagramHandle}
                </a>
              </div>
            </div>
          </div>

          {/* Interactive 3D Metallic LX Portrait */}
          <div className="mb-[3.5rem]">
            <Interactive3DMark />
          </div>

          <div className="border-t border-black/20 pt-[2rem] pb-[3.5rem] grid grid-cols-1 md:grid-cols-6 gap-[var(--g)]">
            <div className="md:col-span-2 opacity-60">KEY BUILDS:</div>
            <ul className="md:col-span-4 space-y-2 text-[1.2rem]">
              {PROFILE.highlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>

          <div className="border-t border-black/20 pt-[2rem] pb-[2rem] grid grid-cols-1 md:grid-cols-6 gap-[var(--g)]">
            <div className="md:col-span-2 opacity-60">CONTACT:</div>
            <div className="md:col-span-4 flex flex-wrap gap-6">
              <a
                href={PROFILE.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:opacity-60 transition-opacity"
              >
                INSTAGRAM ({PROFILE.instagramHandle})
              </a>
              <a
                href={PROFILE.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:opacity-60 transition-opacity"
              >
                GITHUB (LAKSHAY-EXEC)
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
