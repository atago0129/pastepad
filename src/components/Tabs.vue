<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { Plus, FileText } from '@lucide/vue'
import type { Note } from '../core/state'
const props = defineProps<{ notes: Note[]; active: number }>()
defineEmits<{ add: []; activate: [id: number] }>()
const list = ref<HTMLElement>()
watch(() => [props.active, props.notes], () => nextTick(() => {
  list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}), { immediate: true })
</script>
<template>
  <nav aria-label="メモ一覧" @mousedown.prevent>
    <div ref="list">
      <button v-for="n in notes" :key="n.id" :aria-current="n.id === active ? 'page' : undefined"
        @click="$emit('activate',n.id)"><FileText /><span>{{ n.name }}</span></button>
    </div>
    <button aria-label="メモを追加" @click="$emit('add')"><Plus /></button>
  </nav>
</template>
<style scoped>
nav, nav div { display: flex; gap: 4px }
nav { padding: 0 8px; background: var(--paper); border-bottom: 1px solid var(--line-color) }
nav div { overflow-x: auto; scrollbar-width: none; flex: 1 }
div button { position: relative; color: var(--muted); padding: 0 12px; font-size: 14px; max-width: 180px }
span { text-overflow: ellipsis; overflow: hidden; white-space: nowrap }
div svg { width: 16px; flex: none }
[aria-current] { font-weight: 650; color: var(--accent) }
[aria-current]::after { position: absolute; bottom: 0; content: ''; inset-inline: 4px; height: 3px; background: currentColor; border-radius: 3px 3px 0 0 }
</style>
