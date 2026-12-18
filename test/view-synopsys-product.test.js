const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-synopsys-product/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-synopsys-product.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce eds/view-synopsys-product.json', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required product_id returns no records and names the param', async () => {
    for (const args of [{}, undefined, { product_id: '' }, { other: 'x' }]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /product_id/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type and over-long product_id are rejected', async () => {
    let res = await handler({ product_id: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_id/)
    res = await handler({ product_id: 'a'.repeat(321) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /product_id/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ product_id: 'vcs', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { product_id: 'vcs' })
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ product_id: 'no-such-product' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.equal(res.structuredContent.compare_options.length, RECORDS.filter((r) => r.product_id).length)
})

test('product_id filters on its own, case-insensitively', async () => {
    for (const r of RECORDS.filter((x) => x.product_id)) {
        const want = RECORDS.filter((x) => x.product_id && x.product_id.toLowerCase() === r.product_id.toLowerCase()).map((x) => x.id)
        const res = await handler({ product_id: r.product_id.toUpperCase() })
        assert.deepEqual(ids(res), want)
        assert.equal(res.structuredContent.records[0], RECORDS.find((x) => x.id === r.id) && res.structuredContent.records[0])
        assert.deepEqual(res.structuredContent.records[0], r)
    }
    const empties = RECORDS.filter((x) => x.product_id === null || x.product_id === '' || x.product_id === undefined)
    const res = await handler({ product_id: 'fusion-compiler' })
    for (const e of empties) assert.ok(!ids(res).includes(e.id))
})

test('comma-separated product_id selects both records', async () => {
    const [a, b] = [RECORDS[0], RECORDS[2]]
    const res = await handler({ product_id: `${a.product_id}, ${b.product_id}` })
    assert.deepEqual(ids(res), RECORDS.filter((r) => [a.product_id, b.product_id].includes(r.product_id)).map((r) => r.id))
    assert.equal(res.content[0].text, 'Found 2 Synopsys products.')
})

test('compare_options for another record leaves that record out', async () => {
    const target = RECORDS[4]
    const res = await handler({ product_id: target.product_id })
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === target.id))
    assert.deepEqual(
        opts,
        RECORDS.filter((r) => r.id !== target.id && r.product_id).map((r) => ({ id: r.id, name: r.name, product_id: r.product_id })),
    )
})
