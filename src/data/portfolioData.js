export const PROFILE = {
  name: 'Lakshay',
  monogram: 'LX.',
  tagline: 'Loves solving problems',
  githubUsername: 'Lakshay-exec',
  githubUrl: 'https://github.com/Lakshay-exec',
  instagramUrl: 'https://www.instagram.com/sarcasticlakshay',
  instagramHandle: '@sarcasticlakshay',
  linkedinUrl: 'https://www.linkedin.com/in/sarcasticlakshay/',
  xUrl: 'https://x.com/scornarc',
  xHandle: '@scornarc',
};

export const FALLBACK_REPOS = [
  {
    id: 'fallback-aetherroute',
    name: 'AetherRoute',
    description: 'Universal dual-interface split-tunneling utility',
    language: 'PowerShell',
    stargazers_count: 1,
    homepage: 'https://github.com/Lakshay-exec/AetherRoute/releases/latest',
    html_url: 'https://github.com/Lakshay-exec/AetherRoute',
    created_at: '2026-09-20T20:34:14Z',
    pushed_at: '2026-11-20T08:59:34Z',
    fork: false,
  },
  {
    id: 'fallback-chrono-matrix',
    name: 'chrono-matrix',
    description: 'Minimalist monochrome habit tracking & compounding discipline architecture.',
    language: 'HTML',
    stargazers_count: 1,
    homepage: 'https://chrono-matrix-nine.vercel.app/',
    html_url: 'https://github.com/Lakshay-exec/chrono-matrix',
    created_at: '2026-11-01T09:13:12Z',
    pushed_at: '2026-12-03T08:59:03Z',
    fork: false,
  },
  {
    id: 'fallback-threads-bot',
    name: 'Threads-Bot',
    description: 'Production-ready, serverless Meta Threads AI agent powered by Google GenAI and GitHub Actions',
    language: 'Python',
    stargazers_count: 1,
    homepage: '',
    html_url: 'https://github.com/Lakshay-exec/Threads-Bot',
    created_at: '2026-11-14T16:08:56Z',
    pushed_at: '2026-12-04T16:33:00Z',
    fork: false,
  },
  {
    id: 'fallback-insta-autopilot-vercel',
    name: 'insta-autopilot-vercel',
    description: 'Serverless Python + FastAPI Instagram automation on Vercel with Gemini 3.8 Flash, Pillow 4:5 cinematic grading, and Meta Webhooks.',
    language: 'Python',
    stargazers_count: 1,
    homepage: 'https://insta-autopilot-vercel.vercel.app',
    html_url: 'https://github.com/Lakshay-exec/insta-autopilot-vercel',
    created_at: '2026-12-11T09:00:00Z',
    pushed_at: '2026-12-11T11:25:00Z',
    fork: false,
  },
  {
    id: 'fallback-portfolio',
    name: 'Lakshay-exec.github.io',
    description: 'Personal Developer Portfolio built with 132,000 interactive WebGL dots.',
    language: 'JavaScript',
    stargazers_count: 0,
    homepage: 'https://lakshay-exec.github.io',
    html_url: 'https://github.com/Lakshay-exec/Lakshay-exec.github.io',
    created_at: '2026-12-02T06:59:52Z',
    pushed_at: '2026-12-04T10:00:00Z',
    fork: false,
  },
];

