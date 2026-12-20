<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch, nextTick } from 'vue'
import { Copy, TextSelect } from '@lucide/vue'
import { geometry } from '../composables/geometry'
import type { Note, Snapshot, State } from '../core/state'
import { span, type Selection, type Span } from '../core/text'

const props = defineProps<{
  note: Note; settings: State['settings']; blocks: Span[]; offsets: number[]; keys: boolean
}>()
const emit = defineEmits<{
  input: [change: Snapshot, merge: boolean]; selection: [s: Selection]; scroll: [value: number]
  select: [range: Span]; copy: [range: Span]; travel: [redo: boolean]; typing: []
  composing: [active: boolean]
}>()
const field = ref<HTMLTextAreaElement>()
const mirror = ref<HTMLDivElement>()
const focused = defineModel<boolean>('focused', { required: true })
const composing = ref(false)
const lineHeight = computed(() => Math.round(props.settings.size * 1.65))
const size = ref(0)
const layout = computed(() => {
  // Re-measure cached geometry after reflow or a change of text.
  void size.value
  if (!mirror.value) return
  const text = props.note.text + '\u200b'
  if (mirror.value.textContent !== text) mirror.value.textContent = text
  return geometry(mirror.value, lineHeight.value)
})
const guides = computed(() => {
  const g = layout.value
  if (!g) return []
  return props.blocks.map((block, i) => {
    const top = g.point(block.start).y
    const height = g.point(block.end).y - top + lineHeight.value
    return { top, height, block, i }
  })
})
const visibleGuides = computed(() => {
  const scroll = props.note.scroll
  void size.value
  return guides.value.filter(g => g.top + g.height >= scroll - 32 &&
    g.top < scroll + (field.value?.clientHeight ?? 0))
})
const marks = computed(() => {
  const g = layout.value
  if (!props.settings.spaces || !g || !field.value) return []
  const symbols: Record<string, string> = { ' ': '·', '　': '□', '\t': '→', '\n': '↵' }
  const { start, end } = g.visible(props.offsets, props.note.scroll, props.note.scroll + field.value.clientHeight)
  const result = []
  for (const m of props.note.text.slice(start, end).matchAll(/[ 　\t\n]/g)) {
    result.push({ ...g.point(start + m.index), symbol: symbols[m[0]] })
  }
  return result
})
const cursor = computed(() => layout.value?.point(props.note.focus))
const highlights = computed(() => layout.value?.highlights(span(props.note)) ?? [])
let preferred: number | undefined
let syncedNote: Note | undefined
function vertical(down: boolean) {
  const result = layout.value!.vertical(props.offsets, props.note.focus, down, preferred)
  preferred = result.goal
  return result.at
}
function resetColumn() { preferred = undefined }

function read() {
  const el = field.value!
  const start = el.selectionStart, end = el.selectionEnd
  return el.selectionDirection === 'backward' ? { anchor: end, focus: start } : { anchor: start, focus: end }
}
function readSelection() {
  const el = field.value
  if (!el || composing.value || document.activeElement !== el || el.value !== props.note.text) return
  const s = read()
  if (s.anchor !== props.note.anchor || s.focus !== props.note.focus) {
    resetColumn()
    // Native selectionchange can precede scroll in the same frame.
    scroll()
    emit('selection', s)
  }
}
function scroll() {
  if (field.value && !composing.value) emit('scroll', Math.max(0, field.value.scrollTop))
}

