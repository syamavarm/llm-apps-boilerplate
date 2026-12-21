const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-securbank-credit-card.json')
const DATA = require('../actions/view-securbank-credit-card/data.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content is a single text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content.length, 1)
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

test('wrong type and overlong card_id are rejected', async () => {
    let res = await handler({ card_id: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_id/)
    res = await handler({ card_id: 'x'.repeat(129) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_id/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ card_id: 'no-such-card' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { card_id: 'no-such-card' })
    assert.equal(res.structuredContent.compare_options.length, DATA.filter((r) => r.card_id).length)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ card_id: 'apex-card', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { card_id: 'apex-card' })
})

test('card_id filters on its own, case-insensitively, returning whole records', async () => {
    for (const record of DATA) {
        const res = await handler({ card_id: record.card_id.toUpperCase() })
        assert.deepEqual(res.structuredContent.records, [record])
    }
})

test('a record with an empty card_id is never returned for card_id alone', async () => {
    const empties = DATA.filter((r) => r.card_id === null || r.card_id === undefined || r.card_id === '')
    const res = await handler({ card_id: 'apex-card' })
    for (const r of empties) assert.ok(!ids(res).includes(r.id))
    const blank = await handler({ card_id: ' ' })
    assert.deepEqual(blank.structuredContent.records, [])
})

test('comma-separated card_id selects both records in data order', async () => {
    const [a, b] = [DATA[2], DATA[0]]
    const res = await handler({ card_id: `${a.card_id}, ${b.card_id}` })
    assert.deepEqual(ids(res), [DATA[0].id, DATA[2].id])
})

test('compare_options leaves out the selected record', async () => {
    const other = DATA[3]
    const res = await handler({ card_id: other.card_id })
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === other.id))
    assert.deepEqual(opts, DATA.filter((r) => r.id !== other.id && r.card_id)
        .map((r) => ({ id: r.id, name: r.name, card_id: r.card_id })))
})
