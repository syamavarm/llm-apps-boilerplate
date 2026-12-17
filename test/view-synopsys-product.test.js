const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-synopsys-product/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-synopsys-product.json')
const DATA = require('../actions/view-synopsys-product/data.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content is a single text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content.length, 1)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required product_id returns no records and names the param', async () => {
    for (const args of [{}, { cart_id: 'abc' }, { product_id: '' }]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /product_id/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
    const noArgs = await handler()
    assert.deepEqual(noArgs.structuredContent.records, [])
})

test('wrong type and over-long product_id are rejected naming the param', async () => {
    const res = await handler({ product_id: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_id/)
    const long = await handler({ product_id: 'x'.repeat(241) })
    assert.deepEqual(long.structuredContent.records, [])
    assert.match(long.content[0].text, /product_id/)
})

test('no-match call returns the same top-level keys as the example', async () => {
    const res = await handler({ product_id: 'does-not-exist' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.equal(res.structuredContent.compare_options.length, DATA.filter((r) => r.product_id).length)
})

test('unknown keys are dropped and unbound cart_id does not filter', async () => {
    const res = await handler({ product_id: 'vcs', cart_id: 'c-1', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { product_id: 'vcs', cart_id: 'c-1' })
    assert.deepEqual(ids(res), DATA.filter((r) => r.product_id === 'vcs').map((r) => r.id))
})

test('product_id filters on its own, case-insensitively, returning whole records', async () => {
    for (const rec of DATA) {
        const res = await handler({ product_id: rec.product_id.toUpperCase() })
        const want = DATA.filter((r) => r.product_id && r.product_id.toLowerCase() === rec.product_id.toLowerCase())
        assert.deepEqual(res.structuredContent.records, want)
    }
})

test('records with an empty product_id are never returned', async () => {
    const res = await handler({ product_id: 'fusion-compiler,ddr' })
    for (const r of res.structuredContent.records) {
        assert.ok(r.product_id !== null && r.product_id !== '' && r.product_id !== undefined)
    }
})

test('comma-separated product_id selects both records', async () => {
    const a = DATA[0]
    const b = DATA[5]
    const res = await handler({ product_id: `${a.product_id}, ${b.product_id}` })
    assert.deepEqual(ids(res), DATA.filter((r) => r === a || r === b).map((r) => r.id))
})

test('compare_options for another record leave that record out', async () => {
    const target = DATA[3]
    const res = await handler({ product_id: target.product_id })
    assert.deepEqual(ids(res), [target.id])
    const optIds = res.structuredContent.compare_options.map((o) => o.id)
    assert.ok(!optIds.includes(target.id))
    assert.deepEqual(optIds, DATA.filter((r) => r !== target && r.product_id).map((r) => r.id))
    for (const o of res.structuredContent.compare_options) {
        assert.deepEqual(Object.keys(o).sort(), ['id', 'name', 'product_id'])
    }
})
