const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/map-project-to-synopsys-portfolio/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/map-project-to-synopsys-portfolio.json')
const fixture = require('../fixture.json')
const DATA = require('../actions/map-project-to-synopsys-portfolio/data.json')

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('data.json matches the fixture records', () => {
    assert.deepEqual(DATA, fixture.dataset.records)
})

test('no params are required, so an empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
    const res2 = await handler()
    assert.deepEqual(res2.structuredContent.records, DATA)
})

test('unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ industry: 'zzz-no-such-industry', focus_areas: 'nothing, matches' })
    assert.deepEqual(res.structuredContent.records, DATA)
    assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ industry: 'Automotive', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { industry: 'Automotive' })
})

test('wrong type is rejected with records [] and names the param', async () => {
    const res = await handler({ industry: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
    assert.match(res.content[0].text, /industry/)
})

test('over-long value is rejected and names the param', async () => {
    const res = await handler({ industry: 'x'.repeat(81) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /industry/)
    const ok = await handler({ industry: 'é'.repeat(80) })
    assert.equal(ok.structuredContent.records.length, DATA.length)
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({ project_goal: 'chip' })
    res.structuredContent.records.forEach((r, i) => assert.deepEqual(r, DATA[i]))
})
