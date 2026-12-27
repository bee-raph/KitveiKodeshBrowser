import test from 'node:test'
import assert from 'node:assert/strict'
import Blake from 'blakejs'
import {align,project,verified,recoverRuns} from '../scripts/full-text.mjs'
import '../public/alignment.js'
globalThis.Blake=Blake

test('LCS identifies occurrences in order through OCR errors',()=>{
  assert.deepEqual(align(['אמר','רב','אמר','כן'],['אמר','רב','א','אמר','כן']),[[0,0],[1,1],[2,3],[3,4]])
  assert.deepEqual(align([],['רב']),[])
})
const words=['אב','גד','הו','זח','טי','כל','מנ','סע','פצ','קר','שת','אר']
const print=[words.slice(0,4),words.slice(4,8),words.slice(8)]
const rows=[[0,10,80,10],[0,20,80,10],[0,30,80,10]]
const cuts=[0,5,8,12]
const col={words,print,rows,cuts,ink:[80,80,80]}
test('strong projected break survives ordinary differences, but extreme compression is rejected',()=>{
  assert.deepEqual(project(col),[0,4,8,12])
  assert.deepEqual(verified(col),[0,4,8,12])
  assert.deepEqual(verified({...col,ink:[140,30,70]}),cuts)
  assert.deepEqual(project({...col,frame:true}),cuts)
  assert.deepEqual(project({...col,print:[[],[],[]]}),cuts)
})
test('a stale plan or an empty row keeps the original column intact',()=>{
  const stamp=Blake.blake2bHex(JSON.stringify([words,cuts,rows]),null,12)
  const boxes=rows.map(([l,y,r,h])=>({l,y,r,h}))
  const check=(edits,w=words)=>VilnaLayout.applyPlan([stamp,edits],w,cuts,boxes)
  assert.deepEqual(check([[1,4]]),[0,4,8,12])
  assert.equal(check([[1,4]],words.slice().reverse()),cuts)
  assert.equal(check([[1,8]]),cuts)
  assert.equal(check([[0,1]]),cuts)
  assert.deepEqual(cuts,[0,5,8,12])
})

test('recover adjacent breaks only with strong corrected scan support',()=>{
  const words=['ראשון','שנית','שלישי','רביעי','חמישי','שישי']
  const primary=[0,3,5,6],alternative=[0,2,4,6]
  const print=[words.slice(0,2),words.slice(2,4),words.slice(4)]
  const source={words,cuts:primary,print}
  assert.deepEqual(recoverRuns(source,primary,alternative),alternative)
  assert.deepEqual(recoverRuns({...source,print:[print[0],[],print[2]]},primary,alternative),primary)
  assert.deepEqual(recoverRuns(source,primary,[0,2,5,6]),primary)
})
