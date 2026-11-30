import { useEffect, useRef, useState } from 'react';
import { ClickablePlayerName } from './PlayerHistoryContext.jsx';
import { TeamAvatar } from './TeamAvatar';
import { fplElementWebName } from './fplElementNames.js';
import { fixtureFplPoints } from './premFixturePoints.js';
import { formatMatchMinute } from './matchMinute.js';
import {
  buildMatchTimeline,
  goalsForSide,
  groupScorers,
} from './premMatchEvents.js';
import './PremMatchBoard.css';

const POS_RANK = { 1: 1, 2: 2, 3: 3, 4: 4 };
const NO_EVENTS = [];

function posRank(player, elementById) {
  const el = elementById?.[player?.elementId] ?? elementById?.[String(player?.elementId)];
  return POS_RANK[Number(el?.element_type)] ?? 5;
}

function sortXi(players, elementById) {
  return (players || [])
    .map((p, idx) => ({ p, idx, rank: posRank(p, elementById) }))
    .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
    .map((w) => w.p);
}

function playerLabel(player, elementById) {
  const el = elementById?.[player?.elementId] ?? elementById?.[String(player?.elementId)];
  if (el) return fplElementWebName(el, player.elementId);
  return player?.fplWebName?.trim() || player?.name || '—';
}

const POS_LABEL = { 1: 'GK', 2: 'DEF', 3: 'MID', 4: 'FWD' };
const POS_FROM_SHORT = { GK: 'GK', D: 'DEF', M: 'MID', F: 'FWD' };

function positionLabel(player, elementById) {
  const el = elementById?.[player?.elementId] ?? elementById?.[String(player?.elementId)];
  const fromType = POS_LABEL[Number(el?.element_type)];
  if (fromType) return fromType;
  const short = String(player?.fplPos || '').trim().toUpperCase();
  return POS_FROM_SHORT[short] || '';
}

function managerFirstWord(owner) {
  const name = String(owner?.teamName ?? '').trim();
  if (!name) return '';
  return name.split(/\s+/)[0] || name;
}

/**
 * One lineup row. Every slot is always present so manager badges, the
 * chair, and the position sit on the same vertical lines no matter how
 * long the player or manager name is, and whether anyone owns the player.
 *
 * Pass `points` (including null) to add the fixed points column used by
 * the desktop scorecard. Omit it on the phone list.
 */
export function PremLineupRow({
  player,
  club,
  ownerByEl,
  elementById,
  teamById,
  teamLogoMap,
  kitIndexByEntry,
  points,
  bench = false,
}) {
  const id = Number(player?.elementId);
  const owner = Number.isFinite(id)
    ? ownerByEl?.get(id) ?? ownerByEl?.get(String(id)) ?? null
    : null;
  const el = elementById?.[player?.elementId] ?? elementById?.[String(player?.elementId)];
  const name = playerLabel(player, elementById);
  const pos = positionLabel(player, elementById);
  const mgr = managerFirstWord(owner);
  const showPts = points !== undefined;
  const crestUrl = club?.code != null ? crest(club) : null;
  const teamShort = el && teamById ? teamById[Number(el.team)]?.short_name : undefined;
  return (
    <div
      className={
        'prem-mlu-row' +
        (bench ? ' prem-mlu-row--bench' : '') +
        (owner ? ' is-owned' : '') +
        (showPts ? ' prem-mlu-row--pts' : '')
      }
    >
      {crestUrl ? (
        <img className="prem-mlu-crest" src={crestUrl} alt="" />
      ) : (
        <span className="prem-mlu-crest" aria-hidden />
      )}
      <span className="prem-mlu-name">
        <ClickablePlayerName
          element={player?.elementId}
          displayName={el ? fplElementWebName(el, player.elementId) : name}
          web_name={el ? fplElementWebName(el, player.elementId) : name}
          teamShort={teamShort}
        >
          {name}
        </ClickablePlayerName>
      </span>
      {showPts ? (
        <span className="prem-mlu-pts tabular">{points == null ? '–' : points}</span>
      ) : null}
      <span className="prem-mlu-mgr" title={owner?.teamName || undefined}>
        {mgr}
      </span>
      <span className="prem-mlu-badge">
        {owner ? (
          <TeamAvatar
            entryId={owner.leagueEntryId}
            name={owner.teamName}
            size="sm"
            logoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
          />
        ) : null}
      </span>
      <span className="prem-mlu-icon">
        {owner?.onFantasyBench ? (
          <span className="prem-owner-bench" title="On fantasy bench" aria-label="On fantasy bench">
            🪑
          </span>
        ) : null}
      </span>
      <span className="prem-mlu-pos">{pos}</span>
    </div>
  );
}

