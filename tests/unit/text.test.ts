import { expect, it } from 'vitest'
import { computed, reactive } from 'vue'
import { blocks, boundaries, count, lineAt, matches, move, replace, replaceAll, span, step, swap } from '../../src/core/text'
import { blank, decode, initial, remember } from '../../src/core/state'
import { useSelection, type Key } from '../../src/composables/useSelection'
import { useHistory } from '../../src/composables/useHistory'

it('空行とインデントを区別してコピー範囲を決定', () => {
  const parts = ['git status\ngit branch','\t文字列  \n　定型文','長'.repeat(2000)]
  const text = '\n　\n'+parts.join('\n\n \t　\n\n')+'\n'
  expect(blocks(text).map(b => text.slice(b.start,b.end))).toEqual(parts)
  expect(blocks('\n \n\t　\n')).toEqual([])
  expect(blocks('')).toEqual([])
  expect(lineAt(text,0)).toEqual({ start:0,end:0 })
  expect(lineAt(text,text.length)).toEqual({ start:text.length,end:text.length })
})

it('書記素とDOMの位置、起点を越えた選択、端の交換', () => {
  const chars = ['日','é','👨‍👩‍👧‍👦','\n','🇯🇵','👍🏻']
  const text = chars.join('')
  const offsets = boundaries(text)
  expect(count(text)).toBe(6)
  for (const [i,c] of chars.entries()) {
    expect(step(offsets,offsets[i],true)).toBe(offsets[i]+c.length)
    expect(step(offsets,offsets[i+1],false)).toBe(offsets[i])
  }
  const s = move({ anchor: 3, focus: text.length },1,true)
  expect(s).toEqual({ anchor:3,focus:1 })
  expect(span(swap(s))).toEqual(span(s))
  expect(move(s,0,false)).toEqual({ anchor:0,focus:0 })
  expect(step(boundaries('日本語 git status',true),4,true)).toBe(8)
})

it('行・ブロック・単語とすべての移動で方向を保持', () => {
  const n = reactive({ ...blank(1), text:'abc def\n\nxyz' })
  const s = useSelection(computed(() => n))
  s.select(s.line.value)
  const nav = (k: Key) => s.navigate(k, down => down ? 9 : 0)
  nav('wordLeft')
  expect(n.focus).toBe(4)
  s.exchange()
  nav('end')
  expect(n.anchor).toBe(4)
  expect(n.focus).toBe(7)
  nav('right')
  expect(s.block.value).toBeUndefined()
  nav('down')
  expect(s.block.value?.start).toBe(9)
  nav('up')
  expect(n.focus).toBe(0)
  nav('finish')
  expect(s.stats.value).toEqual({ length:12,selected:8,row:3,col:4 })
  nav('home')
  expect(n.focus).toBe(9)
  nav('start')
  expect(n.anchor).toBe(4)
  s.extending.value = false
  nav('right')
  expect(n.focus).toBe(n.anchor)
})

it('リテラル検索・改行正規化と1操作の履歴', () => {
  const n = reactive({ ...blank(1), text:'a.*a.*', scroll: 60, anchor:3, focus:1 })
  const h = useHistory(computed(() => n))
  expect(matches(n.text,'.*')).toEqual([{start:1,end:3},{start:4,end:6}])
  expect(matches(n.text,'')).toEqual([])
  expect(replace(n.text,span(n),'\r\n')).toEqual({ text:'a\na.*',anchor:2,focus:2 })
  h.edit({ text:replaceAll(n.text,'.*','$&'),scroll:0 })
  expect(n.text).toBe('a$&a$&')
  h.travel(false)
  expect(n).toMatchObject({text:'a.*a.*',scroll:60,anchor:3,focus:1})
  h.travel(true)
  h.travel(false)
  h.edit({text:''})
  expect(h.current.value.redo).toHaveLength(0)
})

it('破損データを拒否し、コピー履歴は重複なしで20件まで', () => {
  const data = initial()
  expect(decode(JSON.stringify(data))).toEqual(data)
  for (const change of [{version:0},{active:2},{notes:[]},{notes:[{...blank(1),focus:1}]},{settings:{size:0}}]) {
    expect(() => decode(JSON.stringify({...data,...change}))).toThrow()
  }
  for (let i = 0; i < 22; i++) data.copies = remember(data.copies,String(i))
  data.copies = remember(data.copies,'5')
  expect(data.copies).toHaveLength(20)
  expect(data.copies.slice(0,2)).toEqual(['5','21'])
  expect(data.copies.at(-1)).toBe('2')
})
