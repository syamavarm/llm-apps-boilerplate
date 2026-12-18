const { test } = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/browse-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/browse-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)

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

test('no params are required; empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(ids(res), RECORDS.map((r) => r.id))
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ category: 'no-such-category-xyz' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { category: 'no-such-category-xyz' })
})

test('category filters on its own, case-insensitively', async () => {
    for (const value of [...new Set(RECORDS.map((r) => r.category).filter((v) => v))]) {
        const want = RECORDS.filter((r) => typeof r.category === 'string' && r.category.toLowerCase() === value.toLowerCase()).map((r) => r.id)
        const res = await handler({ category: value.toUpperCase() })
        assert.deepEqual(ids(res), want)
    }
    const res = await handler({ category: 'travel' })
    assert.deepEqual(ids(res), ['credit-cards-2'])
    for (const r of res.structuredContent.records) {
        assert.ok(r.category !== null && r.category !== '')
    }
})

test('record with empty category is never returned for a category filter', async () => {
    const res = await handler({ category: 'travel' })
    const emptyIds = RECORDS.filter((r) => r.category == null || r.category === '').map((r) => r.id)
    for (const id of emptyIds) assert.ok(!ids(res).includes(id))
})

test('comma-separated category selects both records', async () => {
    const res = await handler({ category: 'travel, low fee' })
    const want = RECORDS.filter((r) => ['travel', 'low fee'].includes(r.category)).map((r) => r.id)
    assert.equal(want.length, 2)
    assert.deepEqual(ids(res), want)
})

test('value containing a comma matches whole first', async () => {
    const res = await handler({ category: '0% interest' })
    assert.deepEqual(ids(res), ['credit-cards-6'])
})

test('unbound params are context only and never filter', async () => {
    const res = await handler({ query: 'airline miles', sort: 'annual fee', limit: 2 })
    assert.deepEqual(ids(res), RECORDS.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, { query: 'airline miles', sort: 'annual fee', limit: 2 })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ category: 'rewards', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { category: 'rewards' })
    assert.deepEqual(ids(res), ['credit-cards-3'])
})

test('wrong types and over-long strings are rejected naming the param', async () => {
    let res = await handler({ limit: 'three' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /limit/)
    res = await handler({ category: 5 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /category/)
    res = await handler({ query: 'x'.repeat(161) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /query/)
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({ category: 'low rate' })
    assert.deepEqual(res.structuredContent.records, RECORDS.filter((r) => r.category === 'low rate'))
})
