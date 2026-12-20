import { onUnmounted } from 'vue'

export function useViewport() {
  const viewport = window.visualViewport
  function update() {
    const root = document.documentElement
    const zoom = viewport && viewport.scale > 1.01
    const height = viewport && !zoom ? viewport.height : window.innerHeight
    root.style.setProperty('--height', height + 'px')
    root.style.setProperty('--top', (viewport && !zoom ? viewport.offsetTop : 0) + 'px')
    root.classList.toggle('compact', height < 435)
    root.classList.toggle('short', height < 270)
  }
  update()
  viewport?.addEventListener('resize', update)
  viewport?.addEventListener('scroll', update)
  window.addEventListener('resize', update)
  onUnmounted(() => {
    viewport?.removeEventListener('resize', update)
    viewport?.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
  })
}
