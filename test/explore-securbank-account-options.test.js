const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/explore-securbank-account-options/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explore-securbank-account-options.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ids = (r) => r.structuredContent.records.map((x) => x.id)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: an empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
    const res2 = await handler()
    assert.deepEqual(res2.structuredContent.records, DATA)
})

test('unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    for (const p of fixture.action.params) {
        const res = await handler({ [p.name]: 'zzz-no-such-value' })
        assert.deepEqual(res.structuredContent, { arguments: { [p.name]: 'zzz-no-such-value' }, records: DATA })
    }
})

test('a no-match style call keeps the same top-level keys', async () => {
    const res = await handler({ financial_goal: 'nothing matches this' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ time_horizon: 'retirement', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { time_horizon: 'retirement' })
})

test('wrong type is rejected with records [] and names the param', async () => {
    const res = await handler({ time_horizon: 5 })
    assert.deepEqual(res.structuredContent, { arguments: { time_horizon: 5 }, records: [] })
    assert.match(res.content[0].text, /time_horizon/)
})

test('over-long value is rejected and names the param', async () => {
    for (const p of fixture.action.params) {
        const value = 'x'.repeat(p.maxLength + 1)
        const res = await handler({ [p.name]: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.match(res.content[0].text, new RegExp(p.name))
    }
})

test('records are the original data objects, not copies with changed fields', async () => {
    const res = await handler({})
    res.structuredContent.records.forEach((r, i) => assert.deepEqual(r, DATA[i]))
})
