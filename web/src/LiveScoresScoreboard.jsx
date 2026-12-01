import { TeamAvatar } from './TeamAvatar';
import { liveFixtureLead } from './liveScoresDerivations.js';
import { englishOrdinal } from './playerContributionEvents.js';
import {
  lastWordTeamName,
  matchupDouchebagSneakLine,
  matchupHeroDefeatLine,
  matchupMottyLine,
  matchupVillainVictoryLine,
} from './teamNameUtils.js';

/**
 * Temporary FotMob / ESPN scoreboard rows for `?cardStyle=e|f`.
 * E stacks each club (ESPN). F is the horizontal crest-and-score line (FotMob).
 */

function rankLabel(liveRankByEntry, entryId) {
  const n = Number(liveRankByEntry?.[entryId]);
  return Number.isFinite(n) ? englishOrdinal(n) : null;
}

function fixtureState(homeRemaining, awayRemaining) {
  const norm = (n) =>
    n != null && Number.isFinite(Number(n))
      ? Math.max(0, Math.min(11, Math.floor(Number(n))))
      : null;
  const home = norm(homeRemaining);
  const away = norm(awayRemaining);
  const known = [home, away].filter((n) => n != null);
  if (known.length === 0) return { kind: 'none', pct: 0 };
  const left = known.reduce((sum, n) => sum + n, 0);
  const total = known.length * 11;
  if (known.length === 2 && left === 0) return { kind: 'ft', pct: 100 };
  if (left > 0) return { kind: 'live', pct: ((total - left) / total) * 100 };
  return { kind: 'none', pct: 0 };
}

function tauntFor(props) {
  const sneak = matchupDouchebagSneakLine(props);
  if (sneak) return { text: sneak, kind: 'sneak' };
  const motty = matchupMottyLine(props);
  if (motty) return { text: motty, kind: 'motty' };
  const hero = matchupHeroDefeatLine(props);
  if (hero) return { text: hero, kind: 'hero' };
  const villain = matchupVillainVictoryLine(props);
  if (villain) return { text: villain, kind: 'villain' };
  return null;
}

function StatusFlag({ kind }) {
  if (kind === 'live') {
    return <span className="sb__flag sb__flag--live">LIVE</span>;
  }
  if (kind === 'ft') {
    return <span className="sb__flag">FT</span>;
  }
  return <span className="sb__flag sb__flag--empty">–</span>;
}

function ScoreNum({ value, mark }) {
  return (
    <span className={'sb__pts' + (mark ? ' ' + mark : '')}>
      {value == null ? '–' : value}
    </span>
  );
}

function ClubName({ name, shortName, rank, side, mark }) {
  return (
    <span className={'sb__id sb__id--' + side + (mark ? ' ' + mark : '')}>
      <span className="sb__name" title={name}>
        {shortName ? (
          <>
            <span className="sb__name-full">{name}</span>
            <span className="sb__name-short">{shortName}</span>
          </>
        ) : (
          name
        )}
      </span>
      {rank ? <sup className="sb__rank">{rank}</sup> : null}
    </span>
  );
}

function Crest({ entryId, name, teamLogoMap, kitIndexByEntry }) {
  return (
    <TeamAvatar
      entryId={entryId}
      name={name}
      size="sm"
      logoMap={teamLogoMap}
      kitIndexByEntry={kitIndexByEntry}
    />
  );
}

function Taunt({ taunt, rankLine }) {
  if (!taunt && !rankLine) return null;
  return (
    <span className="sb__taunt">
      {rankLine ? <span className="sb__vs">{rankLine}</span> : null}
      {rankLine && taunt ? <span className="sb__dot"> · </span> : null}
      {taunt ? (
        <span className={'sb__taunt-line sb__taunt--' + taunt.kind}>{taunt.text}</span>
      ) : null}
    </span>
  );
}

function LiveMeter({ state }) {
  if (state.kind !== 'live') return null;
  return (
    <span className="sb__meter" aria-hidden="true">
      <span className="sb__meter-fill" style={{ width: `${state.pct}%` }} />
    </span>
  );
}

