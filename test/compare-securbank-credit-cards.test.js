const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const DATA = require('../actions/compare-securbank-credit-cards/data.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing card_ids returns no records and names the param', async () => {
    for (const args of [{}, undefined, { card_ids: '' }]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /card_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type for card_ids is rejected and named', async () => {
    const res = await handler({ card_ids: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { card_ids: 42 })
    assert.match(res.content[0].text, /card_ids/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ card_ids: 'not-a-card' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.arguments, { card_ids: 'not-a-card' })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ card_ids: 'apex-card,rewards-card', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { card_ids: 'apex-card,rewards-card' })
})

test('card_ids filters on card_id alone, case-insensitively', async () => {
    const res = await handler({ card_ids: 'LOW-RATE-CARD' })
    assert.deepEqual(ids(res), ['credit-cards-4'])
    assert.deepEqual(res.structuredContent.records[0], DATA[3])
})

test('comma-separated card_ids selects both records as whole objects', async () => {
    const res = await handler({ card_ids: 'rewards-card, the-ultimate-card' })
    assert.deepEqual(ids(res), ['credit-cards-3', 'credit-cards-6'])
    assert.deepEqual(res.structuredContent.records, [DATA[2], DATA[5]])
    assert.match(res.content[0].text, /2/)
})

test('content never lists record names', async () => {
    const res = await handler(example.arguments)
    for (const r of res.structuredContent.records) assert.ok(!res.content[0].text.includes(r.name))
})

test('no compare_options key, matching the canonical result', async () => {
    const res = await handler({ card_ids: 'low-fee-card,apex-card' })
    assert.equal('compare_options' in res.structuredContent, false)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
})
