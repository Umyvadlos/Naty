import { useMemo, useState } from 'react';
import { CZECH_INDEX, LANGUAGES } from '../data/languages';
import type { FlowerStats } from '../three/buildFlower';
import type { ViewMode } from '../types';

const formatNumber = (n: number) => n.toLocaleString('en-US');

function ReplayIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M16.2 7.1A7 7 0 1 0 17 10" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M16.7 3.4v4h-4" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ExpandIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="5.2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M13 13l3.6 3.6M9 6.8v4.4M6.8 9h4.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface ControlsProps {
  viewMode: ViewMode;
  onToggleView: () => void;
  onReplay: () => void;
}

/** The only two controls on the page: dive into the petals and replay the bloom. */
export function Controls({ viewMode, onToggleView, onReplay }: ControlsProps) {
  return (
    <div className="controls" role="group" aria-label="Bloom controls">
      <button className="btn-primary" onClick={onToggleView} aria-pressed={viewMode === 'macro'}>
        {viewMode === 'hero' ? <ExpandIcon /> : <BackIcon />}
        <span>{viewMode === 'hero' ? 'Step into the petals' : 'Step back'}</span>
      </button>
      <button className="btn-text" onClick={onReplay}>
        <ReplayIcon />
        <span>Replay bloom</span>
      </button>
    </div>
  );
}

interface LanguagePanelProps {
  stats: FlowerStats | null;
}

/**
 * The index of tongues woven into the flower. Czech sits first, lit, and the
 * rest follow from most-spoken to rarest; the list scrolls through all 120.
 */
export function LanguagePanel({ stats }: LanguagePanelProps) {
  const [open, setOpen] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth > 1180,
  );
  const ordered = useMemo(() => {
    const rest = LANGUAGES.map((language, index) => ({ language, index }))
      .filter((entry) => entry.index !== CZECH_INDEX)
      .sort((a, b) => b.language.weight - a.language.weight || a.language.name.localeCompare(b.language.name));
    return [{ language: LANGUAGES[CZECH_INDEX], index: CZECH_INDEX }, ...rest];
  }, []);

  const czech = LANGUAGES[CZECH_INDEX];
  const czechCount = stats ? formatNumber(stats.languageCounts[CZECH_INDEX]) : null;
  const czechPct = stats ? Math.round(stats.czechShare * 100) : null;

  return (
    <aside
      className={`languages-panel ${open ? 'is-open' : 'is-collapsed'}`}
      aria-label={`The ${LANGUAGES.length} languages woven into the bouquet`}
    >
      <button
        type="button"
        className="panel-toggle"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Hide the language index' : 'Show the language index'}
      >
        <span className="panel-head-title">Woven from</span>
        <span className="panel-head-count">{LANGUAGES.length} languages</span>
      </button>

      <div className="language-scroll" tabIndex={open ? 0 : -1} aria-hidden={!open} aria-label="Scrollable list of languages">
        <ul className="language-list">
          {ordered.map(({ language, index }) => {
            const count = stats ? stats.languageCounts[index] : null;
            return (
              <li key={language.id} className={`language-row ${language.czech ? 'is-czech' : ''}`}>
                <span className="lang-bullet" aria-hidden="true" />
                <span className="lang-text" lang={language.id} title={language.name}>
                  {language.text}
                </span>
                <span className="lang-native">{language.native}</span>
                <span className="lang-count">{count !== null ? formatNumber(count) : '·'}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="panel-foot">
        <span className="panel-foot-line" aria-hidden="true" />
        <span className="panel-foot-copy">
          <span className="panel-foot-cz">
            {czech.text} · {czech.native}
          </span>
          <span className="panel-foot-meta">
            {czechCount ? `${czechCount} of ${stats ? formatNumber(stats.totalWords) : '·'} words` : 'said most'}
            {czechPct !== null ? ` · ${czechPct}%` : ''}
          </span>
        </span>
      </div>
    </aside>
  );
}
