import { useMemo, useState } from 'react'
import { TeamAvatar } from './TeamAvatar'
import {
  buildFixtureScheduleMatrix,
  luckCellSentence,
} from './fixtureScheduleMatrix'
import { firstWord } from './teamNameUtils.js'

/** Format the delta cell: blank for diagonal. League points, so integers. */
function deltaCellLabel(delta, blank) {
  if (blank || delta == null) return '—'
  if (delta > 0) return `+${delta}`
  return String(delta)
}

/** Map abs(delta) to a stepped tone. Unit is league points (3 for a win). */
function tonePlus(absDelta) {
  if (absDelta >= 7) return 'better-4'
  if (absDelta >= 5) return 'better-3'
  if (absDelta >= 3) return 'better-2'
  return 'better-1'
}
function toneMinus(absDelta) {
  if (absDelta >= 7) return 'worse-4'
  if (absDelta >= 5) return 'worse-3'
  if (absDelta >= 3) return 'worse-2'
  return 'worse-1'
}

function shortTeamName(name) {
  return firstWord(name) || name
}

/**
 * Schedule luck matrix — Standings tab → Stats sub-tab.
 *
 * Each row keeps that team's weekly scores and replays them on another
 * team's fixtures. Cell = actual league points minus points on that
 * column's list. A win is 3. Plus / green = the real draw paid more.
 *
 * @param {object} props
 * @param {object[]} props.matches
 * @param {object[]} props.leagueEntries
 * @param {{ league_entry?: number, rank?: number }[]} props.tableRows
 * @param {Record<string, string>} props.teamLogoMap
 * @param {Record<number, number>} props.kitIndexByEntry
 * @param {boolean} [props.embedded] When true, render without outer tile chrome — used inside
 *   the Stats sub-tab where the parent section already provides padding/eyebrow.
 */
