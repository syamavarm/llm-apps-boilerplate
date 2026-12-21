const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/explore-securbank-financial-options/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explore-securbank-financial-options.json')
const fixture = require('../fixture.json')

const ALL_IDS = fixture.dataset.records.map((r) => r.id)

test('example arguments return the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: an empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('unbound financial_goal never filters', async () => {
    const res = await handler({ financial_goal: 'zzz no such offering zzz' })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('wrong type is rejected naming the param, with the same keys', async () => {
    const res = await handler({ financial_goal: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /financial_goal/)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('over-long financial_goal is rejected naming the param', async () => {
    const res = await handler({ financial_goal: 'x'.repeat(301) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /financial_goal/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ financial_goal: 'save', other: 1 })
    assert.deepEqual(res.structuredContent.arguments, { financial_goal: 'save' })
})

test('records are whole dataset objects', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, fixture.dataset.records)
})
