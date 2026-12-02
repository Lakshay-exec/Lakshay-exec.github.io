import React from 'react';

/**
 * Generates crisp editorial artwork cards for project hover previews and detail galleries
 * without relying on external hotlinked images.
 */
export function ProjectArtwork({ project, variant = 'cover', className = '' }) {
  const isDarkCard = variant === 'cover' || variant === 'diagram';

  return (
    <div
      className={`relative overflow-hidden border border-white/15 flex flex-col justify-between p-6 select-none ${className}`}
      style={{
        background: isDarkCard ? '#0c0c0c' : '#141414',
        color: '#ffffff',
      }}
    >
      <div className="absolute inset-0 grain-overlay opacity-40 pointer-events-none" />

      {/* Top Tag Strip */}
      <div className="relative z-10 flex items-center justify-between text-[1rem] tracking-widest opacity-80">
        <span>{project.index} // {project.code}</span>
        <span style={{ color: project.accent }}>{project.year}</span>
      </div>

      {/* Center Architectural Graphic */}
      <div className="relative z-10 my-auto py-4">
        {project.slug === 'aetherroute' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border border-white/20 px-3 py-2 text-[1rem]">
              <span>UDP MATCH</span>
              <span style={{ color: project.accent }}>WIFI // DSCP 46</span>
            </div>
            <div className="h-[1px] bg-white/20" />
            <div className="flex items-center justify-between border border-white/20 px-3 py-2 text-[1rem]">
              <span>AUTH / VOIP</span>
              <span className="opacity-70">USB TETHER</span>
            </div>
            <div className="font-display text-[4.4rem] leading-none pt-2" style={{ color: project.accent }}>
              0% LOSS
            </div>
          </div>
        )}

        {project.slug === 'chrono-matrix' && (
          <div className="space-y-3">
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 28 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-square border border-white/20"
                  style={{
                    backgroundColor:
                      idx % 3 === 0 || idx > 19 ? '#ffffff' : idx % 2 === 0 ? '#404040' : 'transparent',
                  }}
                />
              ))}
            </div>
            <div className="font-display text-[3.8rem] leading-none pt-2">
              COMPOUNDING
            </div>
          </div>
        )}

        {project.slug === 'social-media-agent' && (
          <div className="space-y-2.5 text-[1rem]">
            <div className="border border-white/20 px-3 py-2 flex justify-between">
              <span>TREND ENGINE</span>
              <span style={{ color: project.accent }}>LIVE</span>
            </div>
            <div className="border border-white/20 px-3 py-2 flex justify-between">
              <span>GEMINI BRAIN</span>
              <span>INTENT REASONING</span>
            </div>
            <div className="border border-white/20 px-3 py-2 flex justify-between">
              <span>CF WORKER</span>
              <span style={{ color: project.accent }}>&lt;2S WEBHOOK</span>
            </div>
          </div>
        )}

        {project.slug === 'threads-bot' && (
          <div className="space-y-3">
            <div className="font-display text-[4.8rem] leading-none">
              CRON */6
            </div>
            <div className="border-t border-white/20 pt-2 text-[1.1rem] opacity-80">
              SERVERLESS THREADS API + AUTO 60-DAY TOKEN REFRESH
            </div>
          </div>
        )}

        {project.slug === 'aether-relay' && (
          <div className="space-y-3">
            <div className="font-display text-[4.6rem] leading-none" style={{ color: project.accent }}>
              PORT :443
            </div>
            <div className="border border-white/20 px-3 py-2 flex justify-between text-[1rem]">
              <span>WSS STREAM</span>
              <span>&rarr; TCP TUNNEL</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Caption */}
      <div className="relative z-10 border-t border-white/20 pt-3 flex items-center justify-between text-[1rem]">
        <span className="font-bold">{project.name}</span>
        <span className="opacity-70">{project.stack}</span>
      </div>
    </div>
  );
}
