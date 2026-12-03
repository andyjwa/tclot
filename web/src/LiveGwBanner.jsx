import { Fragment, useMemo, useState, useSyncExternalStore } from 'react'
import { TeamAvatar } from './TeamAvatar'
import { buildBreakingTicker, liveTickerHidden } from './liveGwBanner.js'
import './LiveGwBanner.css'

function subscribeSearch(onChange) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

function readSearch() {
  return window.location.search
}

function fillTrack(items) {
  const weight = (list) =>
    list.reduce((n, item) => n + String(item.text || '').length + 8, 0)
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
  const chars = items.reduce((n, item) => n + String(item.text || '').length + 6, 0)
  return Math.min(70, Math.max(16, Math.round(chars / 6)))
}

function PlBadge({ part, eager }) {
  const [failed, setFailed] = useState(false)
  if (!part.src || failed) {
    if (!part.label) return null
    return (
      <span className="gw-ticker__pl gw-ticker__pl--fallback" aria-hidden="true">
        {String(part.label).slice(0, 3)}
      </span>
    )
  }
  return (
    <img
      className="gw-ticker__pl"
      src={part.src}
      alt=""
      width="16"
      height="16"
      decoding="async"
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority="low"
      onError={() => setFailed(true)}
    />
  )
}

function StoryLine({ item, teamLogoMap, kitIndexByEntry, eager }) {
  return (
    <span className={'gw-ticker__item' + (item.big ? ' is-big' : '')}>
      {item.parts.map((part, i) => {
        if (part.t === 'pl') {
          return (
            <span className="gw-ticker__mark" key={i}>
              <PlBadge part={part} eager={eager} />
            </span>
          )
        }
        if (part.t === 'tclot') {
          return (
            <span className="gw-ticker__mark" key={i}>
              <TeamAvatar
                entryId={part.entryId}
                name={part.name || ''}
                size="sm"
                logoMap={teamLogoMap}
                kitIndexByEntry={kitIndexByEntry}
                loading={eager ? 'eager' : 'lazy'}
              />
            </span>
          )
        }
        if (part.t === 'name') {
          return (
            <span className="gw-ticker__name" key={i}>
              {part.v}
            </span>
          )
        }
        return (
          <span className="gw-ticker__text" key={i}>
            {part.v}
          </span>
        )
      })}
    </span>
  )
}

function Crawl({ items, seconds, teamLogoMap, kitIndexByEntry }) {
  return (
    <div className="gw-ticker__viewport">
      <div className="gw-ticker__track" style={{ '--gw-ticker-duration': `${seconds}s` }}>
        <Chunk items={items} eager teamLogoMap={teamLogoMap} kitIndexByEntry={kitIndexByEntry} />
        <Chunk items={items} hidden teamLogoMap={teamLogoMap} kitIndexByEntry={kitIndexByEntry} />
      </div>
    </div>
  )
}

function Chunk({ items, hidden, eager, teamLogoMap, kitIndexByEntry }) {
  return (
    <div className="gw-ticker__chunk" aria-hidden={hidden ? 'true' : undefined}>
      {items.map((item, i) => (
        <Fragment key={`${item.key}`}>
          {i > 0 ? <span className="gw-ticker__dot" aria-hidden="true" /> : null}
          <StoryLine
            item={item}
            eager={eager}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
          />
        </Fragment>
      ))}
    </div>
  )
}

/**
 * The Live Scores banner. Hidden with `?ticker=0`.
 */
export function LiveGwBanner({
  gameweek,
  squads,
  fixtures,
  contributionLiveContext,
  teamLogoMap,
  kitIndexByEntry,
}) {
  const search = useSyncExternalStore(subscribeSearch, readSearch, () => '')
  const hidden = liveTickerHidden(search)
  const model = useMemo(
    () =>
      buildBreakingTicker({
        gameweek,
        squads,
        fixtures,
        contributionLiveContext,
      }),
    [gameweek, squads, fixtures, contributionLiveContext],
  )

  if (hidden || model.items.length === 0) return null

  const track = fillTrack(model.items)
  const seconds = marqueeSeconds(track)

  return (
    <div className="gw-ticker-slot">
      <div
        className={'gw-ticker' + (model.flashing ? ' gw-ticker--live' : '')}
        role="region"
        aria-label={`Gameweek ${Number(gameweek)} live`}
        style={{ '--gw-ticker-duration': `${seconds}s` }}
      >
        <Crawl
          items={track}
          seconds={seconds}
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
        />
      </div>
    </div>
  )
}