export function FixtureScheduleMatrix({
  matches = [],
  leagueEntries = [],
  tableRows = [],
  teamLogoMap = {},
  kitIndexByEntry = {},
  embedded = false,
}) {
  const [picked, setPicked] = useState(null)
  const model = useMemo(
    () => buildFixtureScheduleMatrix(matches, leagueEntries, tableRows),
    [matches, leagueEntries, tableRows],
  )

  if (!model) return null

  const { orderedIds, idToName, matrix } = model

  let pickedCopy = null
  if (
    picked &&
    picked.i >= 0 &&
    picked.i < orderedIds.length &&
    picked.j >= 0 &&
    picked.j < orderedIds.length
  ) {
    const rowId = orderedIds[picked.i]
    const colId = orderedIds[picked.j]
    const own = matrix[picked.i][picked.i]
    const colQ = matrix[picked.i][picked.j]
    const diagonal = picked.i === picked.j
    const missing = own == null || colQ == null
    const delta = diagonal || missing ? null : own - colQ
    pickedCopy = luckCellSentence({
      rowName: shortTeamName(idToName[rowId] ?? `Team ${rowId}`),
      colName: shortTeamName(idToName[colId] ?? `Team ${colId}`),
      delta,
      diagonal,
      missing,
    })
  }

  const body = (
    <>
      <p
        className={
          embedded
            ? 'standings-stats-hint'
            : 'tile-hint muted tile-hint--tight'
        }
      >
        Each row plays that team's scores on another team's fixtures.
        +9 means the real draw paid 9 more points.
      </p>
      <div className="fixture-schedule-matrix__guide">
        <span>Rows: scores</span>
        <span>Columns: fixtures</span>
        <span className="fixture-schedule-matrix__key">
          <span
            className="fixture-schedule-matrix__swatch fixture-schedule-matrix__swatch--up"
            aria-hidden
          />
          kinder
          <span
            className="fixture-schedule-matrix__swatch fixture-schedule-matrix__swatch--down"
            aria-hidden
          />
          harsher
        </span>
      </div>
      <div className="table-scroll table-scroll--win-margin">
        <table className="fixture-schedule-matrix fixture-schedule-matrix--delta">
          <thead>
            <tr>
              <th
                scope="col"
                className="fixture-schedule-matrix__corner"
                aria-label="Scores (rows) vs fixtures (columns)"
              />
              {orderedIds.map((id) => {
                const name = idToName[id] ?? `Team ${id}`
                return (
                  <th
                    key={id}
                    scope="col"
                    className="fixture-schedule-matrix__col-head fixture-schedule-matrix__col-head--crest"
                    title={`${name} fixtures`}
                  >
                    <span className="fixture-schedule-matrix__crest">
                      <TeamAvatar
                        entryId={id}
                        name={name}
                        size="sm"
                        logoMap={teamLogoMap}
                        kitIndexByEntry={kitIndexByEntry}
                      />
                    </span>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {orderedIds.map((rowId, i) => {
              const own = matrix[i][i]
              const teamName = idToName[rowId] ?? `Team ${rowId}`
              return (
                <tr key={rowId}>
                  <th
                    scope="row"
                    className="fixture-schedule-matrix__team"
                    title={`${teamName} scores`}
                  >
                    <span className="fixture-schedule-matrix__team-inner">
                      <TeamAvatar
                        entryId={rowId}
                        name={teamName}
                        size="sm"
                        logoMap={teamLogoMap}
                        kitIndexByEntry={kitIndexByEntry}
                      />
                      <span
                        className="fixture-schedule-matrix__name"
                        title={teamName}
                      >
                        {teamName}
                      </span>
                    </span>
                  </th>
                  {orderedIds.map((colId, j) => {
                    const diagonal = i === j
                    const colQ = matrix[i][j]
                    const missing = own == null || colQ == null
                    const delta = diagonal || missing ? null : own - colQ
                    const abs = delta == null ? 0 : Math.abs(delta)
                    let tone = 'fixture-schedule-matrix__cell--same'
                    if (diagonal) {
                      tone = 'fixture-schedule-matrix__cell--diagonal'
                    } else if (delta > 0) {
                      tone = `fixture-schedule-matrix__cell--${tonePlus(abs)}`
                    } else if (delta < 0) {
                      tone = `fixture-schedule-matrix__cell--${toneMinus(abs)}`
                    }
                    const colTitle = idToName[colId] ?? String(colId)
                    const sentence = luckCellSentence({
                      rowName: shortTeamName(teamName),
                      colName: shortTeamName(colTitle),
                      delta,
                      diagonal,
                      missing,
                    })
                    const selected = picked?.i === i && picked?.j === j
                    return (
                      <td
                        key={`${rowId}-${colId}`}
                        className={`fixture-schedule-matrix__cell tabular ${tone}${
                          selected ? ' fixture-schedule-matrix__cell--picked' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className="fixture-schedule-matrix__cell-btn"
                          title={sentence}
                          aria-label={sentence}
                          aria-pressed={selected}
                          onClick={() =>
                            setPicked((prev) =>
                              prev?.i === i && prev?.j === j ? null : { i, j },
                            )
                          }
                        >
                          {deltaCellLabel(delta, diagonal || missing)}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {pickedCopy ? (
        <p className="fixture-schedule-matrix__readout" aria-live="polite">
          {pickedCopy}
        </p>
      ) : null}
    </>
  )

  if (embedded) {
    return (
      <div className="standings-stats-luck">
        <h3 className="standings-stats-eyebrow">Schedule luck matrix</h3>
        {body}
      </div>
    )
  }

  return (
    <section
      className="tile tile--compact"
      aria-labelledby="fixture-schedule-matrix-heading"
    >
      <div className="tile-head-row tile-head-row--tight">
        <h2 id="fixture-schedule-matrix-heading" className="tile-title tile-title--sm">
          Schedule luck matrix
        </h2>
      </div>
      {body}
    </section>
  )
}
