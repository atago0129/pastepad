import { shallowReactive, shallowRef, watch, type ComputedRef } from 'vue'
import type { Note, Snapshot } from '../core/state'

function snapshot({ text, anchor, focus, scroll }: Note): Snapshot {
  return { text, anchor, focus, scroll }
}

export function useHistory(note: ComputedRef<Note>) {
  const histories = shallowReactive(new Map<number, { undo: Snapshot[]; redo: Snapshot[] }>())
  function forNote(id: number) {
    let history = histories.get(id)
    if (!history) {
      history = { undo: shallowReactive<Snapshot[]>([]), redo: shallowReactive<Snapshot[]>([]) }
      histories.set(id, history)
    }
    return history
  }
  const current = shallowRef(forNote(note.value.id))
  watch(note, n => { if (n) current.value = forNote(n.id) }, { flush: 'sync' })

  function edit(change: Partial<Snapshot>, merge = false) {
    const n = note.value
    if (change.text !== undefined && change.text !== n.text) {
      const { undo, redo } = current.value
      if (!merge || !undo.length) undo.push(snapshot(n))
      if (undo.length > 100) undo.shift()
      redo.length = 0
    }
    Object.assign(n, change)
  }
  function travel(redo: boolean) {
    const h = current.value
    const prev = (redo ? h.redo : h.undo).pop()
    if (!prev) return
    const target = redo ? h.undo : h.redo
    target.push(snapshot(note.value))
    Object.assign(note.value, prev)
  }
  return { histories, current, edit, travel }
}