export function ScoreboardHeader({ gameweek, count }) {
  return (
    <div className="sb__gh">
      <span className="sb__gh-title">Game Week {gameweek}</span>
      <span className="sb__gh-count">{count}</span>
    </div>
  );
}

export function ScoreboardRow({
  variant,
  homeId,
  awayId,
  homeName,
  awayName,
  homeDisplayName,
  awayDisplayName,
  homeLive,
  awayLive,
  homeRemaining,
  awayRemaining,
  liveRankByEntry,
  teamLogoMap,
  kitIndexByEntry,
  homeSneak,
  awaySneak,
  homeMotty,
  awayMotty,
  homeHero,
  awayHero,
  homeVillain,
  awayVillain,
  onClick,
}) {
  const lead = liveFixtureLead(homeLive, awayLive);
  const mark = (side) => {
    if (lead == null || lead === 'tie') return 'is-draw';
    return lead === side ? 'is-win' : 'is-lose';
  };
  const state = fixtureState(homeRemaining, awayRemaining);
  const taunt = tauntFor({
    homeName,
    awayName,
    homeSneak,
    awaySneak,
    homeMotty,
    awayMotty,
    homeHero,
    awayHero,
    homeVillain,
    awayVillain,
  });
  const homeRank = rankLabel(liveRankByEntry, homeId);
  const awayRank = rankLabel(liveRankByEntry, awayId);
  const homeLabel = homeDisplayName || homeName;
  const awayLabel = awayDisplayName || awayName;
  const aria = `${homeName} ${homeLive ?? '–'}, ${awayName} ${awayLive ?? '–'}${
    state.kind === 'ft' ? ', full time' : state.kind === 'live' ? ', live' : ''
  }`;

  if (variant === 'f') {
    return (
      <button type="button" className="sb__row sb__row--line" onClick={onClick} aria-label={aria}>
        <ClubName
          name={homeLabel}
          shortName={lastWordTeamName(homeName)}
          side="home"
          mark={mark('home')}
        />
        <span className="sb__crest">
          <Crest
            entryId={homeId}
            name={homeName}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
          />
        </span>
        <span className="sb__score">
          <span className="sb__score-nums">
            <ScoreNum value={homeLive} mark={mark('home')} />
            <span className="sb__dash" aria-hidden="true">–</span>
            <ScoreNum value={awayLive} mark={mark('away')} />
          </span>
          <StatusFlag kind={state.kind} />
        </span>
        <span className="sb__crest">
          <Crest
            entryId={awayId}
            name={awayName}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
          />
        </span>
        <ClubName
          name={awayLabel}
          shortName={lastWordTeamName(awayName)}
          side="away"
          mark={mark('away')}
        />
        <Taunt
          taunt={taunt}
          rankLine={
            homeRank && awayRank ? `${homeRank} vs ${awayRank}` : homeRank || awayRank
          }
        />
        <LiveMeter state={state} />
      </button>
    );
  }

  return (
    <button type="button" className="sb__row sb__row--stack" onClick={onClick} aria-label={aria}>
      <StatusFlag kind={state.kind} />
      <span className="sb__teams">
        <span className={'sb__line ' + mark('home')}>
          <span className="sb__crest">
            <Crest
              entryId={homeId}
              name={homeName}
              teamLogoMap={teamLogoMap}
              kitIndexByEntry={kitIndexByEntry}
            />
          </span>
          <ClubName name={homeLabel} rank={homeRank} side="home" />
          <ScoreNum value={homeLive} mark={mark('home')} />
        </span>
        <span className={'sb__line ' + mark('away')}>
          <span className="sb__crest">
            <Crest
              entryId={awayId}
              name={awayName}
              teamLogoMap={teamLogoMap}
              kitIndexByEntry={kitIndexByEntry}
            />
          </span>
          <ClubName name={awayLabel} rank={awayRank} side="away" />
          <ScoreNum value={awayLive} mark={mark('away')} />
        </span>
      </span>
      <Taunt taunt={taunt} />
      <LiveMeter state={state} />
    </button>
  );
}
