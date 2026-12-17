const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-credit-card.json')
const DATA = require('../actions/view-credit-card/data.json')

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const ids = (res) => res.structuredContent.records.map((r) => r.id)
const optionsFor = (recordIds) => DATA
    .filter((r) => !recordIds.includes(r.id) && !isEmpty(r.credit_card_id))
    .map((r) => ({ id: r.id, name: r.name, credit_card_id: r.credit_card_id }))

test('example arguments reproduce the canonical tool result', async () => {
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
    assert.deepEqual(res.structuredContent.compare_options, optionsFor([]))
})

test('wrong type and over-long values are rejected naming the param', async () => {
    const r1 = await handler({ credit_card_id: 42 })
    assert.deepEqual(r1.structuredContent.records, [])
    assert.match(r1.content[0].text, /credit_card_id/)
    const r2 = await handler({ credit_card_id: 'x'.repeat(129) })
    assert.deepEqual(r2.structuredContent.records, [])
    assert.match(r2.content[0].text, /credit_card_id/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'nope' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ credit_card_id: 'not-a-card' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.compare_options, optionsFor([]))
})

test('credit_card_id filters on its own, case-insensitively, for every record', async () => {
    for (const rec of DATA) {
        if (isEmpty(rec.credit_card_id)) continue
        const want = DATA.filter((r) => !isEmpty(r.credit_card_id)
            && r.credit_card_id.toLowerCase() === rec.credit_card_id.toLowerCase()).map((r) => r.id)
        const res = await handler({ credit_card_id: rec.credit_card_id.toUpperCase() })
        assert.deepEqual(ids(res), want)
        for (const r of res.structuredContent.records) {
            assert.ok(!isEmpty(r.credit_card_id))
            assert.deepEqual(r, DATA.find((d) => d.id === r.id))
        }
    }
})

test('comma-separated value selects both records', async () => {
    const [a, b] = DATA.filter((r) => !isEmpty(r.credit_card_id)).slice(0, 2)
    const res = await handler({ credit_card_id: `${a.credit_card_id}, ${b.credit_card_id}` })
    assert.deepEqual(ids(res), [a.id, b.id])
})

test('compare_options leaves out the viewed record', async () => {
    const other = DATA[DATA.length - 1]
    const res = await handler({ credit_card_id: other.credit_card_id })
    assert.deepEqual(ids(res), [other.id])
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === other.id))
    assert.deepEqual(opts, optionsFor([other.id]))
})
