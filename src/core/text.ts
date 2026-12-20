export interface Selection { anchor: number; focus: number }
export interface Span { start: number; end: number }
export const caret = (at: number): Selection => ({ anchor: at, focus: at })
export const span = ({ anchor, focus }: Selection): Span => ({
  start: Math.min(anchor, focus), end: Math.max(anchor, focus),
})
export const swap = ({ anchor, focus }: Selection): Selection => ({ anchor: focus, focus: anchor })
export function move(s: Selection, to: number, extend: boolean): Selection {
  return { anchor: extend ? s.anchor : to, focus: to }
}

export function lineAt(text: string, at: number): Span {
  const end = text.indexOf('\n', at)
  return { start: at ? text.lastIndexOf('\n', at - 1) + 1 : 0, end: end < 0 ? text.length : end }
}

export function blocks(text: string): Span[] {
  const result: Span[] = []
  let current: Span | undefined
  let offset = 0
  for (const line of text.split('\n')) {
    if (/^[ \t　]*$/.test(line)) current = undefined
    else if (current) current.end = offset + line.length
    else {
      current = { start: offset, end: offset + line.length }
      result.push(current)
    }
    offset += line.length + 1
  }
  return result
}

const graphemes = new Intl.Segmenter('ja', { granularity: 'grapheme' })
const words = new Intl.Segmenter('ja', { granularity: 'word' })
export function boundaries(text: string, byWord = false) {
  const offsets = [0]
  for (const part of (byWord ? words : graphemes).segment(text)) {
    if (part.index && (!byWord || part.isWordLike)) offsets.push(part.index)
  }
  if (text.length) offsets.push(text.length)
  return offsets
}
export const count = (text: string) => boundaries(text).length - 1

export function lowerBound(list: number[], at: number) {
  let lo = 0, hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (list[mid] < at) lo = mid + 1
    else hi = mid
  }
  return lo
}

export function step(list: number[], at: number, right: boolean) {
  const i = lowerBound(list, at + (right ? 1 : 0))
  return list[Math.max(0, Math.min(list.length - 1, right ? i : i - 1))]
}

export function replace(text: string, range: Span, value: string) {
  const insert = value.replace(/\r\n?/g, '\n')
  return { text: text.slice(0, range.start) + insert + text.slice(range.end),
    ...caret(range.start + insert.length) }
}

export function matches(text: string, query: string) {
  const hits: Span[] = []
  if (query) {
    let i = text.indexOf(query)
    while (i !== -1) {
      hits.push({ start: i, end: i + query.length })
      i = text.indexOf(query, i + query.length)
    }
  }
  return hits
}

export function replaceAll(text: string, query: string, value: string) {
  return query ? text.split(query).join(value) : text
}
