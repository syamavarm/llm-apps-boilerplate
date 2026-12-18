const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-securbank-credit-card.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const FIELD = 'credit_card_id'
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example call matches eds/view-securbank-credit-card.json', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required credit_card_id returns no records and names the param', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.match(res.content[0].text, /credit_card_id/)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.equal(res.structuredContent.compare_options.length, DATA.length)
})

test('wrong type and too-long value are rejected naming the param', async () => {
    for (const bad of [42, 'x'.repeat(129)]) {
        const res = await handler({ credit_card_id: bad })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /credit_card_id/)
    }
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call returns the same top-level keys', async () => {
    const res = await handler({ credit_card_id: 'no-such-card' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('credit_card_id filters on its own, case-insensitively, for every record', async () => {
    for (const r of DATA) {
        const want = DATA.filter((d) => d[FIELD] !== null && d[FIELD] !== '' &&
            String(d[FIELD]).toLowerCase() === String(r[FIELD]).toLowerCase()).map((d) => d.id)
        const res = await handler({ credit_card_id: String(r[FIELD]).toUpperCase() })
        assert.deepEqual(ids(res), want)
        for (const rec of res.structuredContent.records) {
            assert.deepEqual(rec, DATA.find((d) => d.id === rec.id))
        }
    }
})

test('a record whose bound field is empty is never returned', async () => {
    const res = await handler({ credit_card_id: DATA.map((r) => r[FIELD]).filter(Boolean).join(',') })
    for (const rec of res.structuredContent.records) {
        assert.ok(rec[FIELD] !== null && rec[FIELD] !== '' && rec[FIELD] !== undefined)
    }
})

test('comma-separated value selects both records', async () => {
    const [a, b] = DATA
    const res = await handler({ credit_card_id: `${a[FIELD]}, ${b[FIELD]}` })
    assert.deepEqual(ids(res), [a.id, b.id])
    assert.match(res.content[0].text, /2/)
})

test('compare_options for another record leave that record out', async () => {
    const other = DATA[1]
    const res = await handler({ credit_card_id: other[FIELD] })
    assert.deepEqual(ids(res), [other.id])
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === other.id))
    assert.deepEqual(opts, DATA.filter((d) => d.id !== other.id && d[FIELD])
        .map((d) => ({ id: d.id, name: d.name, [FIELD]: d[FIELD] })))
})
