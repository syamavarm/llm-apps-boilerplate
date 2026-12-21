const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ids = (sc) => sc.records.map((r) => r.id)

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res.structuredContent), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required card_ids returns no records and names the param', async () => {
    for (const args of [{}, { card_ids: '' }, { card_ids: null }]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /card_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type and over-long card_ids are rejected', async () => {
    const res1 = await handler({ card_ids: 42 })
    assert.deepEqual(res1.structuredContent.records, [])
    assert.match(res1.content[0].text, /card_ids/)
    const res2 = await handler({ card_ids: 'x'.repeat(260) })
    assert.deepEqual(res2.structuredContent.records, [])
    assert.match(res2.content[0].text, /card_ids/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ card_ids: 'no-such-card,another-missing' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { card_ids: 'no-such-card,another-missing' })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('card_ids filters on card_id alone, case-insensitively, never on empty fields', async () => {
    for (const rec of DATA.filter((r) => r.card_id)) {
        const res = await handler({ card_ids: rec.card_id.toUpperCase() })
        const want = DATA.filter((r) => typeof r.card_id === 'string' && r.card_id.toLowerCase() === rec.card_id.toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(res.structuredContent), want)
        for (const r of res.structuredContent.records) assert.ok(r.card_id)
        assert.ok(res.structuredContent.records.every((r) => DATA.includes(r) || DATA.some((d) => d.id === r.id)))
    }
})

test('comma-separated card_ids select both records, in dataset order, as whole objects', async () => {
    const a = DATA[3]
    const b = DATA[8]
    const res = await handler({ card_ids: ` ${b.card_id} , ${a.card_id}` })
    assert.deepEqual(ids(res.structuredContent), [a.id, b.id])
    assert.deepEqual(res.structuredContent.records, [a, b])
    assert.match(res.content[0].text, /2/)
})

test('result has only arguments and records', async () => {
    const res = await handler({ card_ids: DATA[0].card_id })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
    assert.equal(res.structuredContent.records.length, 1)
})
