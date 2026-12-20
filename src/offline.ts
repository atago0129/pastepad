import { ref } from 'vue'

export const offlineStatus = ref('')

export async function registerOffline() {
  const unavailable = 'この環境ではオフライン利用の準備ができませんでした。'
  if (!('serviceWorker' in navigator)) {
    offlineStatus.value = unavailable
    return
  }
  offlineStatus.value = 'オフライン利用の準備中です。'
  try {
    const base = import.meta.env.BASE_URL
    const registration = await navigator.serviceWorker.register(base + 'sw.js', {
      scope: base, updateViaCache: 'none',
    })
    function checkState() {
      if (registration.waiting && registration.active) {
        offlineStatus.value = '更新があります。保存を確認し、開いているpastepadをすべて閉じてから開き直してください。'
      } else if (registration.active) {
        offlineStatus.value = 'オフラインで利用できます。'
      } else if (!registration.installing && !registration.waiting) {
        offlineStatus.value = unavailable
      }
    }
    function watchInstall() {
      registration.installing?.addEventListener('statechange', checkState)
      checkState()
    }
    registration.addEventListener('updatefound', watchInstall)
    watchInstall()
    await navigator.serviceWorker.ready
    checkState()
  } catch {
    // Storage restrictions must never prevent the editor from starting.
    offlineStatus.value = unavailable
  }
}
