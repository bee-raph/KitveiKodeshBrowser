import test from 'node:test'
import assert from 'node:assert/strict'
import '../public/catalog.js'
import '../public/daf-yomi.js'

test('Daf Yomi respects the historical cycle and Shekalim change',()=>{
  assert.equal(dafYomi(Date.parse('1923-09-10')),null)
  for(const start of ['1923-09-11','1975-06-24','2020-01-05']){
    const day=Date.parse(start)
    assert.equal(dafYomi(day).ref,'Berakhot 2a')
    const length=start==='1923-09-11'?2702:2711
    assert.equal(dafYomi(day+(length-1)*86400000).ref,'Niddah 73a')
    assert.equal(dafYomi(day+length*86400000).ref,'Berakhot 2a')
  }
  assert.equal(dafYomi(Date.parse('2021-03-23')).ref,'Shekalim 2a')
  assert.equal(dafYomi(Date.parse('2021-04-13')).ref,'Yoma 2a')
  assert.equal(dafYomi(Date.parse('2026-12-20')).ref,'Arakhin 33a')
})
