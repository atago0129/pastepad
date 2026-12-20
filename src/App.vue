<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Undo2, Redo2, Ellipsis, Settings, ClipboardList, Check, TriangleAlert } from '@lucide/vue'
import Editor from './components/Editor.vue'
import Tabs from './components/Tabs.vue'
import Toolbar from './components/Toolbar.vue'
import VirtualKeys from './components/VirtualKeys.vue'
import Sheet from './components/Sheet.vue'
import SearchPanel from './components/SearchPanel.vue'
import { useTabs } from './composables/useTabs'
import { useSelection, type Key } from './composables/useSelection'
import { useClipboard } from './composables/useClipboard'
import { useViewport } from './composables/useViewport'
import { replace, caret, type Span } from './core/text'
import type { Snapshot } from './core/state'

useViewport()
const tabs = useTabs()
const { note, state, current, status, index } = tabs
const { stats, ranges, block, range, offsets, extending, line, select, navigate, exchange } = useSelection(note)
const editor = ref<InstanceType<typeof Editor>>()
const keys = ref(false)
const focused = ref(false)
const composing = ref(false)
type SheetKind = 'menu' | 'settings' | 'rename'
const sheet = ref<SheetKind>()
const search = ref(false)
const selected = computed(() => range.value.start !== range.value.end)
const copyRange = computed(() => selected.value ? range.value : block.value)
const error = computed(() => status.value.endsWith('失敗'))
const { perform, toast, clear, notify } = useClipboard(tabs, insert)

function copy(s = copyRange.value) {
  if (s && !composing.value) perform('コピー', note.value.text.slice(s.start, s.end))
}
function change(value: Partial<Snapshot>) {
  if (composing.value) return
  extending.value = false
  editor.value?.resetColumn()
  tabs.edit(value)
  editor.value?.reveal()
}
function insert(text: string) {
  change(replace(note.value.text,range.value,text))
  sheet.value = undefined
}
function choose(s?: Span) {
  if (!s || composing.value) return
  editor.value?.resetColumn()
  select(s)
  editor.value?.reveal()
}
function move(key: Key) {
  if (key !== 'up' && key !== 'down') editor.value?.resetColumn()
  navigate(key, down => editor.value!.vertical(down))
  editor.value?.reveal()
}
function swap() {
  exchange()
  editor.value?.resetColumn()
  editor.value?.reveal()
}
function travel(redo: boolean) {
  if (composing.value) return
  tabs.travel(redo)
  editor.value?.resetColumn()
  extending.value = selected.value
}
function toggle() {
  editor.value?.dismiss()
  search.value = false
  keys.value = !keys.value
  if (keys.value) editor.value?.reveal()
}
function toggleKeyboard() {
  if (focused.value) editor.value?.dismiss()
  else editor.value?.showKeyboard()
}
function open(kind: SheetKind) {
  editor.value?.dismiss()
  keys.value = false
  sheet.value = kind
}
function switchNote(id?: number) {
  if (composing.value) return
  editor.value?.dismiss()
  search.value = false
  if (id) tabs.activate(id)
  else tabs.add()
}
function erase() {
  if (!confirm('すべてのメモ、編集履歴、コピー履歴、定型文、表示設定をこのブラウザから削除します。元に戻せません。削除しますか？')) return
  clear()
  sheet.value = undefined
  search.value = keys.value = extending.value = false
  tabs.reset()
  nextTick(() => editor.value?.sync())
  if (error.value) notify('保存データを削除できません。ブラウザのサイトデータをご確認ください。')
}
</script>

<template>
  <div class="workspace" :class="{ keys, search }" autocapitalize="off" autocorrect="off" spellcheck="false">
    <header @mousedown.prevent>
      <h1><span><ClipboardList /></span>pastepad</h1>
      <button aria-label="元に戻す" :disabled="!current.undo.length || composing" @click="travel(false)"><Undo2 /></button>
      <button aria-label="やり直す" :disabled="!current.redo.length || composing" @click="travel(true)"><Redo2 /></button>
      <button aria-label="その他の操作" :disabled="composing" @click="open('menu')"><Ellipsis /></button>
      <button aria-label="設定" :disabled="composing" @click="open('settings')"><Settings /></button>
    </header>
    <Tabs :notes="state.notes" :active="state.active" :composing="composing"
      @activate="switchNote" @add="switchNote()" @rename="open('rename')" />
    <SearchPanel v-if="search" :note="note" @edit="change" @select="choose" @close="search = false" />
    <Editor ref="editor" v-model:focused="focused" :note="note" :settings="state.settings" :blocks="ranges" :offsets="offsets" :keys="keys"
      @input="(value,merge) => { extending = false; tabs.edit(value, merge) }"
      @selection="s => { extending = s.focus !== s.anchor; Object.assign(note,s) }"
      @scroll="note.scroll = $event" @typing="keys = false" @composing="composing=$event; tabs.invalidate()"
      @select="choose" @copy="copy" @travel="travel" />
    <div class="stats">
      <span>{{ stats.row }}行 {{ stats.col }}列</span>
      <span>{{ stats.length }}文字</span><span>選択 {{ stats.selected }}文字</span>
      <span :class="{ danger: error }" role="status">
        <TriangleAlert v-if="error" /><Check v-else-if="status==='保存済み'" />{{ status }}
      </span>
    </div>
    <Toolbar :empty="!note.text" :keys="keys" :block="!!block" :copy="!!copyRange" :composing="composing" :focused="focused"
      @line="choose(line)" @block="choose(block)" @all="choose({start:0,end:note.text.length})"
      @copy="copy()" @toggle="toggle" @keyboard="toggleKeyboard" />
    <VirtualKeys v-if="keys" :key="note.id" :selected="selected" :extending="extending" :backward="note.focus < note.anchor" :copy="!!copyRange"
      @extend="extending=!extending" @swap="swap" @move="move" @copy="copy()"
      @cut="perform('切り取り')" @paste="perform('ペースト')" />
    <Sheet v-if="sheet" :kind="sheet" :note="note" :state="state" :index="index"
      @close="sheet=undefined" @search="sheet=undefined; search=true"
      @clear="change({text:'', ...caret(0), scroll:0}); sheet=undefined"
      @copy="perform('コピー',$event); sheet=undefined" @insert="insert" @erase="erase"
      @remove="tabs.remove() && (sheet=undefined)" @reorder="tabs.reorder" />
    <div class="toast" role="status" aria-live="polite">{{ toast }}</div>
  </div>
</template>
