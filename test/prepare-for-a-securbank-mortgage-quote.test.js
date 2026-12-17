const test = require('node:test')
const assert = require('node:assert/strict')
const handler = require('../actions/prepare-for-a-securbank-mortgage-quote/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/prepare-for-a-securbank-mortgage-quote.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const allIds = DATA.map((r) => r.id)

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
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
})

test('records are whole dataset objects', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('unknown keys are dropped and supplied values kept unchanged', async () => {
    const res = await handler({ property_location: 'Sydney', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { property_location: 'Sydney' })
})

test('unbound params are context only and never filter', async () => {
    const res = await handler({ property_location: 'zzz-no-match', purchase_timeline: 'next year', estimated_property_price: 1 })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('invalid types return empty records and name the param', async () => {
    for (const [name, value] of [
        ['estimated_property_price', 'lots'],
        ['deposit_amount', '100'],
        ['home_buying_goal', 42],
        ['property_location', ['x']],
        ['purchase_timeline', true],
    ]) {
        const res = await handler({ [name]: value })
        assert.deepEqual(res.structuredContent.records, [], name)
        assert.match(res.content[0].text, new RegExp(name))
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('maxLength limits are enforced', async () => {
    for (const p of fixture.action.params.filter((q) => q.maxLength)) {
        const res = await handler({ [p.name]: 'a'.repeat(p.maxLength + 1) })
        assert.deepEqual(res.structuredContent.records, [], p.name)
        assert.match(res.content[0].text, new RegExp(p.name))
        const ok = await handler({ [p.name]: 'a'.repeat(p.maxLength) })
        assert.equal(ok.structuredContent.records.length, DATA.length)
    }
})

test('content never lists record names', async () => {
    const res = await handler(example.arguments)
    for (const r of DATA) assert.ok(!res.content[0].text.includes(r.name))
})
