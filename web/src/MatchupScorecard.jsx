import { useLayoutEffect, useRef } from 'react';
import { FittedTeamName } from './LiveFaceOffRow.jsx';
import { TeamAvatar } from './TeamAvatar';
import { HeroVillainAvatarFrame } from './HeroVillainAvatarFrame.jsx';
import { liveFixtureLead } from './liveScoresDerivations.js';
import { englishOrdinal } from './playerContributionEvents.js';
import {
  crawlDuration,
  marqueeDuration,
  shrinkFontSize,
  tauntPreviewMode,
} from './tauntPreview.js';
import {
  matchupDouchebagSneakLine,
  matchupHeroDefeatLine,
  matchupMottyLine,
  matchupVillainVictoryLine,
} from './teamNameUtils.js';
import './LiveOddsSection.css';

/** Gap between the rank, the taunt, and the odds in `.lo-meta--narrative`. */
const TAUNT_GAP = 6;
const TAUNT_BASE_PX = 12;
const TAUNT_IDLE = { kind: 'none' };

/**
 * Glyph width of a header label. The grid cell is often wider than the
 * words, so the cell's own width cannot be used — a centred taunt overlaps
 * the words while still "fitting" the cell.
 * @param {Element | null} el
 */
function labelTextWidth(el) {
  if (!el || !el.textContent || !el.textContent.trim()) return 0;
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect().width;
}

/**
 * Off-screen probe using the taunt's real font, always at the 12px base
 * size. Measuring the on-screen node would follow a size we already
 * applied and flip the decision back and forth.
 * @param {Element} sample
 */
function tauntProbe(sample) {
  const probe = document.createElement('span');
  probe.className = 'lo-taunt-probe';
  probe.setAttribute('aria-hidden', 'true');
  const cs = getComputedStyle(sample);
  probe.style.fontFamily = cs.fontFamily;
  probe.style.fontWeight = cs.fontWeight;
  probe.style.letterSpacing = '-0.015em';
  probe.style.fontSize = `${TAUNT_BASE_PX}px`;
  document.body.appendChild(probe);
  return probe;
}

/**
 * Unwrapped width. Prefer the painted line when it is still the 12px
 * single line — that is the width that actually collides with the labels.
 * @param {HTMLElement} probe
 * @param {Element} sample
 * @param {string[]} lines
 */
function naturalLineWidth(probe, sample, lines) {
  const measured = widestLine(probe, lines);
  const cs = getComputedStyle(sample);
  const size = parseFloat(cs.fontSize);
  const single =
    (cs.whiteSpace === 'nowrap' || cs.whiteSpace === 'pre') &&
    Math.abs(size - TAUNT_BASE_PX) < 0.25 &&
    lines.length === 1 &&
    sample.textContent === lines[0];
  if (!single) return measured;
  const range = document.createRange();
  range.selectNodeContents(sample);
  return Math.max(measured, range.getBoundingClientRect().width);
}

/** @param {HTMLElement} probe @param {string[]} lines */
function widestLine(probe, lines) {
  probe.style.whiteSpace = 'nowrap';
  probe.style.display = 'inline-block';
  probe.style.width = 'max-content';
  probe.style.fontSize = `${TAUNT_BASE_PX}px`;
  let max = 0;
  for (const line of lines) {
    probe.textContent = line;
    max = Math.max(max, probe.scrollWidth);
  }
  return max;
}

/**
 * Largest size at which every line wraps to at most two lines inside
 * `available`. Stays at 12px when two lines are already enough.
 * @param {HTMLElement} probe
 * @param {string[]} lines
 * @param {number} available
 */
