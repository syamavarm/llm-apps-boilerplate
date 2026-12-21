const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/explore-securbank-financial-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explore-securbank-financial-products.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: an empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
})

test('wrong type and over-long values are rejected naming the param', async () => {
    let res = await handler({ product_type: 5 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_type/)
    res = await handler({ financial_goal: 'x'.repeat(241) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /financial_goal/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ product_type: 'Spaceship' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { product_type: 'Spaceship' })
})

test('product_type filters on its own, case-insensitively, returning whole records', async () => {
    for (const value of new Set(DATA.map((r) => r.product_type).filter((v) => !isEmpty(v)))) {
        const res = await handler({ product_type: value.toUpperCase() })
        const want = DATA.filter((r) => !isEmpty(r.product_type) && r.product_type.toLowerCase() === value.toLowerCase())
        assert.deepEqual(res.structuredContent.records, want)
        for (const r of res.structuredContent.records) assert.ok(!isEmpty(r.product_type))
    }
})

test('financial_goal is unbound context and never filters', async () => {
    const res = await handler({ financial_goal: 'buying a home' })
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, { financial_goal: 'buying a home' })
})

test('comma-separated product_type selects both records', async () => {
    const res = await handler({ product_type: 'Mortgage, Savings' })
    const want = DATA.filter((r) => ['mortgage', 'savings'].includes(String(r.product_type).toLowerCase())).map((r) => r.id)
    assert.equal(want.length, 2)
    assert.deepEqual(ids(res), want)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ product_type: 'Investment', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { product_type: 'Investment' })
    assert.deepEqual(ids(res), ['explore-securbank-financial-products-4'])
})
