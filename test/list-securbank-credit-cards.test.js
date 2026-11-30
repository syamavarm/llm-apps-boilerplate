const test = require('node:test')
const assert = require('node:assert/strict')
const handler = require('../actions/list-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/list-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const ids = (r) => r.structuredContent.records.map((x) => x.id)

test('example arguments reproduce the canonical tool result', async () => {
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
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: fixture.dataset.records })
})

test('unbound params are context only and never filter', async () => {
    const res = await handler({ query: 'zzz-no-such-card', sort: 'fee', limit: 1 })
    assert.deepEqual(ids(res), fixture.dataset.records.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, { query: 'zzz-no-such-card', sort: 'fee', limit: 1 })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ limit: 6, foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { limit: 6 })
})

test('a wrong-typed param returns no records, same keys, and names the param', async () => {
    const res = await handler({ limit: 'six' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.match(res.content[0].text, /limit/)
})

test('records are whole dataset objects', async () => {
    const res = await handler({})
    for (const r of res.structuredContent.records) {
        assert.ok(fixture.dataset.records.some((d) => JSON.stringify(d) === JSON.stringify(r)))
    }
})

test('result has no compare_options because example.json sets no compare_field', async () => {
    const res = await handler({})
    assert.equal('compare_options' in res.structuredContent, false)
})