function fontSizeForTwoLines(probe, lines, available) {
  const fits = (size) => {
    probe.style.fontSize = `${size}px`;
    probe.style.lineHeight = '1.2';
    probe.style.whiteSpace = 'normal';
    probe.style.overflowWrap = 'anywhere';
    probe.style.textWrap = 'balance';
    probe.style.display = 'block';
    probe.style.width = `${Math.max(0, available)}px`;
    const maxH = size * 1.2 * 2 + 2;
    return lines.every((line) => {
      probe.textContent = line;
      return probe.scrollHeight <= maxH;
    });
  };
  if (fits(TAUNT_BASE_PX)) return TAUNT_BASE_PX;
  let lo = 7;
  let hi = TAUNT_BASE_PX;
  if (!fits(lo)) return lo;
  for (let i = 0; i < 10; i += 1) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * @param {HTMLElement} meta
 * @param {1 | 2 | 3 | 4 | 5 | 6} mode
 * @param {string[]} lines
 */
function measureTauntLayout(meta, mode, lines) {
  const sample = meta.querySelector(
    '.lo-meta__narrative .lo-meta__sneak, .lo-meta__narrative .lo-meta__hero, .lo-meta__narrative .lo-meta__villain, .lo-meta__narrative .lo-meta__motty',
  );
  if (!sample || !lines.length) return TAUNT_IDLE;
  /* Option 5 always crawls, even when a short line would have fitted. */
  if (mode === 5) return { kind: 'crawl' };
  const cs = getComputedStyle(meta);
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padR = parseFloat(cs.paddingRight) || 0;
  const left = meta.querySelector('.lo-meta__text:not(.lo-meta__text--end)');
  const right = meta.querySelector('.lo-meta__text--end');
  const inner = meta.clientWidth - padL - padR;
  const leftW = labelTextWidth(left);
  const rightW = labelTextWidth(right);
  /* Room once the rank and the odds keep their own width. The centred
     line has less room than that: it overflows the longer label first. */
  const flexAvailable = inner - leftW - rightW - TAUNT_GAP * 2;
  const centeredAvailable = inner - 2 * Math.max(leftW, rightW) - TAUNT_GAP * 2;
  const probe = tauntProbe(sample);
  let textWidth = 0;
  try {
    textWidth = naturalLineWidth(probe, sample, lines);
    if (textWidth <= centeredAvailable + 0.5) return TAUNT_IDLE;
    if (mode === 1) {
      return {
        kind: 'shrink',
        fontSize: shrinkFontSize(textWidth, flexAvailable, TAUNT_BASE_PX),
      };
    }
    if (mode === 2) {
      return {
        kind: 'wrap',
        fontSize: fontSizeForTwoLines(probe, lines, flexAvailable),
      };
    }
    if (mode === 3) return { kind: 'ribbon' };
    if (mode === 6) return { kind: 'crawl' };
    const shift = Math.max(0, textWidth - Math.max(0, flexAvailable) + 12);
    return { kind: 'marquee', shift, duration: marqueeDuration(shift) };
  } finally {
    probe.remove();
  }
}

const TAUNT_KINDS = ['shrink', 'wrap', 'ribbon', 'marquee', 'crawl'];

/**
 * One seamless loop: the track is two identical sequences, so moving
 * by half its width lands on the same picture.
 * @param {HTMLElement} crawl
 */
function tuneCrawl(crawl) {
  const track = crawl.querySelector('.lo-taunt-crawl__track');
  const half = track ? track.scrollWidth / 2 : 0;
  const duration = `${roundPx(crawlDuration(half))}s`;
  if (crawl.style.getPropertyValue('--taunt-crawl-duration') !== duration) {
    crawl.style.setProperty('--taunt-crawl-duration', duration);
  }
}

/** Round so a sub-pixel wobble does not re-apply layout on every resize. */
function roundPx(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Paint the chosen treatment onto the strip. Done before paint, and only
 * rewritten when the measurement changes, so a short line never leaves
 * today's grid.
 * @param {HTMLElement} meta
 * @param {1 | 2 | 3 | 4 | 5 | 6 | null} mode
 * @param {string} linesKey
 */
function applyTauntLayout(meta, mode, linesKey) {
  const layout =
    !mode || !linesKey
      ? TAUNT_IDLE
      : measureTauntLayout(meta, mode, linesKey.split('\u0000'));
  if (layout.fontSize != null) layout.fontSize = roundPx(layout.fontSize);
  if (layout.shift != null) layout.shift = roundPx(layout.shift);
  if (layout.duration != null) layout.duration = roundPx(layout.duration);

  for (const kind of TAUNT_KINDS) {
    meta.classList.toggle(`lo-meta--taunt-${kind}`, layout.kind === kind);
  }
  const narrativeEl = meta.querySelector('.lo-meta__narrative');
  if (narrativeEl) {
    const size =
      layout.kind === 'shrink' || layout.kind === 'wrap'
        ? `${layout.fontSize}px`
        : '';
    if (narrativeEl.style.getPropertyValue('--taunt-size') !== size) {
      if (size) narrativeEl.style.setProperty('--taunt-size', size);
      else narrativeEl.style.removeProperty('--taunt-size');
    }
  }
  const ribbon = meta.querySelector('.lo-meta__ribbon');
  if (ribbon) ribbon.hidden = layout.kind !== 'ribbon';
  const crawl = meta.querySelector('.lo-taunt-crawl');
  if (crawl) {
    const show = layout.kind === 'crawl';
    if (crawl.hidden === show) crawl.hidden = !show;
    if (show) tuneCrawl(crawl);
  }
  const track = meta.querySelector('.lo-meta__marquee-track');
  if (track) {
    const shift = layout.kind === 'marquee' ? `${layout.shift}px` : '';
    const duration = layout.kind === 'marquee' ? `${layout.duration}s` : '';
    if (track.style.getPropertyValue('--taunt-shift') !== shift) {
      if (shift) track.style.setProperty('--taunt-shift', shift);
      else track.style.removeProperty('--taunt-shift');
    }
    if (track.style.getPropertyValue('--taunt-duration') !== duration) {
      if (duration) track.style.setProperty('--taunt-duration', duration);
      else track.style.removeProperty('--taunt-duration');
    }
  }
}

/**
 * Shared H2H matchup "scorecard" presentation (the `.lo-*` card look locked
 * on the Live Odds tile): tinted meta strip (seed label + to-play counts or
 * the favourite's odds), edge-aligned crest/name/score header with the
 * winner glass pill, and the players-remaining centre gauge. Used by BOTH:
 *
 *  - the Scores tab's Live Scores fixture list (via {@link MatchupScorecard},
 *    where tapping a card opens that fixture's game card — mobile swipe deck
 *    or desktop fixture page); and
 *  - the Live Odds tile (which composes {@link MatchupMeta} and
 *    {@link MatchupHeader} directly inside its own expand/collapse toggle).
 */

/**
 * Tinted banner strip opening each matchup card (combined-cards mockup "C"):
 * the seeding label ("1st vs 5th", each team's live competition rank) as
 * faded ghost text on the left, and — in the SAME ghost treatment on the
 * right — either the caller's `rightText` (the Live Scores scorecard passes
 * the favourite's odds, e.g. `Mordor SFG 92%`) or the default to-play counts
 * ("10 v 11 to play", flipping to "FT" once both sides are done). A villain
 * victory parks sentence-case copy (`Regorasu are villains!`, or
 * `couple of villains!` when both sides drew at the bottom of the GW
 * table — never on a 0–0) in the empty centre, in Scorebook lilac. A hero
 * defeat does the same in orange (`MSFG are heroes` — 2nd-highest raw
 * GW score, and they lost). The Motty (`Regorasu with a Motty!`) is a win
 * that disappears if you take away the bench points that came in. A
 * Douchebag Sneak (`Balrogs are sneaky Douchebags!`) is a win at 5th in
 * the raw GW table. Either side renders independently — a missing
 * rank (off-season standings) or missing squad payload never blanks the
 * whole strip. Renders nothing when neither label nor a narrative line is
 * available.
 */
/** Enough repeats that a short line still fills a desktop card twice. */
const CRAWL_PHRASES = 16;

function CrawlPhrase({ heroLine, villainLine, mottyLine, sneakLine, hidden }) {
  return (
    <span className="lo-taunt-crawl__phrase" aria-hidden={hidden ? 'true' : undefined}>
      <NarrativeCopy
        heroLine={heroLine}
        villainLine={villainLine}
        mottyLine={mottyLine}
        sneakLine={sneakLine}
      />
      <span className="lo-taunt-crawl__sep" aria-hidden="true">
        ·
      </span>
    </span>
  );
}

function CrawlTrack({ heroLine, villainLine, mottyLine, sneakLine }) {
  const seq = (hidden) => (
    <span className="lo-taunt-crawl__seq" aria-hidden={hidden ? 'true' : undefined}>
      {Array.from({ length: CRAWL_PHRASES }, (_, i) => (
        <CrawlPhrase
          key={i}
          heroLine={heroLine}
          villainLine={villainLine}
          mottyLine={mottyLine}
          sneakLine={sneakLine}
          hidden={hidden || i > 0}
        />
      ))}
    </span>
  );
  return (
    <div className="lo-taunt-crawl__track">
      {seq(false)}
      {seq(true)}
    </div>
  );
}

function NarrativeCopy({ heroLine, villainLine, mottyLine, sneakLine }) {
  return (
    <>
      {heroLine ? <span className="lo-meta__hero">{heroLine}</span> : null}
      {villainLine ? <span className="lo-meta__villain">{villainLine}</span> : null}
      {mottyLine ? <span className="lo-meta__motty">{mottyLine}</span> : null}
      {sneakLine ? <span className="lo-meta__sneak">{sneakLine}</span> : null}
    </>
  );
}

export function MatchupMeta({
  fixture: f,
  liveRankByEntry,
  rightText,
  villainLine = null,
  heroLine = null,
  mottyLine = null,
  sneakLine = null,
}) {
  const homeRank = Number(liveRankByEntry?.[f.homeId]);
  const awayRank = Number(liveRankByEntry?.[f.awayId]);
  const seedLabel =
    Number.isFinite(homeRank) && Number.isFinite(awayRank)
      ? `${englishOrdinal(homeRank)} vs ${englishOrdinal(awayRank)}`
      : null;
  const narrative = Boolean(villainLine || heroLine || mottyLine || sneakLine);
  const hasRemaining =
    f.homeRemaining != null &&
    Number.isFinite(Number(f.homeRemaining)) &&
    f.awayRemaining != null &&
    Number.isFinite(Number(f.awayRemaining));
  const toPlayLabel = hasRemaining
    ? Number(f.homeRemaining) === 0 && Number(f.awayRemaining) === 0
      ? 'FT'
      : `${f.homeRemaining} v ${f.awayRemaining} to play`
    : null;
  const right = rightText ?? toPlayLabel;
  const mode = narrative ? tauntPreviewMode() : null;
  const linesKey = [heroLine, villainLine, mottyLine, sneakLine]
    .filter((line) => Boolean(line))
    .join('\u0000');
  const metaRef = useRef(null);

  useLayoutEffect(() => {
    const meta = metaRef.current;
    if (!meta) return undefined;
    let cancelled = false;
    const apply = () => {
      if (!cancelled) applyTauntLayout(meta, mode, linesKey);
    };
    apply();
    // The first pass can land before the UI font loads. The strip's box
    // does not change size when the glyphs do, so a resize observer misses it.
    document.fonts?.ready?.then(apply);
    document.fonts?.addEventListener?.('loadingdone', apply);
    const ro =
      mode && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    if (ro) {
      ro.observe(meta);
      // Odds text often arrives after the first paint. The strip's own box
      // does not change size, so watch the labels themselves.
      meta.querySelectorAll('.lo-meta__text').forEach((el) => ro.observe(el));
    }
    return () => {
      cancelled = true;
      ro?.disconnect();
      document.fonts?.removeEventListener?.('loadingdone', apply);
    };
  }, [mode, linesKey]);

  if (!seedLabel && !right && !narrative) return null;

  const copy = (
    <NarrativeCopy
      heroLine={heroLine}
      villainLine={villainLine}
      mottyLine={mottyLine}
      sneakLine={sneakLine}
    />
  );

  const showCrawlSlot = mode === 5 || mode === 6;

  return (
    <div
      ref={metaRef}
      className={'lo-meta' + (narrative ? ' lo-meta--narrative' : '')}
    >
      {showCrawlSlot ? (
        <div className="lo-taunt-crawl" hidden>
          <CrawlTrack
            heroLine={heroLine}
            villainLine={villainLine}
            mottyLine={mottyLine}
            sneakLine={sneakLine}
          />
        </div>
      ) : null}
      <span className="lo-meta__text">{seedLabel}</span>
      {narrative ? (
        <span className="lo-meta__narrative">
          {mode ? <span className="lo-meta__marquee-track">{copy}</span> : copy}
        </span>
      ) : null}
      {right ? (
        <span className="lo-meta__text lo-meta__text--end">{right}</span>
      ) : narrative ? (
        <span className="lo-meta__text lo-meta__text--end" />
      ) : null}
      {mode ? (
        <div className="lo-meta__ribbon" hidden>
          {copy}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Players-remaining centre gauge (scorecard mockup Option C, locked): one
 * shared strip split by a centre notch, grey when all 11 starters are still
 * to play, each half filling green from the CENTRE notch toward its outer
 * edge as players finish — the grey remainder sits beside the count that
 * quantifies it, and a fully green strip reads as full time. The count of
 * players left sits at each outer end, flipping to a green `FT` at 0.
 * Renders nothing when neither side has a usable count (missing squad
 * payloads); a one-sided gap keeps its half's track empty rather than
 * blanking the whole row.
 */
export function RemainingGauge({ homeRemaining, awayRemaining }) {
  const XI = 11;
  const norm = (n) =>
    n != null && Number.isFinite(Number(n))
      ? Math.max(0, Math.min(XI, Math.floor(Number(n))))
      : null;
  const home = norm(homeRemaining);
  const away = norm(awayRemaining);
  if (home == null && away == null) return null;
  const playedPct = (r) => ((XI - r) / XI) * 100;
  const sideAria = (r, side) =>
    r == null
      ? undefined
      : r === 0
        ? `${side} team — all 11 starters have finished their fixtures`
        : `${side} team — ${r} starter${r === 1 ? '' : 's'} still to play`;
  const label = (r) => (
    <span
      className={'lo-gauge__label' + (r === 0 ? ' lo-gauge__label--ft' : '')}
    >
      {r == null ? '' : r === 0 ? 'FT' : r}
    </span>
  );
  return (
    <div
      className="lo-gauge"
      aria-label={[sideAria(home, 'Home'), sideAria(away, 'Away')]
        .filter(Boolean)
        .join('; ')}
    >
      {label(home)}
      <span className="lo-gauge__track" aria-hidden="true">
        <span className="lo-gauge__side lo-gauge__side--home">
          {home != null ? (
            <span
              className={
                'lo-gauge__fill' + (home === 0 ? ' lo-gauge__fill--ft' : '')
              }
              style={{ width: `${playedPct(home)}%` }}
            />
          ) : null}
        </span>
        <span className="lo-gauge__notch" />
        <span className="lo-gauge__side lo-gauge__side--away">
          {away != null ? (
            <span
              className={
                'lo-gauge__fill' + (away === 0 ? ' lo-gauge__fill--ft' : '')
              }
              style={{ width: `${playedPct(away)}%` }}
            />
          ) : null}
        </span>
      </span>
      {label(away)}
    </div>
  );
}

/**
 * Crest slot for one side of the header. When the side carries a hero /
 * villain narrative status the avatar keeps the Variant 1 tinted ring
 * (compact variant — ring only, no caption slot); otherwise the avatar
 * renders untreated.
 */
function MatchupCrest({ entryId, name, status, teamLogoMap, kitIndexByEntry }) {
  const avatar = (
    <TeamAvatar
      entryId={entryId}
      name={name}
      size="sm"
      logoMap={teamLogoMap}
      kitIndexByEntry={kitIndexByEntry}
    />
  );
  return (
    <span className="lo-hdr__crest">
      {status ? (
        <HeroVillainAvatarFrame status={status} size="compact">
          {avatar}
        </HeroVillainAvatarFrame>
      ) : (
        avatar
      )}
    </span>
  );
}

/**
 * Edge-aligned matchup header (mockup "C2"): crest pinned to the outer edge,
 * fitted team name beside it, and the score alone in the centre with the
 * Scores-tab winner "glass" pill behind the leading number. Reads left →
 * right with no full-width bars competing for the same line.
 *
 * `homeDisplayName` / `awayDisplayName` (optional) feed the fitted name's
 * preferred candidate — the Scores list passes the curated mobile short
 * label there so phones try e.g. `Mordor SFG` before falling back further.
 * `homeStatus` / `awayStatus` (optional) add the hero/villain avatar ring.
 * Motty / Douchebag Sneak tint the name when that side is not already a
 * hero or villain.
 */
function nameAwardClass(status, motty, sneak) {
  if (status === 'villain') return ' lo-hdr__name--villain';
  if (status === 'hero') return ' lo-hdr__name--hero';
  if (motty) return ' lo-hdr__name--motty';
  if (sneak) return ' lo-hdr__name--sneak';
  return '';
}

export function MatchupHeader({
  fixture: f,
  teamLogoMap,
  kitIndexByEntry,
  homeDisplayName,
  awayDisplayName,
  homeStatus = null,
  awayStatus = null,
  homeMotty = false,
  awayMotty = false,
  homeSneak = false,
  awaySneak = false,
  myClubId = null,
}) {
  const lead = liveFixtureLead(f.homeLive, f.awayLive);
  const bothScores = f.homeLive != null && f.awayLive != null;
  return (
    <div className="lo-hdr">
      <div className="lo-hdr__side">
        <MatchupCrest
          entryId={f.homeId}
          name={f.homeName}
          status={homeStatus}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
        />
        <FittedTeamName
          className={
            'lo-hdr__name' +
            nameAwardClass(homeStatus, homeMotty, homeSneak) +
            (myClubId != null && Number(f.homeId) === Number(myClubId) ? ' my-club-pill' : '')
          }
          fullName={f.homeName}
          displayName={homeDisplayName}
          title={f.homeName}
        />
      </div>
      <div className="lo-hdr__score" aria-label="Gameweek score">
        {bothScores ? (
          <>
            <span
              className={
                'lo-hdr__half' + (lead === 'home' ? ' lo-hdr__half--winner' : '')
              }
            >
              {f.homeLive}
            </span>
            <span className="lo-hdr__sep" aria-hidden="true">
              –
            </span>
            <span
              className={
                'lo-hdr__half' + (lead === 'away' ? ' lo-hdr__half--winner' : '')
              }
            >
              {f.awayLive}
            </span>
          </>
        ) : (
          <span className="lo-hdr__pending muted">vs</span>
        )}
      </div>
      <div className="lo-hdr__side lo-hdr__side--away">
        <FittedTeamName
          className={
            'lo-hdr__name' +
            nameAwardClass(awayStatus, awayMotty, awaySneak) +
            (myClubId != null && Number(f.awayId) === Number(myClubId) ? ' my-club-pill' : '')
          }
          fullName={f.awayName}
          displayName={awayDisplayName}
          title={f.awayName}
        />
        <MatchupCrest
          entryId={f.awayId}
          name={f.awayName}
          status={awayStatus}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
        />
      </div>
    </div>
  );
}

/**
 * Composed scorecard — one full `.lo-matchup` card in the locked Live Scores
 * treatment: tinted meta strip (seed label left, favourite's odds right via
 * `metaRight`, falling back to the to-play counts), the crest/name/score
 * header, and the players-remaining centre gauge ({@link RemainingGauge}).
 * With `onClick` the whole card becomes a single navigation button
 * (`.lo-matchup--nav`): the Live Scores list uses this to open the tapped
 * fixture's game card (mobile swipe deck / desktop fixture page).
 *
 * @param {{
 *   fixture: object,            // cardFixtures row from LiveScores
 *   metaRight?: string | null,  // favourite odds label; null → to-play text
 *   liveRankByEntry?: object,   // entry id → unique live place (1–8)
 *   teamLogoMap: object,
 *   kitIndexByEntry?: object,
 *   homeDisplayName?: string,
 *   awayDisplayName?: string,
 *   homeStatus?: 'hero' | 'villain' | null,
 *   awayStatus?: 'hero' | 'villain' | null,
 *   homeMotty?: boolean,
 *   awayMotty?: boolean,
 *   homeSneak?: boolean,
 *   awaySneak?: boolean,
 *   previewSample?: { text: string, kind: 'sneak' | 'hero' | 'villain' | 'motty' } | null,
 *   onClick?: () => void,
 *   className?: string,
 * }} props
 */
export function MatchupScorecard({
  fixture,
  metaRight = null,
  liveRankByEntry,
  teamLogoMap,
  kitIndexByEntry,
  homeDisplayName,
  awayDisplayName,
  homeStatus = null,
  awayStatus = null,
  homeMotty = false,
  awayMotty = false,
  homeSneak = false,
  awaySneak = false,
  previewSample = null,
  myClubId = null,
  onClick,
  className,
}) {
  const Head = onClick ? 'button' : 'div';
  let villainLine = matchupVillainVictoryLine({
    homeName: fixture.homeName,
    awayName: fixture.awayName,
    homeVillain: homeStatus === 'villain',
    awayVillain: awayStatus === 'villain',
  });
  let heroLine = matchupHeroDefeatLine({
    homeName: fixture.homeName,
    awayName: fixture.awayName,
    homeHero: homeStatus === 'hero',
    awayHero: awayStatus === 'hero',
  });
  let mottyLineText = matchupMottyLine({
    homeName: fixture.homeName,
    awayName: fixture.awayName,
    homeMotty,
    awayMotty,
  });
  let sneakLineText = matchupDouchebagSneakLine({
    homeName: fixture.homeName,
    awayName: fixture.awayName,
    homeSneak,
    awaySneak,
  });
  if (previewSample) {
    villainLine = previewSample.kind === 'villain' ? previewSample.text : null;
    heroLine = previewSample.kind === 'hero' ? previewSample.text : null;
    mottyLineText = previewSample.kind === 'motty' ? previewSample.text : null;
    sneakLineText = previewSample.kind === 'sneak' ? previewSample.text : null;
  }
  return (
    <div
      className={
        'lo-matchup' +
        (onClick ? ' lo-matchup--nav' : '') +
        (className ? ' ' + className : '')
      }
    >
      <Head
        className="lo-matchup__head"
        {...(onClick ? { type: 'button', onClick } : {})}
      >
        <MatchupMeta
          fixture={fixture}
          liveRankByEntry={liveRankByEntry}
          rightText={metaRight}
          villainLine={villainLine}
          heroLine={heroLine}
          mottyLine={mottyLineText}
          sneakLine={sneakLineText}
        />
        <MatchupHeader
          fixture={fixture}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
          homeDisplayName={homeDisplayName}
          awayDisplayName={awayDisplayName}
          homeStatus={homeStatus}
          awayStatus={awayStatus}
          homeMotty={homeMotty}
          awayMotty={awayMotty}
          homeSneak={homeSneak}
          awaySneak={awaySneak}
          myClubId={myClubId}
        />
        <RemainingGauge
          homeRemaining={fixture.homeRemaining}
          awayRemaining={fixture.awayRemaining}
        />
      </Head>
    </div>
  );
}
