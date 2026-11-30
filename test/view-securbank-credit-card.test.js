const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-securbank-credit-card.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const ids = (sc) => sc.records.map((r) => r.id)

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

test('missing card_id returns no records and names the param', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.match(res.content[0].text, /card_id/)
    assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
})

test('non-string card_id is rejected naming the param', async () => {
    const res = await handler({ card_id: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_id/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ card_id: 'no-such-card' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
    assert.equal(res.structuredContent.compare_options.length, RECORDS.length)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ card_id: 'apex-card', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { card_id: 'apex-card' })
})

test('card_id filters on its own, case-insensitively, returning whole records', async () => {
    for (const r of RECORDS) {
        const res = await handler({ card_id: r.card_id.toUpperCase() })
        assert.deepEqual(res.structuredContent.records, [r])
    }
})

test('comma-separated card_id selects both records', async () => {
    const [a, , c] = RECORDS
    const res = await handler({ card_id: `${a.card_id}, ${c.card_id}` })
    assert.deepEqual(ids(res.structuredContent), [a.id, c.id])
})

test('compare_options for another record leave that record out', async () => {
    const other = RECORDS[3]
    const res = await handler({ card_id: other.card_id })
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === other.id))
    assert.deepEqual(opts, RECORDS.filter((r) => r.id !== other.id)
        .map((r) => ({ id: r.id, name: r.name, card_id: r.card_id })))
})