// 4 portfolio sections, each rendered with 3 vertical cards.
export const BASE_SECTIONS = [
  {
    id: 'social-media-automations',
    index: '01',
    title: 'Social Media Automations',
    subtitle: 'Autonomous content research, generation & engagement engines.',
    cards: [
      {
        slug: 'threads-automator',
        repoName: 'Threads-Bot',
        title: 'Threads Automator',
        shortDesc: 'Autonomous Meta Threads AI agent researching live gaming & anime trends, generating punchy posts, and replying every 4 hours.',
        fullDesc: 'Independent Meta Threads automation mind powered by Google GenAI and serverless GitHub Actions. Researches real-time gaming updates, attaches verified media, publishes on an automated 4-hour cadence, and manages comment replies cleanly.',
        status: 'complete',
        statusText: 'Complete · Live',
        logoType: 'threads-at',
        language: 'Python',
        html_url: 'https://github.com/Lakshay-exec/Threads-Bot',
        homepage: '',
      },
      {
        slug: 'instagram-automation',
        repoName: 'insta-autopilot-vercel',
        title: 'Instagram Automation',
        shortDesc: 'Serverless FastAPI + Vercel Cron agent auditing Instagram Insights, color-grading 4:5 carousels, and replying 24/7 via Meta Webhooks.',
        fullDesc: 'Production-ready serverless Instagram automation running on Vercel (Python + FastAPI). Audits Instagram Insights via Graph API v22.0 to self-improve each run, selects game artwork with Gemini Vision, renders vibrant cinematic 1080x1350 carousels in pure Pillow, stages via Vercel Blob, and replies 24/7 via Meta Webhooks.',
        status: 'complete',
        statusText: 'Complete · Live',
        logoType: 'instagram',
        language: 'Python',
        html_url: 'https://github.com/Lakshay-exec/insta-autopilot-vercel',
        homepage: 'https://insta-autopilot-vercel.vercel.app',
      },
      {
        slug: 'youtube-automation',
        repoName: null,
        title: 'YouTube Automation',
        shortDesc: 'Automated topic discovery, metadata optimization, and scheduled publishing pipeline — coming soon.',
        fullDesc: 'End-to-end YouTube Shorts & channel automation workflow — currently in development.',
        status: 'coming-soon',
        statusText: 'Coming Soon',
        logoType: 'youtube',
        language: 'Planned',
        html_url: '',
        homepage: '',
      },
    ],
  },
  {
    id: 'creative-websites',
    index: '02',
    title: 'Creative Websites',
    subtitle: 'Interactive WebGL interfaces, motion systems & monochrome web apps.',
    cards: [
      {
        slug: 'chrono-matrix',
        repoName: 'chrono-matrix',
        title: 'Chrono Matrix',
        shortDesc: 'Minimalist monochrome habit tracking & compounding discipline architecture.',
        fullDesc: 'Minimalist monochrome habit-tracking interface engineered around daily consistency streaks, matrix grids, and zero-clutter discipline architecture.',
        status: 'complete',
        statusText: 'Complete · Live',
        logoType: 'matrix',
        language: 'HTML / TS',
        html_url: 'https://github.com/Lakshay-exec/chrono-matrix',
        homepage: 'https://chrono-matrix-nine.vercel.app/',
      },
      {
        slug: 'dot-portfolio',
        repoName: 'Lakshay-exec.github.io',
        title: '3D Dot Portfolio',
        shortDesc: 'Interactive 132,000-dot WebGL bust and traveling wave morphing architecture.',
        fullDesc: 'Custom React + Three.js GLSL shader portfolio transforming a 132,000-point 3D sculpture into project logos and typography via traveling dispersion waves.',
        status: 'complete',
        statusText: 'Complete · Live',
        logoType: 'portfolio',
        language: 'JavaScript',
        html_url: 'https://github.com/Lakshay-exec/Lakshay-exec.github.io',
        homepage: 'https://lakshay-exec.github.io',
      },
      {
        slug: 'examformfit',
        repoName: 'examformfit',
        title: 'ExamFormFit',
        shortDesc: '100% client-side exam, visa & portal document resizer, PDF compressor, and binary JFIF/EXIF pre-flight validator.',
        fullDesc: 'Privacy-first browser utility for Indian & global exam portals (SSC, IBPS, NEET, JEE, PAN, US/Schengen Visa). Resizes photos/signatures to exact KB/DPI specs, compresses PDFs locally, and fixes portal upload errors without server uploads.',
        status: 'complete',
        statusText: 'Complete · Live',
        logoType: 'examformfit',
        language: 'TypeScript',
        html_url: 'https://github.com/Lakshay-exec/examformfit',
        homepage: 'https://examformfit.tech',
      },
    ],
  },
  {
    id: 'open-source-contributions',
    index: '03',
    title: 'Open Source Contributions',
    subtitle: 'Protocol tooling, GenAI reliability primitives & WebGL graphics engineering.',
    cards: [
      {
        slug: 'bitcoin-blockchain',
        repoName: null,
        title: 'Bitcoin Blockchain',
        shortDesc: 'Peer-to-peer UTXO verification helpers, mempool fee telemetry & script-level protocol tooling.',
        fullDesc: 'Open-source Bitcoin node & mempool analytics utilities built for verifiable transaction inspection and lightweight block validation.',
        status: 'coming-soon',
        statusText: 'Coming Soon',
        logoType: 'bitcoin',
        language: 'Protocol',
        html_url: '',
        homepage: '',
      },
      {
        slug: 'open-agent-guardrails',
        repoName: null,
        title: 'Open Agent Guardrails',
        shortDesc: 'Token circuit-breakers, structured retry pipelines & rate-limit resilience for autonomous AI agents.',
        fullDesc: 'Drop-in reliability layer for LLM automation bots handling 503/504 failover, strict JSON validation, and zero-leak secret handling.',
        status: 'coming-soon',
        statusText: 'Coming Soon',
        logoType: 'oss',
        language: 'Python',
        html_url: '',
        homepage: '',
      },
      {
        slug: 'webgl-wave-morph',
        repoName: null,
        title: 'WebGL Wave Morph',
        shortDesc: 'Open-source 132k-point GPU dispersion shader & SVG-to-3D dot sculpture library built on Three.js.',
        fullDesc: 'Reusable Three.js GLSL particle morphing kernel transforming arbitrary GLB meshes and vector paths cleanly at 60fps.',
        status: 'coming-soon',
        statusText: 'Coming Soon',
        logoType: 'wave',
        language: 'GLSL',
        html_url: '',
        homepage: '',
      },
    ],
  },
  {
    id: 'network-utility',
    index: '04',
    title: 'Network Utility',
    subtitle: 'Low-level routing, latency stabilization & cross-device split-tunneling tools.',
    cards: [
      {
        slug: 'aetherroute',
        repoName: 'AetherRoute',
        title: 'AetherRoute',
        shortDesc: 'Universal dual-interface split-tunneling utility for selective Windows traffic routing.',
        fullDesc: 'Universal dual-interface split-tunneling utility built to route specific applications across separate network adapters seamlessly via clean Windows routing control.',
        status: 'complete',
        statusText: 'Complete · Live',
        logoType: 'aetherroute',
        language: 'PowerShell',
        html_url: 'https://github.com/Lakshay-exec/AetherRoute',
        homepage: 'https://github.com/Lakshay-exec/AetherRoute/releases/latest',
      },
      {
        slug: 'aetherpulse',
        repoName: null,
        title: 'AetherPulse',
        shortDesc: 'Low-overhead packet latency optimizer engineered to stabilize network routes and cut gaming ping.',
        fullDesc: 'Real-time route telemetry, DNS/gateway path scoring, and QoS tuning tool built to minimize ping spikes and packet jitter.',
        status: 'coming-soon',
        statusText: 'Coming Soon',
        logoType: 'pulse',
        language: 'Networking',
        html_url: '',
        homepage: '',
      },
      {
        slug: 'aetherroute-mobile',
        repoName: null,
        title: 'AetherRoute Mobile',
        shortDesc: 'Cross-device mobile split-tunneling & per-app interface routing companion — coming soon.',
        fullDesc: 'Portable mobile split-tunneling companion bringing per-app interface selection and route isolation to mobile devices.',
        status: 'coming-soon',
        statusText: 'Coming Soon',
        logoType: 'mobile',
        language: 'Mobile',
        html_url: '',
        homepage: '',
      },
    ],
  },
];

