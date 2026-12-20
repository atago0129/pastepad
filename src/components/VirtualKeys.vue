<script setup lang="ts">
import { onUnmounted } from 'vue'
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, ClipboardCopy, ClipboardPaste, Scissors, ArrowLeftRight, Check } from '@lucide/vue'
import type { Direction, Key } from '../composables/useSelection'
defineProps<{ extending: boolean; backward: boolean; selected: boolean; copy: boolean }>()
const emit = defineEmits<{ move: [key: Key]; swap: []; extend: []; copy: []; cut: []; paste: [] }>()
const arrows = [
  ['up','上',ArrowUp,3,1], ['left','左',ArrowLeft,2,2],
  ['right','右',ArrowRight,4,2], ['down','下',ArrowDown,3,3],
] as const
let timer: number | undefined
function stop() {
  window.clearTimeout(timer)
  timer = undefined
}
function start(e: PointerEvent, key: Direction) {
  if (!e.isPrimary || e.button !== 0) return
  e.preventDefault()
  stop()
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)
  emit('move', key)
  let delay = 160
  function repeat() {
    emit('move', key)
    delay = Math.max(40, delay * .86)
    timer = window.setTimeout(repeat, delay)
  }
  timer = window.setTimeout(repeat, 380)
}
const events = ['pointerup', 'pointercancel', 'blur', 'pagehide']
events.forEach(name => window.addEventListener(name, stop))
document.addEventListener('visibilitychange', stop)
onUnmounted(() => {
  stop()
  events.forEach(name => window.removeEventListener(name, stop))
  document.removeEventListener('visibilitychange', stop)
})
</script>

<template>
  <section aria-label="バーチャルキー操作" class="pad" @contextmenu.prevent @mousedown.prevent>
    <div class="pad-grid">
      <button style="grid-area:1/1" @click="emit('move','start')">文頭</button>
      <button style="grid-area:1/5" @click="emit('move','finish')">文末</button>
      <button style="grid-area:2/1" @click="emit('move','home')">Home</button>
      <button style="grid-area:2/5" @click="emit('move','end')">End</button>
      <button style="grid-area:3/1" aria-label="単語左" @click="emit('move','wordLeft')">‹ 単語</button>
      <button style="grid-area:3/5" aria-label="単語右" @click="emit('move','wordRight')">単語 ›</button>
      <button v-for="[key,label,icon,x,y] in arrows" :key="key" :aria-label="label" class="arrow"
        :style="{ gridColumn: x, gridRow: y }" @pointerdown="start($event,key)"
        @lostpointercapture="stop" @click="!$event.detail && emit('move',key)"><component :is="icon" /></button>
      <button style="grid-area:2/3" :aria-pressed="extending" @click="emit('extend')">
        <Check v-if="extending" :size="13" />選択</button>
      <small v-if="selected" style="grid-area:1/2">{{ backward ? '先頭側' : '末尾側' }}</small>
      <button style="grid-area:1/4" aria-label="調整端の切替" :disabled="!selected" @click="emit('swap')"><ArrowLeftRight /></button>
    </div>
    <div class="clipboard">
      <button :disabled="!selected" @click="emit('cut')"><Scissors />切り取り</button>
      <button class="primary" :disabled="!copy" @click="emit('copy')"><ClipboardCopy />コピー</button>
      <button @click="emit('paste')"><ClipboardPaste />ペースト</button>
    </div>
  </section>
</template>

<style scoped>
.pad { display: grid; padding: 8px; gap: 7px; -webkit-touch-callout: none }
.pad-grid, .clipboard { display: grid; grid-template-columns: repeat(5,1fr); gap: 6px }
.clipboard { grid-template-columns: repeat(3,1fr) }
button { background: var(--paper); box-shadow: 0 1px 1px #0002; color: var(--ink); font-size: 13px; gap: 3px; padding: 0 2px }
small { color: var(--muted); place-self: center; font-size: 12px }
.arrow { color: var(--accent); touch-action: none }
.clipboard svg { width: 18px }
@media (min-width: 500px) and (max-height: 520px) {
  .pad { grid-template-columns: 3fr 1fr; padding-block: 4px }
  .clipboard { grid-template-columns: 1fr }
  .clipboard, .pad-grid { gap: 4px }
}
</style>
