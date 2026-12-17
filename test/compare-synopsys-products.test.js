const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-synopsys-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-synopsys-products.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)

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

test('missing required product_ids returns no records and names the param', async () => {
    for (const args of [{}, { product_ids: '' }, { product_ids: null }, undefined]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /product_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
    }
})

test('wrong type or overlong product_ids is rejected naming the param', async () => {
    let res = await handler({ product_ids: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_ids/)
    res = await handler({ product_ids: 'a'.repeat(482) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_ids/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ product_ids: 'no-such-product,another-missing' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('product_ids filters on product_id alone, case-insensitively', async () => {
    const target = RECORDS[3]
    const res = await handler({ product_ids: target.product_id.toUpperCase() })
    assert.deepEqual(ids(res), [target.id])
    assert.equal(res.structuredContent.records[0], require('../actions/compare-synopsys-products/data.json')[3])
    const withEmpty = RECORDS.filter((r) => r.product_id === null || r.product_id === '')
    for (const r of withEmpty) assert.ok(!ids(res).includes(r.id))
    for (const r of res.structuredContent.records) assert.ok(r.product_id)
})

test('comma-separated product_ids selects both records in argument order', async () => {
    const a = RECORDS[4]
    const b = RECORDS[9]
    let res = await handler({ product_ids: `${a.product_id}, ${b.product_id}` })
    assert.deepEqual(ids(res), [a.id, b.id])
    assert.match(res.content[0].text, /2/)
    res = await handler({ product_ids: `${b.product_id},${a.product_id}` })
    assert.deepEqual(ids(res), [b.id, a.id])
})

test('records are whole dataset objects', async () => {
    const res = await handler(example.arguments)
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, RECORDS.find((x) => x.id === r.id))
    }
})
