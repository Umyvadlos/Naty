import { useMemo, useState, type CSSProperties } from 'react';
import { CZECH_INDEX, LANGUAGES } from '../data/languages';
import type { FlowerStats } from '../three/buildFlower';
import { SPECIES_LIST, type SpeciesId } from '../three/species';
import type { FlightMode, ViewMode } from '../types';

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

function BirdIcon() {
  return (
    <svg className="flight-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M1.4 9.7c1.8-.2 3.3-.8 4.6-2 .8-.8 1.5-1.6 1.9-2.6.4 1 1.1 1.8 1.9 2.6 1.3 1.2 2.8 1.8 4.6 2-1.3.3-2.5.3-3.6 0 .4.7.9 1.3 1.6 1.9-1.8-.2-3.2-.9-4.5-2.1-1.3 1.2-2.7 1.9-4.5 2.1.7-.6 1.2-1.2 1.6-1.9-1.1.3-2.3.3-3.6 0Z"
        fill="currentColor"
      />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg className="flight-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 1.3c.5 3.3 2.3 5.1 5.7 5.7v2c-3.4.6-5.2 2.4-5.7 5.7-.5-3.3-2.3-5.1-5.7-5.7v-2C5.7 6.4 7.5 4.6 8 1.3Z"
        fill="currentColor"
      />
    </svg>
  );
}

function JeepIcon() {
  return (
    <svg className="flight-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M1.4 9.6h1.3a1.6 1.6 0 0 1 3.1 0h4.3a1.6 1.6 0 0 1 3.1 0h1.2V7.4l-1.5-.5-1-2H5.2L3.8 7H1.4Z"
        fill="currentColor"
      />
      <circle cx="3.9" cy="9.8" r="1.35" fill="currentColor" stroke="#160c11" strokeWidth="0.55" />
      <circle cx="11.9" cy="9.8" r="1.35" fill="currentColor" stroke="#160c11" strokeWidth="0.55" />
      <path d="M6.4 5.3h3.1" stroke="#160c11" strokeWidth="0.7" strokeLinecap="round" />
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

interface SpeciesSwitchProps {
  speciesId: SpeciesId;
  onChange: (id: SpeciesId) => void;
}

/** A quiet segmented pill for choosing which flower stands in the pot. */
export function SpeciesSwitch({ speciesId, onChange }: SpeciesSwitchProps) {
  return (
    <nav className="species-switch" aria-label="Choose a flower">
      {SPECIES_LIST.map((species) => {
        const active = species.id === speciesId;
        const style = {
          '--species-accent': species.accent,
          '--species-accent-rgb': species.accentRgb,
        } as CSSProperties;
        return (
          <button
            key={species.id}
            type="button"
            className={`species-pill ${active ? 'is-active' : ''}`}
            style={style}
            onClick={() => onChange(species.id)}
            aria-pressed={active}
            title={`${species.latin} — ${species.blurb}`}
          >
            <span className="species-dot" aria-hidden="true" />
            <span>{species.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

interface FlightSwitchProps {
  flightMode: FlightMode;
  onChange: (mode: FlightMode) => void;
}

const FLIGHT_OPTIONS: { id: FlightMode; label: string; hint: string }[] = [
  { id: 'birds', label: 'Birds', hint: 'Birds carry the words into the bloom' },
  { id: 'stars', label: 'Stars', hint: 'Stars carry the words into the bloom' },
  { id: 'jeeps', label: 'Jeeps', hint: 'Little jeeps drive the words into the bloom' },
];

/** Choose what carries the words into the bloom: birds, stars or little jeeps. */
export function FlightSwitch({ flightMode, onChange }: FlightSwitchProps) {
  return (
    <div className="flight-switch" role="group" aria-label="Choose what carries the words into the bloom">
      {FLIGHT_OPTIONS.map((option) => {
        const active = option.id === flightMode;
        return (
          <button
            key={option.id}
            type="button"
            className={`flight-pill flight-${option.id} ${active ? 'is-active' : ''}`}
            onClick={() => onChange(option.id)}
            aria-pressed={active}
            aria-label={option.hint}
            title={option.hint}
          >
            {option.id === 'birds' ? <BirdIcon /> : option.id === 'stars' ? <StarIcon /> : <JeepIcon />}
            <span className="flight-label">{option.label}</span>
          </button>
        );
      })}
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
