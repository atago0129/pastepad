<script setup lang="ts">
import { Trash2 } from '@lucide/vue'
import { version } from '../../package.json'
import type { State } from '../core/state'
import { offlineStatus } from '../offline'
const settings = defineModel<State['settings']>({ required: true })
defineEmits<{ erase: [] }>()
</script>
<template>
  <label>文字サイズ {{ settings.size }} px
    <input type="range" min="16" max="28" v-model.number="settings.size" />
  </label>
  <label>等幅フォント<input type="checkbox" v-model="settings.mono" /></label>
  <label>空白・タブ・改行を表示<input type="checkbox" v-model="settings.spaces" /></label>
  <dl class="version">
    <dt>アプリのバージョン</dt>
    <dd>{{ version }}</dd>
  </dl>
  <p v-if="offlineStatus" role="status">{{ offlineStatus }}</p>
  <p>メモ、表示設定、コピー履歴、定型文はこのブラウザに保存されます。本文を消してもコピー履歴には残ります。</p>
  <p>保存内容は暗号化されず、同一オリジンの他ページからもアクセスされる可能性があります。パスワードなどの秘密情報の保存は避けてください。</p>
  <button class="danger" @click="$emit('erase')"><Trash2 />全データ削除</button>
</template>

<style scoped>
.version {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 8px 0 0;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}
dd { margin: 0; color: var(--muted); font-variant-numeric: tabular-nums }
</style>