function classifySectionId(repo) {
  const hay = `${repo.name || ''} ${repo.description || ''} ${repo.language || ''}`.toLowerCase();
  if (/threads|insta|social|youtube|bot|tweet|tiktok/.test(hay)) return 'social-media-automations';
  if (/route|tunnel|vpn|network|dns|packet|net|powershell|pulse/.test(hay)) return 'network-utility';
  if (repo.fork || /bitcoin|blockchain/.test(hay)) return 'open-source-contributions';
  return 'creative-websites';
}

export function buildSectionsWithGitHub(githubRepos = []) {
  const byName = new Map();
  const excluded = new Set(['lakshay-exec', 'ok']);
  const validRepos = (Array.isArray(githubRepos) ? githubRepos : []).filter(
    (r) => r && r.name && !r.archived && !excluded.has(r.name.toLowerCase())
  );
  for (const r of validRepos) {
    byName.set(r.name.toLowerCase(), r);
  }

  const assignedNames = new Set();
  const sections = BASE_SECTIONS.map((sec) => ({
    ...sec,
    cards: sec.cards.map((card) => {
      if (!card.repoName) return { ...card };
      const gh = byName.get(card.repoName.toLowerCase());
      assignedNames.add(card.repoName.toLowerCase());
      if (!gh) return { ...card };
      return {
        ...card,
        fullDesc: gh.description || card.fullDesc,
        shortDesc: card.status === 'down' ? card.shortDesc : (gh.description || card.shortDesc),
        language: gh.language || card.language,
        stargazers_count: gh.stargazers_count ?? 0,
        html_url: gh.html_url || card.html_url,
        homepage:
          gh.homepage && gh.homepage.trim() && gh.homepage.trim() !== gh.html_url
            ? gh.homepage.trim()
            : card.homepage,
        created_at: gh.created_at || '',
        pushed_at: gh.pushed_at || '',
      };
    }),
  }));

  // Auto-fill any brand-new non-fork public GitHub repo into matching section's open slot
  for (const r of validRepos) {
    const lower = r.name.toLowerCase();
    if (assignedNames.has(lower)) continue;
    const secId = classifySectionId(r);
    const sec = sections.find((s) => s.id === secId);
    if (!sec) continue;
    const openIdx = sec.cards.findIndex((c) => c.status === 'coming-soon' && !c.repoName);
    if (openIdx !== -1) {
      sec.cards[openIdx] = {
        slug: `gh-${lower.replace(/[^a-z0-9]+/g, '-')}`,
        repoName: r.name,
        title: r.name,
        shortDesc: r.description || 'Repository synced automatically from GitHub.',
        fullDesc: r.description || 'Open-source repository synced automatically from GitHub.',
        status: 'complete',
        statusText: 'Complete · Live',
        logoType: secId === 'network-utility' ? 'aetherroute' : secId === 'social-media-automations' ? 'threads-at' : 'portfolio',
        language: r.language || 'GitHub',
        stargazers_count: r.stargazers_count ?? 0,
        html_url: r.html_url,
        homepage: r.homepage || '',
        created_at: r.created_at || '',
      };
      assignedNames.add(lower);
    }
  }

  return sections;
}
