<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { Plus, FileText, Pencil } from '@lucide/vue'
import type { Note } from '../core/state'
const props = defineProps<{ notes: Note[]; active: number; composing: boolean }>()
defineEmits<{ add: []; activate: [id: number]; rename: [] }>()
const list = ref<HTMLElement>()
watch(() => [props.active, props.notes, props.notes.find(n => n.id === props.active)?.name], () => nextTick(() => {
  list.value?.querySelector('.current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}), { immediate: true })
</script>
<template>
  <nav aria-label="メモ一覧" @mousedown.prevent>
    <div ref="list" class="list">
      <div v-for="n in notes" :key="n.id" class="tab" :class="{ current: n.id === active }">
        <button :aria-current="n.id === active ? 'page' : undefined" :disabled="composing"
          @click="n.id === active ? $emit('rename') : $emit('activate',n.id)">
          <FileText /><span>{{ n.name }}</span>
        </button>
        <button v-if="n.id === active" aria-label="タブ名を変更" aria-haspopup="dialog"
          :disabled="composing" @click="$emit('rename')"><Pencil /></button>
      </div>
    </div>
    <button aria-label="メモを追加" :disabled="composing" @click="$emit('add')"><Plus /></button>
  </nav>
</template>
<style scoped>
nav, .list, .tab { display: flex }
nav { padding: 0 8px; background: var(--paper); border-bottom: 1px solid var(--line-color) }
.list { overflow-x: auto; scrollbar-width: none; flex: 1 }
/* Include a small inset in the scroll target for fractional tab widths. */
.tab { position: relative; flex: none; padding-inline: 2px }
.tab button:first-child { color: var(--muted); padding: 0 12px; font-size: 14px; max-width: 180px }
span { text-overflow: ellipsis; overflow: hidden; white-space: nowrap }
.tab svg { width: 16px }
.current button:first-child { font-weight: 650; color: var(--accent); padding-right: 0 }
.current::after { position: absolute; bottom: 0; content: ''; inset-inline: 4px; height: 3px; background: var(--accent); border-radius: 3px 3px 0 0; pointer-events: none }
</style>
