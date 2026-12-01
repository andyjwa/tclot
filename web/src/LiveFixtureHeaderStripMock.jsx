import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TeamAvatar } from './TeamAvatar';
import { teamChipAbbr } from './liveScoresDerivations.js';
import './LiveFixtureHeaderStripMock.css';

function scoreBits(fx) {
  return {
    home: teamChipAbbr(fx.homeName),
    away: teamChipAbbr(fx.awayName),
    homePts: fx.homeLive ?? '—',
    awayPts: fx.awayLive ?? '—',
  };
}

function isLive(fx) {
  return (Number(fx.homeRemaining) || 0) + (Number(fx.awayRemaining) || 0) > 0;
}

/** 'home' | 'away' | null when level or unscored. */
function leadingSide(fx) {
  const home = Number(fx.homeLive);
  const away = Number(fx.awayLive);
  if (!Number.isFinite(home) || !Number.isFinite(away) || home === away) return null;
  return home > away ? 'home' : 'away';
}

function LiveDot() {
  return <span className="lfc-hs-live" aria-hidden="true" />;
}

/**
 * Option A — full-contrast ticker in the header. Every gameweek match is
 * listed (the open one filled cream). The row scrolls with snap; a green
 * edge fade marks whichever side still has scores off-screen.
 */
export function HeaderStripTicker({ fixtures, activeIndex, onSelectFixture }) {
  const scrollerRef = useRef(null);
  const currentRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const current = currentRef.current;
    if (!scroller) return undefined;

    const syncEdges = () => {
      const left = scroller.scrollLeft > 2;
      const right = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    // Bring the open match into view once. Later scrolls stay where the
    // reader put them, so the last score can be reached.
    if (current) {
      const left = current.offsetLeft;
      const right = left + current.offsetWidth;
      const viewRight = scroller.scrollLeft + scroller.clientWidth;
      if (left < scroller.scrollLeft + 2) {
        scroller.scrollLeft = Math.max(0, left - 2);
      } else if (right > viewRight - 2) {
        scroller.scrollLeft = right - scroller.clientWidth + 2;
      }
    }
    syncEdges();
    scroller.addEventListener('scroll', syncEdges, { passive: true });
    const ro = new ResizeObserver(syncEdges);
    ro.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', syncEdges);
      ro.disconnect();
    };
  }, [activeIndex, fixtures]);

  if (!Array.isArray(fixtures) || fixtures.length <= 1) return null;

  return (
    <div
      className={
        'lfc-hs-a' +
        (edges.left ? ' is-overflow-left' : '') +
        (edges.right ? ' is-overflow-right' : '')
      }
    >
      <div
        ref={scrollerRef}
        className="lfc-hs-a__scroller"
        role="tablist"
        aria-label="Gameweek scores"
        onTouchStart={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {fixtures.map((fx, i) => {
          const bits = scoreBits(fx);
          const current = i === activeIndex;
          return (
            <button
              key={fx.key ?? `${fx.homeId}-${fx.awayId}-${i}`}
              ref={current ? currentRef : null}
              type="button"
              role="tab"
              aria-selected={current}
              className={'lfc-hs-a__chip' + (current ? ' is-current' : '')}
              onClick={() => onSelectFixture(i)}
              title={`${fx.homeName} vs ${fx.awayName}`}
            >
              <span className="lfc-hs-a__ab">{bits.home}</span>
              <span className="lfc-hs-a__score tabular">
                {bits.homePts}–{bits.awayPts}
              </span>
              <span className="lfc-hs-a__ab">{bits.away}</span>
              {isLive(fx) ? <LiveDot /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Option B — the header strip is gone. These cards sit at the top of the
 * Match tab, on the cream page, with both crests and the winner in bold.
 */
export function OtherMatchesRow({ fixtures, activeIndex, onSelectFixture, ctx }) {
  if (!Array.isArray(fixtures) || fixtures.length <= 1) return null;
  const others = fixtures
    .map((fx, i) => ({ fx, i }))
    .filter(({ i }) => i !== activeIndex);
  if (others.length === 0) return null;

  return (
    <section className="lfc-hs-b" aria-label="Other matches this week">
      <p className="lfc-hs-b__label">Other matches this week</p>
      <div className="lfc-hs-b__row">
        {others.map(({ fx, i }) => {
          const lead = leadingSide(fx);
          return (
            <button
              key={fx.key ?? `${fx.homeId}-${fx.awayId}-${i}`}
              type="button"
              className="lfc-hs-b__card"
              onClick={() => onSelectFixture(i)}
              title={`${fx.homeName} vs ${fx.awayName}`}
              aria-label={`${fx.homeName} ${fx.homeLive ?? '—'}, ${fx.awayName} ${fx.awayLive ?? '—'}. Open match`}
            >
              <MiniSide fx={fx} which="home" win={lead === 'home'} ctx={ctx} />
              <MiniSide fx={fx} which="away" win={lead === 'away'} ctx={ctx} />
            </button>
          );
        })}
      </div>
    </section>
  );
}

function MiniSide({ fx, which, win, ctx }) {
  const isHome = which === 'home';
  return (
    <span className={'lfc-hs-b__side' + (win ? ' is-win' : '')}>
      <TeamAvatar
        entryId={isHome ? fx.homeId : fx.awayId}
        name={isHome ? fx.homeName : fx.awayName}
        size="sm"
        logoMap={ctx?.teamLogoMap}
        kitIndexByEntry={ctx?.kitIndexByEntry}
      />
      <span className="lfc-hs-b__ab">
        {teamChipAbbr(isHome ? fx.homeName : fx.awayName)}
      </span>
      <span className="lfc-hs-b__pts tabular">
        {(isHome ? fx.homeLive : fx.awayLive) ?? '—'}
      </span>
    </span>
  );
}

/**
 * Option C — previous and next match in gameweek order, wrapping, with a
 * centre button that lists every result.
 */
export function HeaderStripSwitcher({ fixtures, activeIndex, onSelectFixture }) {
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const n = Array.isArray(fixtures) ? fixtures.length : 0;

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  if (n <= 1) return null;

  const safe = ((Number(activeIndex) % n) + n) % n;
  const prevI = (safe - 1 + n) % n;
  const nextI = (safe + 1) % n;
  const prev = fixtures[prevI];
  const next = fixtures[nextI];

  const go = (i) => {
    setOpen(false);
    onSelectFixture(i);
  };

  return (
    <div className="lfc-hs-c" ref={rootRef}>
      <button
        type="button"
        className="lfc-hs-c__side"
        onClick={() => go(prevI)}
        aria-label={`Previous match, ${prev.homeName} ${prev.homeLive ?? '—'} ${prev.awayName} ${prev.awayLive ?? '—'}`}
      >
        <span className="lfc-hs-c__chev" aria-hidden="true">‹</span>
        <SwitcherScore fx={prev} />
      </button>
      <button
        type="button"
        className={'lfc-hs-c__menu-btn' + (open ? ' is-open' : '')}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls="lfc-hs-c-menu"
        aria-label="All gameweek results"
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">▾</span>
      </button>
      <button
        type="button"
        className="lfc-hs-c__side lfc-hs-c__side--next"
        onClick={() => go(nextI)}
        aria-label={`Next match, ${next.homeName} ${next.homeLive ?? '—'} ${next.awayName} ${next.awayLive ?? '—'}`}
      >
        <SwitcherScore fx={next} />
        <span className="lfc-hs-c__chev" aria-hidden="true">›</span>
      </button>
      {open ? (
        <ul className="lfc-hs-c__menu" id="lfc-hs-c-menu" role="listbox" aria-label="Gameweek results">
          {fixtures.map((fx, i) => {
            const bits = scoreBits(fx);
            const current = i === safe;
            return (
              <li key={fx.key ?? `${fx.homeId}-${fx.awayId}-${i}`} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={current}
                  className={'lfc-hs-c__option' + (current ? ' is-current' : '')}
                  onClick={() => go(i)}
                >
                  <span className="lfc-hs-c__option-score tabular">
                    {bits.home} {bits.homePts}–{bits.awayPts} {bits.away}
                    {isLive(fx) ? <LiveDot /> : null}
                  </span>
                  <span className="lfc-hs-c__option-names">
                    {fx.homeName} · {fx.awayName}
                    {current ? <span className="lfc-hs-c__now">This match</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function SwitcherScore({ fx }) {
  const bits = scoreBits(fx);
  return (
    <span className="lfc-hs-c__score">
      <span>{bits.home}</span>
      <span className="tabular">
        {bits.homePts}–{bits.awayPts}
      </span>
      <span>{bits.away}</span>
      {isLive(fx) ? <LiveDot /> : null}
    </span>
  );
}