function eventKey(ev, i) {
  if (ev?.eventId != null) return `id:${ev.eventId}`;
  return `${ev?.kind}|${ev?.minuteLabel}|${ev?.playerName}|${ev?.teamSide}|${i}`;
}

/**
 * Light "just in" set: events that appear after the first snapshot of this
 * match. The opening payload is not highlighted.
 */
function useJustInKeys(keys, resetKey) {
  const seen = useRef(/** @type {Set<string>} */ (new Set()));
  const primed = useRef(false);
  const resetRef = useRef(resetKey);
  const [fresh, setFresh] = useState(() => new Set());

  const signature = (Array.isArray(keys) ? keys : []).filter(Boolean).join('\n');

  useEffect(() => {
    if (resetRef.current !== resetKey) {
      resetRef.current = resetKey;
      seen.current = new Set();
      primed.current = false;
    }
    const list = signature ? signature.split('\n') : [];
    if (!primed.current) {
      primed.current = true;
      for (const k of list) seen.current.add(k);
      return undefined;
    }
    const newcomers = list.filter((k) => k && !seen.current.has(k));
    for (const k of list) seen.current.add(k);
    if (!newcomers.length) return undefined;
    setFresh(new Set(newcomers));
    const timer = window.setTimeout(() => setFresh(new Set()), 8000);
    return () => window.clearTimeout(timer);
  }, [signature, resetKey]);

  return fresh;
}

