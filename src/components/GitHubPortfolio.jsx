import React, { useEffect, useState } from 'react';
import { FALLBACK_REPOS, PROFILE } from '../data/portfolioData';

const CACHE_KEY = 'lakshay_github_repos_v1';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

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

export default function GitHubPortfolio({ panelRef, onBackToHero }) {
  const [repos, setRepos] = useState(() => normalizeRepos(FALLBACK_REPOS));
  const [syncState, setSyncState] = useState('syncing'); // 'syncing' | 'live' | 'cached'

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
        // Ignore storage restrictions
      }

      try {
        const url = `https://api.github.com/users/${PROFILE.githubUsername}/repos?sort=created&direction=asc&per_page=100`;
        const res = await fetch(url, {
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (!res.ok) throw new Error(`GitHub API ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error('Unexpected GitHub payload');

        const normalized = normalizeRepos(data);
        try {
          sessionStorage.setItem(
            CACHE_KEY,
            JSON.stringify({ ts: Date.now(), repos: normalized })
          );
        } catch {
          // Ignore storage quota issues
        }
        if (!cancelled) {
          setRepos(normalized);
          setSyncState('live');
        }
      } catch (err) {
        console.warn('GitHub live sync fell back to snapshot:', err);
        if (!cancelled) setSyncState('cached');
      }
    };

    loadRepos();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      className="portfolio-panel"
      ref={panelRef}
      aria-label="Projects & GitHub Portfolio"
    >
      <div className="portfolio-inner">
        <header className="portfolio-topbar">
          <button
            type="button"
            className="portfolio-back"
            onClick={onBackToHero}
          >
            &larr; Portrait
          </button>

          <div className="portfolio-status">
            <span className="status-dot" data-state={syncState} aria-hidden="true" />
            <span>
              {syncState === 'live'
                ? 'LIVE GITHUB SYNC'
                : syncState === 'syncing'
                  ? 'SYNCING GITHUB...'
                  : 'GITHUB SNAPSHOT'}
              {' \u00b7 '}
              {repos.length} REPOS
            </span>
          </div>
        </header>

        <div className="portfolio-intro">
          <p className="portfolio-eyebrow">SELECTED &amp; LIVE REPOSITORIES</p>
          <h2 className="portfolio-heading">Built in the open.</h2>
          <p className="portfolio-sub">
            Synced automatically from{' '}
            <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
              github.com/{PROFILE.githubUsername}
            </a>
            . Every new repository appends chronologically below &mdash; scroll up at the top to
            return left to the portrait.
          </p>

          <div className="portfolio-socials">
            <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
              GitHub ({PROFILE.githubUsername}) &nearr;
            </a>
            <a href={PROFILE.instagramUrl} target="_blank" rel="noreferrer">
              Instagram ({PROFILE.instagramHandle}) &nearr;
            </a>
          </div>
        </div>

        <ol className="repo-list">
          {repos.map((repo, idx) => {
            const num = String(idx + 1).padStart(2, '0');
            const cleanHome =
              repo.homepage &&
              repo.homepage.trim() &&
              repo.homepage.trim() !== repo.html_url
                ? repo.homepage.trim()
                : null;
            return (
              <li key={repo.id || repo.name} className="repo-row">
                <div className="repo-meta-col">
                  <span className="repo-index">{num}</span>
                  <span className="repo-date">{formatMonthYear(repo.created_at)}</span>
                </div>

                <div className="repo-main-col">
                  <div className="repo-title-line">
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="repo-name"
                    >
                      {repo.name}
                    </a>
                    {repo.language && <span className="repo-lang">{repo.language}</span>}
                    {repo.stargazers_count > 0 && (
                      <span className="repo-stars">{'\u2605'} {repo.stargazers_count}</span>
                    )}
                  </div>
                  <p className="repo-desc">
                    {repo.description || 'Open-source repository on GitHub.'}
                  </p>
                </div>

                <div className="repo-actions-col">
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
                    href={repo.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="repo-link"
                  >
                    Code &rarr;
                  </a>
                </div>
              </li>
            );
          })}
        </ol>

        <footer className="portfolio-footer">
          <span>
            {PROFILE.name} &middot; {PROFILE.instagramHandle}
          </span>
          <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer" className="footer-link">
            github.com/{PROFILE.githubUsername} &nearr;
          </a>
        </footer>
      </div>
    </section>
  );
}
