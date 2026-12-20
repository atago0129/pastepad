import { lowerBound, type Span } from '../core/text'

export function geometry(mirror: HTMLElement, height: number) {
  const node = mirror.firstChild as Text
  const origin = mirror.getBoundingClientRect()
  const range = document.createRange()
  function rects(start: number, end: number) {
    range.setStart(node, start)
    range.setEnd(node, end)
    return Array.from(range.getClientRects())
  }
  function box(rect: DOMRect) {
    const row = Math.round((rect.top - origin.top + rect.height / 2) / height - .5)
    return { x: rect.left - origin.left, y: Math.max(0, row) * height, width: rect.width }
  }
  function point(i: number) {
    // Include the next character to disambiguate the start of a soft-wrapped line.
    const rect = rects(i, i + 1)[0] ?? rects(i, i)[0]
    if (rect) return box(rect)
    const prev = i && rects(i - 1, i)[0]
    if (!prev) return { x: 0, y: 0, width: 0 }
    const b = box(prev)
    return { ...b, x: b.x + b.width }
  }

  function vertical(offsets: number[], from: number, down: boolean, preferred?: number) {
    const p = point(from)
    const goal = preferred ?? p.x
    const y = p.y + (down ? height : -height)
    let lo = 0, hi = offsets.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      const b = point(offsets[mid])
      if (b.y < y || (b.y === y && b.x < goal)) lo = mid + 1
      else hi = mid
    }
    let best = from, distance = Infinity
    for (const at of offsets.slice(Math.max(0, lo - 1), lo + 1)) {
      const b = point(at)
      const d = Math.abs(b.x - goal)
      if (b.y === y && d < distance) {
        distance = d
        best = at
      }
    }
    return { at: best, goal }
  }

  function highlights({ start, end }: Span) {
    if (start === end) return []
    return rects(start, end).map(box)
  }
  // Limit whitespace measurements to visible rows, including long wrapped lines.
  function visible(offsets: number[], top: number, bottom: number) {
    function first(y: number) {
      let lo = 0, hi = lowerBound(offsets, node.length)
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (point(offsets[mid]).y < y) lo = mid + 1
        else hi = mid
      }
      return offsets[lo] ?? node.length - 1
    }
    return { start: first(top - 2 * height), end: first(bottom + height) }
  }
  return { point, vertical, highlights, visible }
}
