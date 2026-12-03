import { useMemo } from 'react'
import { TeamAvatar } from './TeamAvatar'
import {
  buildLiveTickerModel,
  tickerConceptFromSearch,
} from './liveGwTickerConcepts.js'
import './LiveGwConceptTicker.css'

const CONCEPT_CLASS = {
  1: 'facts',
  2: 'events',
  3: 'mixed',
  4: 'flash',
}

/**
 * Repeat short lists until the loop is wider than a phone, so a two-line
 * gameweek still scrolls instead of sitting still in the viewport.
 * @param {object[]} items
 */
function fillTrack(items) {
  const weight = (list) =>
    list.reduce((n, item) => n + String(item.text || '').length + String(item.kicker || '').length + 8, 0)
  const tag = (list, salt) => list.map((item, i) => ({ ...item, key: `${item.id}-${salt}-${i}` }))
  let out = tag(items, 'a')
  let guard = 0
  while (weight(out) < 110 && guard < 6) {
    guard += 1
    out = out.concat(tag(items, `b${guard}`))
  }
  return out
}

function marqueeSeconds(items) {
  const chars = items.reduce(
    (n, item) => n + String(item.text || '').length + String(item.kicker || '').length + 6,
    0,
  )
  return Math.min(70, Math.max(14, Math.round(chars / 7)))
}

function TickerChunk({ items, suffix, hidden, teamLogoMap, kitIndexByEntry }) {
  return (
    <div className="gw-ticker__chunk" aria-hidden={hidden ? 'true' : undefined}>
      {items.map((item) => {
        const showBadge = item.kind !== 'story' && item.kind !== 'note' && item.entryId != null
        const showKicker = item.kicker && item.kind !== 'story'
        return (
          <span
            key={`${item.key}${suffix}`}
            className={
              'gw-ticker__item gw-ticker__item--' +
              item.kind +
              (item.big ? ' is-big' : '')
            }
          >
            {showBadge ? (
              <span className="gw-ticker__badge">
                <TeamAvatar
                  entryId={item.entryId}
                  name={item.teamName || ''}
                  size="sm"
                  logoMap={teamLogoMap}
                  kitIndexByEntry={kitIndexByEntry}
                />
              </span>
            ) : null}
            {item.emoji ? (
              <span className="gw-ticker__emoji" aria-hidden="true">
                {item.emoji}
              </span>
            ) : null}
            {showKicker ? <span className="gw-ticker__kicker">{item.kicker}</span> : null}
            <span className="gw-ticker__text">{item.text}</span>
            {item.pointsLabel ? (
              <span className="gw-ticker__pts tabular">{item.pointsLabel}</span>
            ) : null}
          </span>
        )
      })}
    </div>
  )
}

/**
 * Four Live Scores banner concepts. Renders nothing unless `?ticker=1..4`.
 * The marquee reuses the old live-score ticker: two identical chunks,
 * translated by half, so the loop has no gap. Reduced motion drops the
 * animation and the duplicate, and leaves a sideways scroll.
 */
export function LiveGwConceptTicker({
  gameweek,
  squads,
  fixtures,
  contributionLiveContext,
  teamLogoMap,
  kitIndexByEntry,
}) {
  const concept =
    typeof window === 'undefined' ? null : tickerConceptFromSearch(window.location.search)

  const model = useMemo(() => {
    if (concept == null) return null
    return buildLiveTickerModel(concept, {
      gameweek,
      squads,
      fixtures,
      contributionLiveContext,
    })
  }, [concept, gameweek, squads, fixtures, contributionLiveContext])

  if (concept == null || !model || model.items.length === 0) return null

  const track = fillTrack(model.items)
  const seconds = marqueeSeconds(track)
  const variant = CONCEPT_CLASS[concept] || 'facts'

  return (
    <div className="gw-ticker-slot" data-ticker={String(concept)}>
      <div
        className={
          'gw-ticker gw-ticker--' +
          variant +
          (model.flashing ? ' gw-ticker--flashing' : '')
        }
        role="region"
        aria-label={`Gameweek ${Number(gameweek)} ${model.label}`}
        style={{ '--gw-ticker-duration': `${seconds}s` }}
      >
        {concept === 4 ? (
          <div className={'gw-ticker__cap' + (model.flashing ? ' gw-ticker__cap--live' : '')}>
            <span className="gw-ticker__cap-dot" aria-hidden="true" />
            {model.flashing ? 'Breaking' : `GW ${Number(gameweek)}`}
          </div>
        ) : null}
        <div className="gw-ticker__viewport">
          <div className="gw-ticker__track">
            <TickerChunk
              items={track}
              suffix=""
              teamLogoMap={teamLogoMap}
              kitIndexByEntry={kitIndexByEntry}
            />
            <TickerChunk
              items={track}
              suffix="-dup"
              hidden
              teamLogoMap={teamLogoMap}
              kitIndexByEntry={kitIndexByEntry}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
