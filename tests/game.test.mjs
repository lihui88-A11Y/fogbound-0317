import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pressure, dialSolved, bellSolved, places, chapters, ends } from '../src/story.js'
import { createWalk } from '../src/walk.js'

test('Each device accepts a single valid input', () => {
  const range = (n) => Array.from({ length: n }, (_, i) => i)
  assert.deepEqual(range(31).filter(dialSolved), [17])
  assert.deepEqual(
    range(8).filter((k) => pressure(k) === 7),
    [5],
  )
  const codes = range(16).map((i) =>
    i.toString(2).padStart(4, '0').replaceAll('0', '.').replaceAll('1', '-'),
  )
  assert.deepEqual(codes.filter(bellSolved), ['...-'])
  assert.equal(bellSolved('...'), false)
})
test('Notes and choices have evidence before use', () => {
  assert.equal(places.length, 4)
  assert.match(chapters[0].flat().join(''), /03:17/)
  assert.match(chapters[2].flat().join(''), /2\.4 米/)
  assert.match(chapters[2].flat().join(''), /三短一长/)
  assert.match(ends.light.flat().join(''), /搁浅/)
  assert.match(ends.silence.flat().join(''), /归潮/)
})
test('Automatic navigation visits all four stations and stops facing the controls', () => {
  const barriers = [
    [-10.58, -4.42, -1.13, 3.13],
    [5.92, 11.08, -3.13, 1.13],
    [0.37, 5.03, -11.83, -7.17],
    ...places.map(({ x, z }) => [x - 0.53, x + 0.53, z - 0.32, z + 0.34]),
  ]
  const w = createWalk(barriers)
  for (const i of [0, 1, 2, 3, 0, 2, 1, 3]) {
    assert.ok(w.go(i))
    let result = null
    for (let j = 0; j < 600 && result === null; j++) result = w.tick(1 / 60)
    assert.equal(result, i)
    assert.equal(w.auto, false)
    assert.equal(w.x, places[i].x)
    assert.equal(w.z, places[i].z + 1.75)
  }
})
test('Manual movement interrupts guidance and stays on the pier', () => {
  const w = createWalk([])
  w.go(1)
  for (let i = 0; i < 100; i++) w.tick(0.06, 0, -1)
  assert.ok(!w.auto && w.x > -1.58 && w.x < -1.38)
  assert.equal(w.z, 14)
  assert.equal(w.go(-1), false)
})
