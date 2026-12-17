const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const ids = (res) => res.structuredContent.records.map((r) => r.id)
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required card_ids returns no records and names the param', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: [] })
    assert.match(res.content[0].text, /card_ids/)
    const blank = await handler({ card_ids: '' })
    assert.deepEqual(blank.structuredContent.records, [])
    assert.match(blank.content[0].text, /card_ids/)
})

test('wrong type and over-long card_ids are rejected naming the param', async () => {
    const res = await handler({ card_ids: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_ids/)
    const long = await handler({ card_ids: 'x'.repeat(162) })
    assert.deepEqual(long.structuredContent.records, [])
    assert.match(long.content[0].text, /card_ids/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'nope' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ card_ids: 'not-a-card,also-missing' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
    assert.deepEqual(res.structuredContent.records, [])
})

test('card_ids filters on card_id alone, case-insensitively, excluding empty card_id', async () => {
    for (const record of RECORDS.filter((r) => !isEmpty(r.card_id))) {
        const res = await handler({ card_ids: record.card_id.toUpperCase() })
        const want = RECORDS.filter((r) => !isEmpty(r.card_id) &&
            r.card_id.toLowerCase() === record.card_id.toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(res), want)
        for (const r of res.structuredContent.records) assert.ok(!isEmpty(r.card_id))
    }
    const emptyIds = RECORDS.filter((r) => isEmpty(r.card_id)).map((r) => r.id)
    const res = await handler({ card_ids: RECORDS.map((r) => r.card_id).filter(Boolean).join(',') })
    for (const id of emptyIds) assert.ok(!ids(res).includes(id))
})

test('a comma-separated pair of card ids selects both records as whole objects', async () => {
    const a = RECORDS[3]
    const b = RECORDS[5]
    const res = await handler({ card_ids: ` ${b.card_id} , ${a.card_id} ` })
    assert.deepEqual(ids(res), RECORDS.filter((r) => r === a || r === b).map((r) => r.id))
    assert.deepEqual(res.structuredContent.records, [a, b])
    assert.match(res.content[0].text, /2/)
})
