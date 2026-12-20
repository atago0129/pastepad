import { computed, watch } from 'vue'
import { blank } from '../core/state'
import { useHistory } from './useHistory'
import { usePersistence } from './usePersistence'

export function useTabs() {
  const { state, status, flush, erase } = usePersistence()
  const index = computed(() => state.notes.findIndex(n => n.id === state.active))
  const note = computed(() => state.notes[index.value])
  const { histories, current, edit, travel } = useHistory(note)
  // Invalidate pending clipboard edits even after switching away and back.
  let revision = 0
  watch(() => [note.value, note.value?.text, note.value?.anchor, note.value?.focus],
    () => revision++, { flush: 'sync' })

  function activate(id: number) {
    state.active = id
    flush()
  }
  function add() {
    const next = blank(Math.max(...state.notes.map(n => n.id)) + 1)
    state.notes.push(next)
    activate(next.id)
  }
  function reorder(direction: number) {
    const to = index.value + direction
    if (!state.notes[to]) return
    const notes = state.notes.slice()
    notes.splice(to, 0, ...notes.splice(index.value, 1))
    state.notes = notes
  }
  function remove() {
    const i = index.value
    if (note.value.text && !confirm('このメモと編集履歴を削除しますか？')) return false
    histories.delete(state.active)
    if (state.notes.length === 1) {
      state.notes = [blank(1)]
      state.active = 1
    } else {
      state.active = state.notes[i + 1]?.id ?? state.notes[i - 1].id
      state.notes.splice(i, 1)
    }
    flush()
    return true
  }
  function reset() {
    histories.clear()
    erase()
  }
  return { state, status, note, current, index, edit, travel, activate, add, reorder, remove, reset,
    revision: () => revision, invalidate: () => revision++ }
}
