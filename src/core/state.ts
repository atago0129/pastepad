import { caret, type Selection } from './text'

export interface Snapshot extends Selection { text: string; scroll: number }
export interface Note extends Snapshot { name: string; id: number }
export interface Snippet { name: string; text: string }
export interface State {
  version: 1
  notes: Note[]
  active: number
  settings: { size: number; mono: boolean; spaces: boolean }
  copies: string[]
  snippets: Snippet[]
}

export function blank(id: number): Note {
  return { id, name: 'メモ ' + id, text: '', scroll: 0, ...caret(0) }
}

export function initial(): State {
  return { version: 1, notes: [blank(1)], active: 1, settings: { size: 17, mono: false, spaces: false },
    copies: [], snippets: [] }
}

export function decode(raw: string): State {
  const data: State = JSON.parse(raw)
  const named = (n: Snippet) => typeof n.name === 'string' && !!n.name.trim()
    && typeof n.text === 'string' && !n.text.includes('\r')
  if (data.version !== 1 || !Array.isArray(data.notes) ||
    !data.notes.every(n => named(n) && Number.isSafeInteger(n.id) && n.id > 0 &&
      Number.isFinite(n.scroll) && n.scroll >= 0 &&
      [n.anchor, n.focus].every(i => Number.isInteger(i) && i >= 0 && i <= n.text.length)) ||
    new Set(data.notes.map(n => n.id)).size !== data.notes.length ||
    !data.notes.some(n => n.id === data.active) ||
    !Array.isArray(data.snippets) || !data.snippets.every(named) ||
    !Array.isArray(data.copies) || !data.copies.every(t => typeof t === 'string') ||
    data.copies.length > 20 || typeof data.settings.mono !== 'boolean' ||
    typeof data.settings.spaces !== 'boolean' || !Number.isInteger(data.settings.size) ||
    data.settings.size < 16 || data.settings.size > 28) throw new Error('Invalid saved data')
  return data
}

export function remember(copies: string[], text: string) {
  return [text, ...copies.filter(t => t !== text)].slice(0, 20)
}
