const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/explore-securbank-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explore-securbank-products.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const ids = (result) => result.structuredContent.records.map((r) => r.id)
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

test('example arguments reproduce the canonical tool result', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(ids(result), example.record_ids)
})

test('content[0] is a text item', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.deepEqual(Object.keys(result.content[0]).sort(), ['text', 'type'])
})

test('required params: none are required, so an empty call returns every record', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const result = await handler({})
    assert.deepEqual(ids(result), RECORDS.map((r) => r.id))
})

test('wrong type and over-long values are rejected naming the param', async () => {
    let result = await handler({ product_family: 42 })
    assert.deepEqual(result.structuredContent.records, [])
    assert.match(result.content[0].text, /product_family/)
    result = await handler({ goal: 'x'.repeat(161) })
    assert.deepEqual(result.structuredContent.records, [])
    assert.match(result.content[0].text, /goal/)
})

test('no-match call keeps the same top-level keys', async () => {
    const result = await handler({ product_family: 'Spaceships' })
    assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(result.structuredContent.records, [])
    assert.deepEqual(result.structuredContent.arguments, { product_family: 'Spaceships' })
})

test('product_family filters on its own, case-insensitively', async () => {
    const families = [...new Set(RECORDS.map((r) => r.product_family).filter((v) => !isEmpty(v)))]
    for (const family of families) {
        const want = RECORDS.filter((r) => !isEmpty(r.product_family) && r.product_family.toLowerCase() === family.toLowerCase()).map((r) => r.id)
        const result = await handler({ product_family: family.toUpperCase() })
        assert.deepEqual(ids(result), want)
        for (const r of result.structuredContent.records) assert.ok(!isEmpty(r.product_family))
    }
})

test('goal is context only and never filters', async () => {
    const result = await handler({ goal: 'buy a home' })
    assert.deepEqual(ids(result), RECORDS.map((r) => r.id))
    assert.deepEqual(result.structuredContent.arguments, { goal: 'buy a home' })
})

test('unknown keys are dropped from arguments', async () => {
    const result = await handler({ product_family: 'Loans', foo: 'bar' })
    assert.deepEqual(result.structuredContent.arguments, { product_family: 'Loans' })
})

test('comma-separated product_family selects both families', async () => {
    const result = await handler({ product_family: 'Loans, Credit Cards' })
    const want = RECORDS.filter((r) => ['loans', 'credit cards'].includes(String(r.product_family).toLowerCase())).map((r) => r.id)
    assert.deepEqual(ids(result), want)
    assert.ok(want.length >= 2)
})

test('records are whole objects from the dataset', async () => {
    const result = await handler({ product_family: 'Insurance' })
    for (const r of result.structuredContent.records) {
        assert.deepEqual(r, RECORDS.find((rec) => rec.id === r.id))
    }
})
