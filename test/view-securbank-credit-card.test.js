const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-securbank-credit-card.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required card_id returns no records and names the param', async () => {
    for (const args of [{}, { card_id: '' }, undefined]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /card_id/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type and over-long card_id are rejected naming the param', async () => {
    for (const card_id of [42, 'x'.repeat(161)]) {
        const res = await handler({ card_id })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /card_id/)
    }
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ card_id: 'apex-card', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { card_id: 'apex-card' })
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ card_id: 'no-such-card' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.equal(res.structuredContent.compare_options.length, DATA.filter((r) => r.card_id).length)
})

test('card_id filters on its own, case-insensitively, returning whole records', async () => {
    for (const rec of DATA) {
        const res = await handler({ card_id: rec.card_id.toUpperCase() })
        const want = DATA.filter((r) => r.card_id && r.card_id.toLowerCase() === rec.card_id.toLowerCase())
        assert.deepEqual(res.structuredContent.records, want)
        assert.equal(res.structuredContent.records.every((r) => r.card_id), true)
    }
})

test('comma-separated card_id selects both records', async () => {
    const [a, b] = [DATA[2], DATA[6]]
    const res = await handler({ card_id: `${a.card_id}, ${b.card_id}` })
    assert.deepEqual(ids(res), [a.id, b.id])
})

test('compare_options leave the viewed record out, in DATA order', async () => {
    const rec = DATA[4]
    const res = await handler({ card_id: rec.card_id })
    const opts = res.structuredContent.compare_options
    assert.equal(opts.some((o) => o.id === rec.id), false)
    assert.deepEqual(opts, DATA.filter((r) => r.id !== rec.id && r.card_id)
        .map((r) => ({ id: r.id, name: r.name, card_id: r.card_id })))
})
