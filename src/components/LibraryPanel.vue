<script setup lang="ts">
import { ref, computed } from 'vue'
import { Copy, TextCursorInput, Pencil, Trash2, Plus } from '@lucide/vue'
import type { State, Snippet } from '../core/state'
const props = defineProps<{ state: State; snippets: boolean }>()
defineEmits<{ copy: [text: string]; insert: [text: string] }>()
const items = computed(() => props.snippets ? props.state.snippets :
  props.state.copies.map(text => ({ text, name: '' })))
const draft = ref<Snippet>()
const index = ref(-1)
function edit(i: number) {
  index.value = i
  draft.value = i < 0 ? { text: '', name: '' } : { ...items.value[i] }
}
function save() {
  if (!draft.value) return
  const list = props.state.snippets
  if (index.value < 0) list.unshift(draft.value)
  else list[index.value] = draft.value
  draft.value = undefined
}
function remove(i: number) {
  if (props.snippets) {
    if (confirm('この定型文を削除しますか？')) props.state.snippets.splice(i,1)
  } else props.state.copies.splice(i,1)
}
function clear() {
  if (confirm('コピー履歴をすべて消去しますか？')) props.state.copies = []
}
</script>
<template>
  <template v-if="draft">
    <input aria-label="定型文の名前" placeholder="名前" v-model="draft.name" />
    <textarea aria-label="定型文の本文" placeholder="本文" rows="5" v-model="draft.text" />
    <div>
      <button @click="draft=undefined">キャンセル</button>
      <button class="primary" :disabled="!draft.name.trim() || !draft.text" @click="save">保存</button>
    </div>
  </template>
  <template v-else>
    <button v-if="snippets" @click="edit(-1)"><Plus />定型文を追加</button>
    <button v-else-if="items.length" class="danger" @click="clear">履歴を全消去</button>
    <p v-if="!items.length">{{ snippets ? '定型文はありません' : 'コピー履歴はありません' }}</p>
    <article v-for="(item,i) in items" :key="i">
      <strong v-if="item.name">{{ item.name }}</strong>
      <pre>{{ item.text }}</pre>
      <div>
        <button @click="$emit('copy', item.text)"><Copy />コピー</button>
        <button @click="$emit('insert', item.text)"><TextCursorInput />挿入</button>
        <button v-if="snippets" aria-label="定型文を編集" @click="edit(i)"><Pencil /></button>
        <button aria-label="項目を削除" class="danger" @click="remove(i)"><Trash2 /></button>
      </div>
    </article>
  </template>
</template>
<style scoped>
article { border-top: 1px solid var(--line-color); padding-top: 12px; overflow-wrap: anywhere }
pre { white-space: pre-wrap; max-height: 10em; overflow: auto; font: inherit; margin: 6px 0 }
div { display: flex; justify-content: space-between }
div button { padding: 0 4px }
input, textarea { width: 100%; margin-bottom: 8px }
</style>