let mergeCommit = false
let commitTimer: number
function input() {
  cancelKeyboardFit()
  if (composing.value) return
  const el = field.value!
  resetColumn()
  emit('input', { text: el.value, ...read(), scroll: el.scrollTop }, mergeCommit)
  mergeCommit = false
}
function composition(active: boolean) {
  composing.value = active
  emit('composing', active)
  if (active) {
    cancelKeyboardFit()
    mergeCommit = false
    return
  }
  const changed = field.value!.value !== props.note.text
  input()
  // Some IMEs send a final input immediately after compositionend.
  mergeCommit = changed
  window.clearTimeout(commitTimer)
  commitTimer = window.setTimeout(() => { mergeCommit = false }, 0)
}
function beforeInput(event: InputEvent) {
  if (composing.value || !event.cancelable) return
  if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
    event.preventDefault()
    emit('travel', event.inputType === 'historyRedo')
  } else readSelection()
}
function key(event: KeyboardEvent) {
  if (!composing.value && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    emit('travel', event.shiftKey)
  }
}
function sync() {
  const el = field.value
  if (!el || composing.value) return
  const n = props.note
  const restore = syncedNote !== n || el.value !== n.text
  syncedNote = n
  if (el.value !== n.text) el.value = n.text
  const s = read()
  const moved = s.anchor !== n.anchor || s.focus !== n.focus
  if (moved) {
    const { start, end } = span(n)
    el.setSelectionRange(start, end, n.anchor > n.focus ? 'backward' : 'forward')
  }
  if ((restore || moved) && Math.abs(el.scrollTop - n.scroll) > 0.5) el.scrollTop = n.scroll
}
function reveal() {
  nextTick(() => {
    const el = field.value, p = cursor.value
    if (!el || !p || composing.value) return
    const h = lineHeight.value
    if (p.y < el.scrollTop) el.scrollTop = p.y
    else if (p.y + h + 28 > el.scrollTop + el.clientHeight)
      el.scrollTop = p.y + h + 28 - el.clientHeight
    scroll()
  })
}
function dismiss() {
  readSelection()
  field.value?.blur()
  nextTick(sync)
}

// A keyboard opening can span several viewport resizes. Only the first
// transition after focus may scroll the editor, and user interaction wins.
let opening: { height: number; width: number; expires: number } | undefined
let fitTimer: number
function cancelKeyboardFit() {
  opening = undefined
  window.clearTimeout(fitTimer)
}
function startTyping() {
  focused.value = true
  emit('typing')
  opening = {
    height: window.visualViewport?.height ?? window.innerHeight,
    width: window.innerWidth,
    // Focus alone (e.g. with a hardware keyboard) must not arm later resizes.
    expires: performance.now() + 1000,
  }
}
function scheduleKeyboardFit() {
  if (!opening) return
  if (window.innerWidth !== opening.width || performance.now() > opening.expires) {
    cancelKeyboardFit()
    return
  }
  window.clearTimeout(fitTimer)
  // Ignore small changes such as Safari's toolbar expanding.
  const height = window.visualViewport?.height ?? window.innerHeight
  if (opening.height - height < 80) return
  fitTimer = window.setTimeout(fitKeyboardLine, 120)
}
function fitKeyboardLine() {
  cancelKeyboardFit()
  const el = field.value
  if (!el || document.activeElement !== el || composing.value || el.value !== props.note.text) return
  // A tap can move the native caret before selectionchange reaches Vue.
  const point = layout.value?.point(read().focus)
  if (!point || !mirror.value) return
  // The mirror's text starts below the same top padding as the textarea.
  const bottom = mirror.value.offsetTop + point.y + lineHeight.value
  if (bottom > el.scrollTop + el.clientHeight) {
    el.scrollTop = bottom - el.clientHeight
    scroll()
  }
}
function showKeyboard() {
  if (composing.value) return
  // Keep focus inside the user's tap handler so iOS can open its keyboard.
  field.value?.focus({ preventScroll: true })
  sync()
}
defineExpose({ dismiss, showKeyboard, vertical, resetColumn, reveal, sync })
watch(() => [props.note, props.note.text, props.note.anchor, props.note.focus], sync, { flush: 'post' })
watch(() => props.note, resetColumn)
watch(() => [props.settings.size, props.settings.mono], () => size.value++, { flush: 'post' })
let observer: ResizeObserver
onMounted(() => {
  sync()
  observer = new ResizeObserver(() => {
    size.value++
    resetColumn()
    if (props.keys) reveal()
    else scheduleKeyboardFit()
  })
  observer.observe(field.value!)
  document.addEventListener('selectionchange', readSelection)
  window.addEventListener('pageshow', sync)
})
onUnmounted(() => {
  cancelKeyboardFit()
  observer.disconnect()
  document.removeEventListener('selectionchange', readSelection)
  window.removeEventListener('pageshow', sync)
  window.clearTimeout(commitTimer)
})
</script>

