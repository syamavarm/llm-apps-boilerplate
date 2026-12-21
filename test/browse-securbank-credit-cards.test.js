const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/browse-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/browse-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const expectedFor = (value) => {
    const wanted = String(value).split(',').map((s) => s.trim().toLowerCase())
    return DATA.filter((r) => !isEmpty(r.category) && wanted.includes(String(r.category).toLowerCase())).map((r) => r.id)
}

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

test('no params are required; empty call returns all records in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler()
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, {})
})

test('invalid param types and lengths are rejected and named', async () => {
    for (const [args, name] of [
        [{ category: 5 }, 'category'],
        [{ query: 'x'.repeat(161) }, 'query'],
        [{ sort: 'x'.repeat(41) }, 'sort'],
        [{ limit: 2.5 }, 'limit'],
        [{ limit: '3' }, 'limit'],
    ]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(name))
        assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
    }
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ category: 'student' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('category filters on its own, case-insensitively, and skips empty categories', async () => {
    for (const value of ['business', 'travel', 'BUSINESS']) {
        const res = await handler({ category: value })
        const got = ids(res)
        assert.deepEqual(got, expectedFor(value))
        assert.ok(got.length > 0)
        for (const r of res.structuredContent.records) assert.ok(!isEmpty(r.category))
    }
    const emptyIds = DATA.filter((r) => isEmpty(r.category)).map((r) => r.id)
    assert.ok(emptyIds.length > 0)
    const res = await handler({ category: 'business' })
    for (const id of emptyIds) assert.ok(!ids(res).includes(id))
})

test('comma-separated category selects records of both values', async () => {
    const res = await handler({ category: 'business, travel' })
    assert.deepEqual(ids(res), expectedFor('business,travel'))
    assert.ok(ids(res).includes('credit-cards-2'))
    assert.ok(ids(res).includes('credit-cards-1'))
})

test('unbound params are context only and unknown keys are dropped', async () => {
    const res = await handler({ query: 'travel rewards', sort: 'annual fee', limit: 2, bogus: 'x' })
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, { query: 'travel rewards', sort: 'annual fee', limit: 2 })
})

test('records are whole dataset objects', async () => {
    const res = await handler({ category: 'travel' })
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})
