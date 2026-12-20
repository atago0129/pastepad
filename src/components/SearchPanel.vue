<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronUp, ChevronDown, X } from '@lucide/vue'
import { matches, replace, replaceAll, caret, span, type Span } from '../core/text'
import type { Note, Snapshot } from '../core/state'
const props = defineProps<{ note: Note }>()
const emit = defineEmits<{ select: [s: Span]; edit: [change: Partial<Snapshot>]; close: [] }>()
const query = ref('')
const replacement = ref('')
const hits = computed(() => matches(props.note.text, query.value))
const current = computed(() => {
  const s = span(props.note)
  return hits.value.findIndex(h => h.start === s.start && h.end === s.end)
})
function find(backward = false) {
  const list = hits.value
  if (!list.length) return
  const { start, end } = span(props.note)
  const hit = backward ? list.findLast(h => h.end <= start) ?? list[list.length - 1]
    : list.find(h => h.start >= end) ?? list[0]
  emit('select', hit)
}
watch(query, () => { if (hits.value.length) emit('select', hits.value[0]) })
function change(all: boolean) {
  if (all) emit('edit', { text: replaceAll(props.note.text,query.value,replacement.value), ...caret(0) })
  else {
    emit('edit', replace(props.note.text,hits.value[current.value],replacement.value))
    find()
  }
}
</script>
<template>
  <section aria-label="検索と置換">
    <div>
      <input v-model="query" placeholder="検索" aria-label="検索" @keydown.enter.prevent="find()" />
      <small>{{ current+1 }} / {{ hits.length }} 件</small>
      <button aria-label="前の一致" :disabled="!hits.length" @click="find(true)"><ChevronUp /></button>
      <button aria-label="次の一致" :disabled="!hits.length" @click="find()"><ChevronDown /></button>
      <button aria-label="検索を閉じる" @click="emit('close')"><X /></button>
    </div>
    <div>
      <input v-model="replacement" placeholder="置換後" aria-label="置換後" />
      <button :disabled="current < 0" @click="change(false)">置換</button>
      <button :disabled="!hits.length" @click="change(true)">全置換</button>
    </div>
  </section>
</template>
<style scoped>
section { padding: 4px 8px }
div { display: flex; align-items: center; gap: 2px }
input { flex: 1; min-width: 0 }
small { padding: 0 5px; font-size: 12px }
</style>
