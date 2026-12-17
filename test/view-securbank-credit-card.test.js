const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-securbank-credit-card.json')
const DATA = require('../actions/view-securbank-credit-card/data.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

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

test('missing required card_id returns no records and names the param', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.match(res.content[0].text, /card_id/)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('wrong type and over-long card_id are rejected naming the param', async () => {
    const bad = await handler({ card_id: 42 })
    assert.deepEqual(bad.structuredContent.records, [])
    assert.match(bad.content[0].text, /card_id/)
    const long = await handler({ card_id: 'x'.repeat(129) })
    assert.deepEqual(long.structuredContent.records, [])
    assert.match(long.content[0].text, /card_id/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'nope' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call returns the same top-level keys as the example', async () => {
    const res = await handler({ card_id: 'no-such-card' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.equal(res.structuredContent.compare_options.length, DATA.filter((r) => !isEmpty(r.card_id)).length)
})

test('card_id filters on its own, case-insensitively, and skips empty fields', async () => {
    for (const rec of DATA.filter((r) => !isEmpty(r.card_id))) {
        const want = DATA.filter((r) => !isEmpty(r.card_id) &&
            String(r.card_id).toLowerCase() === rec.card_id.toLowerCase()).map((r) => r.id)
        const res = await handler({ card_id: rec.card_id.toUpperCase() })
        assert.deepEqual(ids(res), want)
        for (const r of res.structuredContent.records) {
            assert.ok(!isEmpty(r.card_id))
            assert.ok(DATA.includes(r) || DATA.some((d) => d.id === r.id))
        }
    }
})

test('comma-separated card_id selects both records', async () => {
    const [a, b] = DATA.filter((r) => !isEmpty(r.card_id))
    const res = await handler({ card_id: `${a.card_id}, ${b.card_id}` })
    assert.deepEqual(ids(res), [a.id, b.id])
})

test('compare_options leave the selected card out', async () => {
    const other = DATA.filter((r) => !isEmpty(r.card_id))[1]
    const res = await handler({ card_id: other.card_id })
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === other.id))
    assert.deepEqual(opts, DATA.filter((r) => r.id !== other.id && !isEmpty(r.card_id))
        .map((r) => ({ id: r.id, name: r.name, card_id: r.card_id })))
})
