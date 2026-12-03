import { Fragment, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { TeamAvatar } from './TeamAvatar'
import { TEAM_KITS, TEAM_KIT_COUNT } from './teamKitStyles.js'
import {
  buildBreakingTicker,
  liveTickerHidden,
  tickerStyleFromSearch,
} from './liveGwBanner.js'
import './LiveGwBanner.css'

function subscribeSearch(onChange) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

function readSearch() {
  return window.location.search
}

function subscribeMotion(onChange) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  )
}

function kitFill(entryId, kitIndexByEntry) {
  let idx = 0
  if (entryId != null && kitIndexByEntry && typeof kitIndexByEntry === 'object') {
    const raw = kitIndexByEntry[entryId] ?? kitIndexByEntry[String(entryId)]
    if (Number.isFinite(Number(raw))) idx = Math.floor(Number(raw))
    else idx = Math.abs(Number(entryId)) || 0
  }
  idx = ((idx % TEAM_KIT_COUNT) + TEAM_KIT_COUNT) % TEAM_KIT_COUNT
  const kit = TEAM_KITS[idx]
  return kit?.fill || kit?.a || '#795bfb'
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
    <span
      className={'gw-ticker__item' + (item.big ? ' is-big' : '')}
      style={item.accent ? { '--seg': item.accent } : undefined}
    >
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

function Crawl({ items, style, seconds, teamLogoMap, kitIndexByEntry }) {
  return (
    <div className="gw-ticker__viewport">
      <div className="gw-ticker__track" style={{ '--gw-ticker-duration': `${seconds}s` }}>
        <Chunk items={items} style={style} eager teamLogoMap={teamLogoMap} kitIndexByEntry={kitIndexByEntry} />
        <Chunk
          items={items}
          style={style}
          hidden
          teamLogoMap={teamLogoMap}
          kitIndexByEntry={kitIndexByEntry}
        />
      </div>
    </div>
  )
}

function Chunk({ items, style, hidden, eager, teamLogoMap, kitIndexByEntry }) {
  return (
    <div className="gw-ticker__chunk" aria-hidden={hidden ? 'true' : undefined}>
      {items.map((item, i) => (
        <Fragment key={`${item.key}`}>
          {style === 1 && i > 0 ? <span className="gw-ticker__dot" aria-hidden="true" /> : null}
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

function FlipLine({ items, teamLogoMap, kitIndexByEntry }) {
  const reduce = usePrefersReducedMotion()
  const [index, setIndex] = useState(0)
  useEffect(() => {
    setIndex(0)
  }, [items])
  useEffect(() => {
    if (reduce || items.length < 2) return undefined
    const id = window.setInterval(() => {
      setIndex((n) => (n + 1) % items.length)
    }, 4200)
    return () => window.clearInterval(id)
  }, [reduce, items])
  if (reduce) {
    return (
      <Crawl
        items={items.map((item, i) => ({ ...item, key: `${item.id}-still-${i}` }))}
        style={1}
        seconds={28}
        teamLogoMap={teamLogoMap}
        kitIndexByEntry={kitIndexByEntry}
      />
    )
  }
  const item = items[index] || items[0]
  return (
    <div className="gw-ticker__flip" aria-live="off">
      <div key={item.id} className={'gw-ticker__flip-item' + (item.big ? ' is-big' : '')}>
        <StoryLine item={item} eager teamLogoMap={teamLogoMap} kitIndexByEntry={kitIndexByEntry} />
      </div>
    </div>
  )
}

/**
 * The Live Scores banner. Hidden with `?ticker=0`.
 * `?tickerstyle=1..4` switches the chrome; 1 is the default.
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
  const style = tickerStyleFromSearch(search)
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

  const painted = useMemo(() => {
    return model.items.map((item) => ({
      ...item,
      accent: item.accentEntryId != null ? kitFill(item.accentEntryId, kitIndexByEntry) : '#8e1d36',
    }))
  }, [model.items, kitIndexByEntry])

  if (hidden || painted.length === 0) return null

  const track = style === 4 ? painted : fillTrack(painted)
  const seconds = marqueeSeconds(track)

  return (
    <div className="gw-ticker-slot" data-tickerstyle={String(style)}>
      <div
        className={'gw-ticker gw-ticker--s' + style + (model.flashing ? ' gw-ticker--live' : '')}
        role="region"
        aria-label={`Gameweek ${Number(gameweek)} live`}
        style={{ '--gw-ticker-duration': `${seconds}s` }}
      >
        {style === 4 ? (
          <FlipLine items={painted} teamLogoMap={teamLogoMap} kitIndexByEntry={kitIndexByEntry} />
        ) : (
          <Crawl
            items={track}
            style={style}
            seconds={seconds}
            teamLogoMap={teamLogoMap}
            kitIndexByEntry={kitIndexByEntry}
          />
        )}
      </div>
    </div>
  )
}
