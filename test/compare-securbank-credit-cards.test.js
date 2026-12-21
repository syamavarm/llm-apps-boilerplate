const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing card_ids returns no records and names the param', async () => {
    for (const args of [{}, { card_ids: '' }, undefined]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /card_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type and over-long card_ids are rejected naming the param', async () => {
    let res = await handler({ card_ids: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_ids/)
    res = await handler({ card_ids: 'a'.repeat(261) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_ids/)
})

test('no-match call keeps the example top-level keys', async () => {
    const res = await handler({ card_ids: 'no-such-card' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.arguments, { card_ids: 'no-such-card' })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('card_ids filters on card_id alone, case-insensitively, returning whole records', async () => {
    for (const rec of DATA) {
        const res = await handler({ card_ids: rec.card_id.toUpperCase() })
        const want = DATA.filter((r) => r.card_id && r.card_id.toLowerCase() === rec.card_id.toLowerCase())
        assert.deepEqual(res.structuredContent.records, want)
    }
})

test('a record with an empty card_id is never returned for card_ids alone', async () => {
    const res = await handler({ card_ids: DATA.map((r) => r.card_id).filter(Boolean).join(',') })
    for (const r of res.structuredContent.records) {
        assert.ok(r.card_id !== null && r.card_id !== undefined && r.card_id !== '')
    }
    const empties = DATA.filter((r) => r.card_id === null || r.card_id === undefined || r.card_id === '')
    for (const e of empties) assert.ok(!ids(res).includes(e.id))
})

test('a comma-separated pair selects both cards, in argument order', async () => {
    const a = DATA[3]
    const b = DATA[1]
    const res = await handler({ card_ids: ` ${a.card_id} , ${b.card_id} ` })
    assert.deepEqual(ids(res), [a.id, b.id])
    assert.match(res.content[0].text, /2/)
})

test('fewer or more than two matches still return records and say two are needed', async () => {
    let res = await handler({ card_ids: DATA[0].card_id })
    assert.equal(res.structuredContent.records.length, 1)
    assert.match(res.content[0].text, /exactly two/)
    res = await handler({ card_ids: DATA.slice(0, 3).map((r) => r.card_id).join(',') })
    assert.equal(res.structuredContent.records.length, 3)
    assert.match(res.content[0].text, /exactly two/)
})