<template>
  <main class="editor" :class="{ mono: settings.mono }"
    :style="{ '--font': settings.size+'px', '--line': lineHeight+'px' }">
    <div class="measure paper" aria-hidden="true"><div ref="mirror" /></div>
    <textarea ref="field" class="paper" aria-label="メモ本文" placeholder="ここに入力"
      autocapitalize="off" autocorrect="off" autocomplete="off" :spellcheck="false"
      @focus="startTyping" @blur="focused = false; cancelKeyboardFit()"
      @touchmove.passive="cancelKeyboardFit" @wheel.passive="cancelKeyboardFit"
      @compositionstart="composition(true)" @compositionend="composition(false)"
      @input="input" @beforeinput="beforeInput" @keydown="key" @scroll="scroll"
      @select="readSelection" @selectionchange="readSelection" @keyup="readSelection" @click="readSelection" />
    <div v-if="!composing" class="overlay" :style="{ transform: 'translateY(' + (14 - note.scroll) + 'px)' }">
      <template v-if="!focused">
        <span v-for="(r, i) in highlights" :key="i" class="highlight" aria-hidden="true"
          :style="{ left: r.x+'px', top: r.y+'px', width: Math.max(4,r.width)+'px' }" />
        <span v-if="cursor && (keys || note.anchor !== note.focus)" class="caret" aria-hidden="true"
          :style="{ left: cursor.x+'px', top: cursor.y+'px' }" />
      </template>
      <span v-for="(m,i) in marks" :key="'m'+i" class="mark" aria-hidden="true"
        :style="{ left: m.x+'px', top: m.y+'px', width: Math.max(m.width, 5)+'px' }">{{ m.symbol }}</span>
      <div v-for="g in visibleGuides" :key="g.i" class="guide"
        :class="{ current: g.block.start <= note.focus && note.focus <= g.block.end }"
        :style="{ top: g.top+'px', height: g.height+'px' }">
        <div class="quick" @mousedown.prevent
          :style="{ top: Math.min(Math.max(0, note.scroll - g.top), g.height - lineHeight) + (lineHeight-44)/2 + 'px' }">
          <button :aria-label="'ブロック' + (g.i+1) + 'を選択'" @click="emit('select',g.block)"><TextSelect /></button>
          <button :aria-label="'ブロック' + (g.i+1) + 'をコピー'" @click="emit('copy',g.block)"><Copy /></button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.editor { position: relative; overflow: hidden; flex: 1; min-height: 0; --rail: 96px; background: var(--paper) }
.paper {
  position: absolute; inset: 0; width: calc(100% - var(--rail)); height: 100%;
  padding: 14px 10px 28px 16px; border: 0; border-radius: 0; outline: none; resize: none;
  font-family: inherit; font-size: var(--font); line-height: var(--line);
  letter-spacing: normal; tab-size: 4; white-space: pre-wrap; overflow-wrap: break-word;
  overflow-y: auto; overflow-x: hidden; scrollbar-width: none; background: transparent;
  color: var(--ink); caret-color: var(--accent); -webkit-appearance: none;
}
.paper::-webkit-scrollbar { display: none }
.paper::placeholder { color: var(--muted); opacity: .74 }
.mono .paper { font-family: ui-monospace, Menlo, Consolas, monospace }
.measure { visibility: hidden; overflow: visible; pointer-events: none }
.overlay { position: absolute; inset: 0 0 auto 16px; pointer-events: none; user-select: none; -webkit-user-select: none }
.overlay span, .guide { position: absolute; height: var(--line) }
.highlight { background: var(--selection) }
.caret { width: 2px; background: var(--accent) }
.mark { color: var(--muted); font-size: 11px; line-height: var(--line); text-align: center }
.guide { right: 4px; width: 90px; border-left: 2px solid var(--line-color); border-radius: 2px }
.current { border-color: var(--accent) }
.quick { position: absolute; display: flex; pointer-events: auto }
.quick button { color: var(--muted) }
.quick button:last-child { color: var(--accent) }
.quick svg { width: 19px }
</style>