function statusLabel(fx) {
  const score = fx?.score;
  if (score?.finished || fx?.fplFixture?.finished || fx?.fplFixture?.finished_provisional) {
    return 'FT';
  }
  if (score?.started) {
    const live = formatMatchMinute(score.liveMinute);
    if (live && live !== '—') return live;
    return score.statusText || 'LIVE';
  }
  const iso = fx?.fplFixture?.kickoff_time || score?.kickoffIso;
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function crest(team) {
  if (team?.code == null) return null;
  return `https://resources.premierleague.com/premierleague/badges/50/t${team.code}.png`;
}

function personText(person, elementById) {
  if (!person) return '';
  const el =
    elementById?.[person.elementId] ?? elementById?.[String(person.elementId)];
  if (el) return fplElementWebName(el, person.elementId);
  return person.playerName || '';
}

function PersonName({ person, elementById, teamById }) {
  const name = personText(person, elementById);
  if (!name) return null;
  const el =
    elementById?.[person?.elementId] ?? elementById?.[String(person?.elementId)];
  const teamShort = el && teamById ? teamById[Number(el.team)]?.short_name : undefined;
  return (
    <ClickablePlayerName
      element={person?.elementId}
      displayName={el ? fplElementWebName(el, person.elementId) : name}
      web_name={el ? fplElementWebName(el, person.elementId) : name}
      teamShort={teamShort}
    >
      {name}
    </ClickablePlayerName>
  );
}

function BallIcon() {
  return (
    <svg className="prem-board__ball" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 1.8 9.7 4.6 8 5.7 6.3 4.6 8 1.8ZM6.2 6.2 8 7.2 9.8 6.2 11.2 8.6 9.4 10.4 6.6 10.4 4.8 8.6 6.2 6.2ZM8 11.1 9.1 14.2M8 11.1 6.9 14.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Selected Premier League match: score, scorers, event chips, and both
 * XIs with FPL points and league-owner crests.
 */
export function PremMatchBoard({
  fx,
  teamById,
  elementById,
  ownerByEl,
  liveFullByElementId,
  teamLogoMap,
  kitIndexByEntry,
}) {
  const home = teamById?.[Number(fx?.fplFixture?.team_h)];
  const away = teamById?.[Number(fx?.fplFixture?.team_a)];
  const homeName = home?.short_name || home?.name || 'Home';
  const awayName = away?.short_name || away?.name || 'Away';
  const showScore =
    fx?.score &&
    (fx.score.started || fx.score.finished) &&
    Number.isFinite(Number(fx.score.homeScore));
  const events = Array.isArray(fx?.events) ? fx.events : NO_EVENTS;
  const fixtureId = fx?.fplFixture?.id;
  const homeScorers = groupScorers(goalsForSide(events, 'home'));
  const awayScorers = groupScorers(goalsForSide(events, 'away'));
  const timeline = buildMatchTimeline(events, fx?.substitutions);
  const homeTimeline = timeline.filter((row) => row.teamSide === 'home');
  const awayTimeline = timeline.filter((row) => row.teamSide === 'away');
  const watchKeys = [
    ...homeScorers.flatMap((group) => group.events.map((ev, i) => eventKey(ev, i))),
    ...awayScorers.flatMap((group) => group.events.map((ev, i) => eventKey(ev, i))),
    ...timeline.map((row) => row.key),
  ];
  const fresh = useJustInKeys(watchKeys, fx?.fplFixture?.id ?? fx?.matchId ?? null);

  const xiH = sortXi(fx?.lineups?.home?.xi, elementById);
  const xiA = sortXi(fx?.lineups?.away?.xi, elementById);
  const benchH = sortXi(fx?.lineups?.home?.bench, elementById);
  const benchA = sortXi(fx?.lineups?.away?.bench, elementById);
  const rows = Math.max(xiH.length, xiA.length);
  const benchRows = Math.max(benchH.length, benchA.length);

  return (
    <article className="prem-board" aria-label={`${home?.name || homeName} versus ${away?.name || awayName}`}>
      <header className="prem-board__score">
        <BoardSide
          name={home?.name || homeName}
          short={homeName}
          team={home}
          align="home"
          scorers={homeScorers}
          elementById={elementById}
          teamById={teamById}
          fresh={fresh}
        />
        <div className="prem-board__mid">
          <span className="prem-board__big tabular">
            {showScore ? fx.score.homeScore : '–'}
            <span className="prem-board__dash">–</span>
            {showScore ? fx.score.awayScore : '–'}
          </span>
          <span className={'prem-board__status' + (statusLabel(fx) !== 'FT' && fx?.score?.started && !fx?.score?.finished ? ' is-live' : '')}>
            {statusLabel(fx)}
          </span>
        </div>
        <BoardSide
          name={away?.name || awayName}
          short={awayName}
          team={away}
          align="away"
          scorers={awayScorers}
          elementById={elementById}
          teamById={teamById}
          fresh={fresh}
        />
      </header>

      {timeline.length ? (
        <div className="prem-board__tl" aria-label="Cards and substitutions">
          <ul className="prem-board__tl-col prem-board__tl-col--home">
            {homeTimeline.map((row) => (
              <EventLine
                key={row.key}
                row={row}
                elementById={elementById}
                teamById={teamById}
                fresh={fresh}
              />
            ))}
          </ul>
          <ul className="prem-board__tl-col prem-board__tl-col--away">
            {awayTimeline.map((row) => (
              <EventLine
                key={row.key}
                row={row}
                elementById={elementById}
                teamById={teamById}
                fresh={fresh}
              />
            ))}
          </ul>
        </div>
      ) : null}

      {rows > 0 ? (
        <LineupGrid
          homePlayers={xiH}
          awayPlayers={xiA}
          home={home}
          away={away}
          elementById={elementById}
          teamById={teamById}
          ownerByEl={ownerByEl}
          liveFullByElementId={liveFullByElementId}
          fixtureId={fixtureId}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
        />
      ) : (
        <p className="muted muted--tight prem-board__empty">
          Lineups not confirmed yet. Both XIs usually land around team news.
        </p>
      )}
      {benchRows > 0 ? (
        <>
          <div className="prem-board__bench-head">Bench</div>
          <LineupGrid
            homePlayers={benchH}
            awayPlayers={benchA}
            home={home}
            away={away}
            elementById={elementById}
            teamById={teamById}
            ownerByEl={ownerByEl}
            liveFullByElementId={liveFullByElementId}
            fixtureId={fixtureId}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
            bench
          />
        </>
      ) : null}
    </article>
  );
}

function BoardSide({
  name,
  short,
  team,
  align,
  scorers,
  elementById,
  teamById,
  fresh,
}) {
  const badge = crest(team);
  const img = badge ? (
    <img className="prem-board__badge" src={badge} alt="" />
  ) : (
    <span className="prem-board__badge" aria-hidden />
  );
  const text = (
    <span className="prem-board__club">
      <span className="prem-board__club-name">{name}</span>
      <span className="prem-board__club-short">{short}</span>
    </span>
  );
  const identity = (
    <div className="prem-board__side-main">
      {align === 'home' ? (
        <>
          {text}
          {img}
        </>
      ) : (
        <>
          {img}
          {text}
        </>
      )}
    </div>
  );
  return (
    <div className={`prem-board__side prem-board__side--${align}`}>
      {identity}
      {scorers?.length ? (
        <ul className="prem-board__scorers" aria-label={`${name} goals`}>
          {scorers.map((group) => {
            const just = group.events.some((ev, i) => fresh?.has(eventKey(ev, i)));
            return (
              <li
                key={group.key}
                className={'prem-board__scorer' + (just ? ' is-just-in' : '')}
              >
                <BallIcon />
                <span className="prem-board__scorer-name">
                  <PersonName
                    person={group.event}
                    elementById={elementById}
                    teamById={teamById}
                  />
                </span>
                <span className="prem-board__mins tabular">{group.marks.join(', ')}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function EventLine({ row, elementById, teamById, fresh }) {
  const minute = row.minuteLabel || '—';
  const just = fresh?.has(row.key);
  const cardName = row.kind === 'red' ? 'Red card' : 'Yellow card';
  let label;
  let who;
  if (row.kind === 'sub') {
    const onName = personText(row.on, elementById);
    const offName = personText(row.off, elementById);
    label = `${minute} substitution${onName ? `, ${onName} on` : ''}${offName ? `, ${offName} off` : ''}`;
    who = (
      <span className="prem-board__ev-who">
        {row.on ? (
          <span className="prem-board__sub">
            <span className="prem-board__arrow prem-board__arrow--on" aria-hidden="true">
              ↑
            </span>
            <PersonName person={row.on} elementById={elementById} teamById={teamById} />
          </span>
        ) : null}
        {row.off ? (
          <span className="prem-board__sub">
            <span className="prem-board__arrow prem-board__arrow--off" aria-hidden="true">
              ↓
            </span>
            <PersonName person={row.off} elementById={elementById} teamById={teamById} />
          </span>
        ) : null}
      </span>
    );
  } else {
    const name = personText(row.event, elementById);
    label = `${minute} ${cardName}${name ? `, ${name}` : ''}`;
    who = (
      <span className="prem-board__ev-who">
        {name ? (
          <PersonName person={row.event} elementById={elementById} teamById={teamById} />
        ) : (
          <span className="prem-board__ev-anon">{cardName}</span>
        )}
      </span>
    );
  }
  return (
    <li className={'prem-board__ev' + (just ? ' is-just-in' : '')} aria-label={label}>
      <span className="prem-board__ev-min tabular">{minute}</span>
      {row.kind === 'sub' ? null : (
        <span
          className={
            'prem-board__card prem-board__card--' + (row.kind === 'red' ? 'red' : 'yellow')
          }
          aria-hidden="true"
        />
      )}
      {who}
    </li>
  );
}

function LineupGrid({
  homePlayers,
  awayPlayers,
  home,
  away,
  elementById,
  teamById,
  ownerByEl,
  liveFullByElementId,
  fixtureId,
  teamLogoMap,
  kitIndexByEntry,
  bench = false,
}) {
  const count = Math.max(homePlayers.length, awayPlayers.length);
  const cell = (player, club, side) => {
    if (!player) return <div className="prem-board__cell prem-board__cell--empty" />;
    const pts = fixtureFplPoints(liveFullByElementId, player.elementId, fixtureId);
    return (
      <div className={'prem-board__cell prem-board__cell--' + side}>
        <PremLineupRow
          player={player}
          club={club}
          ownerByEl={ownerByEl}
          elementById={elementById}
          teamById={teamById}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
          points={pts}
          bench={bench}
        />
      </div>
    );
  };
  return (
    <div className="prem-board__xi" role="list">
      {Array.from({ length: count }, (_, i) => (
        <div className="prem-board__xi-row" key={`${bench ? 'b' : 'xi'}-${i}`} role="listitem">
          {cell(homePlayers[i], home, 'home')}
          {cell(awayPlayers[i], away, 'away')}
        </div>
      ))}
    </div>
  );
}
