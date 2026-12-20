<script setup lang="ts">
import { Move, ClipboardCopy, Keyboard, KeyboardOff } from '@lucide/vue'
defineProps<{ keys: boolean; block: boolean; copy: boolean; empty: boolean; composing: boolean; focused: boolean }>()
defineEmits<{ line: []; block: []; all: []; copy: []; toggle: []; keyboard: [] }>()
</script>
<template>
  <div class="tools" role="toolbar" aria-label="編集操作" @mousedown.prevent>
    <div>
      <button :disabled="empty || composing" @click="$emit('line')">行</button>
      <button :disabled="!block || composing" @click="$emit('block')">ブロック</button>
      <button :disabled="empty || composing" @click="$emit('all')">全選択</button>
    </div>
    <button class="primary" aria-label="コピー" :disabled="!copy || composing" @click="$emit('copy')"><ClipboardCopy /></button>
    <button aria-label="バーチャルキー" :aria-pressed="keys" :disabled="composing" @click="$emit('toggle')"><Move /></button>
    <button :aria-label="focused ? 'キーボードを閉じる' : '標準キーボードを表示'" @click="$emit('keyboard')">
      <KeyboardOff v-if="focused" /><Keyboard v-else />
    </button>
  </div>
</template>
<style scoped>
.tools, .tools div { display: flex; align-items: center }
.tools { justify-content: space-between; gap: 5px; padding: 6px 10px 9px; background: var(--paper) }
.tools div { background: var(--surface); border-radius: 13px; flex: 1 }
.tools div button { font-size: 14px; flex: 1 0 auto; padding: 0 5px; white-space: nowrap }
.primary { flex: .23; min-width: 48px }
@media (max-width: 360px) { .tools { padding-inline: 4px; gap: 2px } .tools div button { font-size: 13px } }
</style>
