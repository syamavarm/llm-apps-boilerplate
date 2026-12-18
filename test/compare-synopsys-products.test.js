const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-synopsys-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-synopsys-products.json')
const DATA = require('../actions/compare-synopsys-products/data.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)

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

test('missing required product_ids returns no records and names the param', async () => {
    for (const args of [{}, { product_ids: '' }, undefined]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /product_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type for product_ids is rejected', async () => {
    const res = await handler({ product_ids: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_ids/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ product_ids: 'no-such-product,another-missing' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('product_ids filters on product_id alone, case-insensitively', async () => {
    const target = DATA.find((r) => r.product_id)
    const res = await handler({ product_ids: target.product_id.toUpperCase() })
    const want = DATA.filter((r) => typeof r.product_id === 'string'
        && r.product_id.toLowerCase() === target.product_id.toLowerCase()).map((r) => r.id)
    assert.deepEqual(ids(res), want)
    for (const r of res.structuredContent.records) assert.ok(r.product_id)
    // Records with an empty product_id are never returned.
    const empties = DATA.filter((r) => r.product_id === null || r.product_id === undefined || r.product_id === '')
    for (const e of empties) assert.ok(!ids(res).includes(e.id))
})

test('records are whole objects from the dataset', async () => {
    const res = await handler(example.arguments)
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})

test('a comma-separated value of two product ids selects both, in argument order', async () => {
    const a = DATA[DATA.length - 1]
    const b = DATA[2]
    const res = await handler({ product_ids: `${a.product_id}, ${b.product_id}` })
    assert.deepEqual(ids(res), [a.id, b.id])
    assert.match(res.content[0].text, /2/)
})

test('one match returns that record only', async () => {
    const a = DATA[4]
    const res = await handler({ product_ids: `${a.product_id},no-such-product` })
    assert.deepEqual(ids(res), [a.id])
})
