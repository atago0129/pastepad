import { onUnmounted, reactive, ref, watch } from 'vue'
import { decode, initial } from '../core/state'

export function usePersistence() {
  const key = 'pastepad:state'
  const status = ref('保存済み')
  let data = initial()
  try {
    const raw = localStorage.getItem(key)
    if (raw !== null) data = decode(raw)
  } catch {
    status.value = '読込失敗'
  }
  const state = reactive(data)
  let timer: number | undefined
  let resetting = false

  function flush() {
    if (timer === undefined) return
    window.clearTimeout(timer)
    timer = undefined
    try {
      localStorage.setItem(key, JSON.stringify(state))
      status.value = '保存済み'
    } catch {
      status.value = '保存失敗'
    }
  }
  watch(state, () => {
    if (resetting) return
    status.value = '保存中'
    window.clearTimeout(timer)
    timer = window.setTimeout(flush, 200)
  }, { flush: 'sync' })

  function erase() {
    resetting = true
    window.clearTimeout(timer)
    timer = undefined
    Object.assign(state, initial())
    resetting = false
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const name = localStorage.key(i)
        if (name?.startsWith('pastepad:')) localStorage.removeItem(name)
      }
      status.value = '保存済み'
    } catch {
      status.value = '削除失敗'
    }
  }

  function hidden() {
    if (document.hidden) flush()
  }
  document.addEventListener('visibilitychange', hidden)
  window.addEventListener('pagehide', flush)
  onUnmounted(() => {
    document.removeEventListener('visibilitychange', hidden)
    window.removeEventListener('pagehide', flush)
    flush()
  })
  return { state, status, flush, erase }
}
