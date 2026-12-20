<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { X, Search, History, Bookmark, Eraser, Files, ArrowLeft, ArrowRight, Trash2 } from '@lucide/vue'
import type { State, Note } from '../core/state'
import LibraryPanel from './LibraryPanel.vue'
import SettingsPanel from './SettingsPanel.vue'

const props = defineProps<{ state: State; note: Note; kind: 'menu' | 'settings' | 'rename'; index: number }>()
const emit = defineEmits<{
  close: []; search: []; clear: []; erase: []; copy: [text: string]; insert: [text: string]
  remove: []; reorder: [delta: number]
}>()
const titles = { menu: 'その他の操作', settings: '設定', rename: 'タブ名を変更' }
const panel = ref<string>(titles[props.kind])
const name = ref(props.note.name)
const nameInput = ref<HTMLInputElement>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => {
  dialog.value?.showModal()
  nameInput.value?.select()
})
function rename() {
  if (!name.value.trim()) return
  props.note.name = name.value.trim()
  emit('close')
}
</script>
<template>
  <dialog ref="dialog" :aria-label="panel" @cancel.prevent="emit('close')" @click.self="emit('close')">
    <div class="sheet">
      <header><h2>{{ panel }}</h2><button aria-label="閉じる" @click="emit('close')"><X /></button></header>
      <section>
        <SettingsPanel v-if="panel === '設定'" v-model="state.settings" @erase="emit('erase')" />
        <template v-else-if="panel === 'その他の操作'">
          <button @click="emit('search')"><Search />検索と置換</button>
          <button @click="panel='コピー履歴'"><History />コピー履歴</button>
          <button @click="panel='定型文'"><Bookmark />定型文</button>
          <button @click="panel='メモの管理'"><Files />メモの管理</button>
          <button class="danger" :disabled="!note.text" @click="emit('clear')"><Eraser />本文クリア</button>
        </template>
        <template v-else-if="panel === 'メモの管理' || kind === 'rename'">
          <label>{{ kind === 'rename' ? 'タブ名' : 'メモ名' }}
            <input ref="nameInput" v-model="name" :autofocus="kind === 'rename'" autocomplete="off"
              enterkeyhint="done" @keydown.enter="!$event.isComposing && $event.keyCode !== 229 && rename()" />
          </label>
          <div v-if="kind === 'rename'" class="rename-actions">
            <button @click="emit('close')">キャンセル</button>
            <button class="primary" :disabled="!name.trim()" @click="rename">保存</button>
          </div>
          <template v-else>
            <button :disabled="!name.trim()" @click="rename">名称変更</button>
            <button :disabled="!index" @click="emit('reorder',-1)"><ArrowLeft />左へ移動</button>
            <button :disabled="index === state.notes.length-1" @click="emit('reorder',1)"><ArrowRight />右へ移動</button>
            <button class="danger" @click="emit('remove')"><Trash2 />メモを削除</button>
          </template>
        </template>
        <LibraryPanel v-else :state="state" :snippets="panel==='定型文'" @copy="emit('copy',$event)" @insert="emit('insert',$event)" />
      </section>
    </div>
  </dialog>
</template>
<style scoped>
dialog { padding: 0; border: none; background: transparent; max-width: 100%; width: 100%; height: var(--height); max-height: 100%; margin: 0; top: var(--top); color: var(--ink) }
dialog[open] { display: flex; align-items: flex-end; justify-content: center }
dialog::backdrop { background: #10152c60 }
.sheet { width: min(100%,520px); max-height: 96%; background: var(--paper); border-radius: 22px 22px 0 0; overflow: auto; overscroll-behavior: contain; padding: 0 18px max(16px,env(safe-area-inset-bottom)) }
header { position: sticky; top: 0; z-index: 1; padding: 6px 0; border-bottom: 1px solid var(--line-color) }
h2 { flex: 1; font-size: 18px; margin: 0 }
section { padding-top: 8px }
label input { min-width: 0; flex: 1 }
.rename-actions { display: flex; gap: 8px; margin-top: 8px }
.rename-actions button { flex: 1 }
section :deep(button) { font-size: 15px }
section > :deep(button) { justify-content: flex-start; width: 100%; gap: 14px; min-height: 50px }
section :deep(label) { display: flex; align-items: center; justify-content: space-between; min-height: 52px; gap: 8px }
section :deep(p) { font-size: 14px; color: var(--muted); line-height: 1.6 }
</style>
