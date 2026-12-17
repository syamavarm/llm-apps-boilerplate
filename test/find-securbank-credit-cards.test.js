const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const allIds = fixture.dataset.records.map((r) => r.id)

test('example arguments reproduce the canonical tool result', async () => {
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

test('no required params: empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
})

test('records are whole dataset objects', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, fixture.dataset.records)
})

test('unbound params are context only and never filter', async () => {
    const res = await handler({ query: 'zzz-no-such-card', category: 'nonexistent', sort: 'annual fee', limit: 1 })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
    assert.deepEqual(res.structuredContent.arguments, { query: 'zzz-no-such-card', category: 'nonexistent', sort: 'annual fee', limit: 1 })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ sort: 'relevance', bogus: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { sort: 'relevance' })
})

test('wrong type returns no records with the same keys, naming the param', async () => {
    for (const [name, value] of [['limit', 'five'], ['limit', 2.5], ['query', 42], ['category', true], ['sort', 'x'.repeat(33)]]) {
        const res = await handler({ [name]: value })
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(name))
    }
})

test('query within maxLength is accepted', async () => {
    const res = await handler({ query: 'é'.repeat(160) })
    assert.equal(res.structuredContent.records.length, allIds.length)
})

test('result has exactly the canonical top-level keys', async () => {
    const res = await handler({ category: 'travel' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.equal('compare_options' in res.structuredContent, false)
})
