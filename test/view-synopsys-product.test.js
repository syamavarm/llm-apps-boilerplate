const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-synopsys-product/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-synopsys-product.json')
const DATA = Array.from(require('../actions/view-synopsys-product/data.json'))

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

test('example arguments reproduce eds/view-synopsys-product.json', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required product_id returns no records and names the param', async () => {
    for (const args of [{}, { product_id: '' }, undefined]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /product_id/)
    }
})

test('wrong type for product_id is rejected naming the param', async () => {
    const res = await handler({ product_id: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_id/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call returns the same top-level keys as the example', async () => {
    const res = await handler({ product_id: 'no-such-product' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { product_id: 'no-such-product' })
})

test('product_id filters on its own, case-insensitively, skipping empty fields', async () => {
    const values = [...new Set(DATA.map((r) => r.product_id).filter((v) => !isEmpty(v)))]
    for (const v of values) {
        const want = DATA.filter((r) => !isEmpty(r.product_id) && String(r.product_id).toLowerCase() === v.toLowerCase()).map((r) => r.id)
        const res = await handler({ product_id: v.toUpperCase() })
        assert.deepEqual(res.structuredContent.records.map((r) => r.id), want)
        for (const r of res.structuredContent.records) {
            assert.ok(!isEmpty(r.product_id))
            assert.deepEqual(r, DATA.find((d) => d.id === r.id))
        }
    }
})

test('comma-separated product_id selects both records', async () => {
    const [a, b] = DATA.filter((r) => !isEmpty(r.product_id)).slice(1, 3)
    const res = await handler({ product_id: `${a.product_id}, ${b.product_id}` })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), [a.id, b.id])
})
