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

test('wrong type and too-long card_id are rejected', async () => {
    const res = await handler({ card_id: 5 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_id/)
    const long = await handler({ card_id: 'x'.repeat(121) })
    assert.deepEqual(long.structuredContent.records, [])
    assert.match(long.content[0].text, /card_id/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ card_id: 'apex-card', extra: 1 })
    assert.deepEqual(res.structuredContent.arguments, { card_id: 'apex-card' })
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ card_id: 'no-such-card' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('card_id filters on its own, case-insensitively, returning whole records', async () => {
    for (const rec of DATA) {
        const want = DATA.filter((r) => r.card_id !== null && r.card_id !== '' && String(r.card_id).toLowerCase() === String(rec.card_id).toLowerCase()).map((r) => r.id)
        const res = await handler({ card_id: rec.card_id })
        assert.deepEqual(ids(res), want)
        assert.deepEqual(res.structuredContent.records[0], rec)
    }
    const upper = await handler({ card_id: DATA[2].card_id.toUpperCase() })
    assert.deepEqual(ids(upper), [DATA[2].id])
})

test('records with an empty card_id are never returned', async () => {
    const empty = DATA.filter((r) => r.card_id === null || r.card_id === undefined || r.card_id === '')
    for (const v of ['', 'apex-card']) {
        const res = await handler({ card_id: v })
        for (const r of empty) assert.ok(!ids(res).includes(r.id))
    }
})

test('a comma-separated card_id selects both records', async () => {
    const res = await handler({ card_id: `${DATA[0].card_id}, ${DATA[3].card_id}` })
    assert.deepEqual(ids(res), [DATA[0].id, DATA[3].id])
})

test('compare_options leaves out the viewed record and lists the others in order', async () => {
    const target = DATA[4]
    const res = await handler({ card_id: target.card_id })
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === target.id))
    assert.deepEqual(opts, DATA.filter((r) => r.id !== target.id && r.card_id).map((r) => ({ id: r.id, name: r.name, card_id: r.card_id })))
})

test('rejected and no-match calls still list every compare option', async () => {
    for (const args of [{}, { card_id: 'no-such-card' }]) {
        const res = await handler(args)
        assert.equal(res.structuredContent.compare_options.length, DATA.filter((r) => r.card_id).length)
    }
})
