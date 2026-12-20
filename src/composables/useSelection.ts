import { computed, ref, watch, type ComputedRef } from 'vue'
import type { Note } from '../core/state'
import { blocks, boundaries, lineAt, lowerBound, move, span, step, swap, type Span } from '../core/text'

export type Direction = 'left' | 'right' | 'up' | 'down'
export type Key = Direction | 'wordLeft' | 'wordRight' | 'home' | 'end' | 'start' | 'finish'

export function useSelection(note: ComputedRef<Note>) {
  const extending = ref(false)
  const text = computed(() => note.value.text)
  const offsets = computed(() => boundaries(text.value))
  const wordOffsets = computed(() => boundaries(text.value, true))
  const ranges = computed(() => blocks(text.value))
  const block = computed(() => ranges.value.find(b => b.start <= note.value.focus && note.value.focus <= b.end))
  const line = computed(() => lineAt(text.value, note.value.focus))
  const range = computed(() => span(note.value))
  const stats = computed(() => {
    const { start, end } = range.value
    const index = (i: number) => lowerBound(offsets.value, i)
    return { row: text.value.slice(0, line.value.start).split('\n').length,
      col: index(note.value.focus) - index(line.value.start) + 1,
      length: offsets.value.length - 1, selected: index(end) - index(start) }
  })
  watch(note, () => { extending.value = false })
  function select(s: Span) {
    Object.assign(note.value, { anchor: s.start, focus: s.end })
    extending.value = true
  }
  function navigate(key: Key, vertical: (down: boolean) => number) {
    const n = note.value
    const right = key === 'right' || key === 'wordRight'
    let to: number
    switch (key) {
      case 'start': to = 0; break
      case 'finish': to = n.text.length; break
      case 'home': to = line.value.start; break
      case 'end': to = line.value.end; break
      case 'up': case 'down': to = vertical(key === 'down'); break
      case 'left': case 'right':
        to = !extending.value && n.anchor !== n.focus
          ? right ? range.value.end : range.value.start
          : step(offsets.value, n.focus, right)
        break
      default: to = step(wordOffsets.value, n.focus, right)
    }
    Object.assign(n, move(n, to, extending.value))
  }
  function exchange() {
    Object.assign(note.value, swap(note.value))
    extending.value = true
  }
  return { offsets, extending, ranges, block, line, range, stats, select, navigate, exchange }
}
