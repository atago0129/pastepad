import { ref, onUnmounted } from 'vue'
import { count, span } from '../core/text'
import { remember } from '../core/state'
import type { useTabs } from './useTabs'

export function useClipboard(tabs: ReturnType<typeof useTabs>, insert: (value: string) => void) {
  const toast = ref('')
  let timer: number | undefined
  let generation = 0
  function clear() {
    generation++
    window.clearTimeout(timer)
    toast.value = ''
  }
  onUnmounted(clear)
  function notify(message: string, success = false) {
    window.clearTimeout(timer)
    toast.value = message
    timer = window.setTimeout(() => { toast.value = '' }, success ? 1500 : 4500)
    if (success) navigator.vibrate?.(12)
  }
  async function perform(action: 'コピー' | '切り取り' | 'ペースト', value?: string) {
    const n = tabs.note.value
    const range = span(n)
    const stamp = tabs.revision()
    const session = generation
    const paste = action === 'ペースト'
    let text = action === '切り取り' ? n.text.slice(range.start, range.end) : value
    if (!paste && !text) return
    const fallback = '本文を長押しし、標準メニューをお使いください。'
    try {
      if (!(paste ? navigator.clipboard?.readText : navigator.clipboard?.writeText)) {
        notify(action + '非対応。' + fallback)
        return
      }
      if (paste) text = (await navigator.clipboard.readText()).replace(/\r\n?/g, '\n')
      else await navigator.clipboard.writeText(text!)
    } catch (error) {
      const reason = error instanceof DOMException && error.name === 'AbortError' ? 'キャンセル' : '許可されないか、利用できません'
      if (session === generation) notify(action + '失敗（' + reason + '）。' + fallback)
      return
    }
    if (session !== generation) return
    if (!text) return notify('クリップボードにテキストがありません。')
    if (!paste) tabs.state.copies = remember(tabs.state.copies, text)
    if (action !== 'コピー') {
      if (stamp !== tabs.revision()) {
        notify('メモまたは選択が変わったため、' + (paste ? '挿入' : '削除') + 'を中止しました。')
        return
      }
      insert(paste ? text : '')
    }
    notify(count(text) + '文字を' + action + 'しました', true)
  }
  return { toast, perform, clear, notify }
}
