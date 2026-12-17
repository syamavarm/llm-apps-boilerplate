const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const DATA = require('../actions/compare-securbank-credit-cards/data.json')
const fixture = require('../fixture.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('data.json is the fixture dataset verbatim', () => {
    assert.deepEqual(DATA, fixture.dataset.records)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required card_ids returns no records and names the param', async () => {
    for (const args of [{}, { card_ids: '' }, { card_ids: null }, undefined]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /card_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
    }
})

test('wrong type and over-long card_ids are rejected naming the param', async () => {
    const bad = await handler({ card_ids: 42 })
    assert.deepEqual(bad.structuredContent.records, [])
    assert.match(bad.content[0].text, /card_ids/)
    const long = await handler({ card_ids: 'x'.repeat(161) })
    assert.deepEqual(long.structuredContent.records, [])
    assert.match(long.content[0].text, /card_ids/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'nope' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call keeps the example top-level keys', async () => {
    const res = await handler({ card_ids: 'no-such-card' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.arguments, { card_ids: 'no-such-card' })
})

test('card_ids filters on card_id alone, case-insensitively, skipping empty fields', async () => {
    for (const rec of DATA.filter((r) => r.card_id)) {
        const res = await handler({ card_ids: rec.card_id.toUpperCase() })
        const want = DATA.filter((r) => r.card_id && r.card_id.toLowerCase() === rec.card_id.toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(res), want)
    }
    const res = await handler({ card_ids: '' })
    assert.ok(res.structuredContent.records.every((r) => r.card_id))
})

test('records are whole objects from the dataset', async () => {
    const res = await handler(example.arguments)
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})

test('a comma-separated pair of card ids selects both cards in dataset order', async () => {
    const [a, b] = [DATA[DATA.length - 1], DATA[2]]
    const res = await handler({ card_ids: ` ${a.card_id} , ${b.card_id} ` })
    const want = DATA.filter((r) => r.card_id === a.card_id || r.card_id === b.card_id).map((r) => r.id)
    assert.deepEqual(ids(res), want)
    assert.equal(res.structuredContent.records.length, 2)
})

test('content never lists record names', async () => {
    const res = await handler(example.arguments)
    for (const r of res.structuredContent.records) assert.ok(!res.content[0].text.includes(r.name))
})
