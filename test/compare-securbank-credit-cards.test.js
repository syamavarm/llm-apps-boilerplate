const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const fixture = require('../fixture.json')
const DATA = require('../actions/compare-securbank-credit-cards/data.json')

const ids = (result) => result.structuredContent.records.map((r) => r.id)

test('data.json matches dataset records', () => {
    assert.deepEqual(DATA, fixture.dataset.records)
})

test('example arguments reproduce the canonical tool result', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(ids(result), example.record_ids)
})

test('content[0] is a text item', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.deepEqual(Object.keys(result.content[0]).sort(), ['text', 'type'])
})

test('missing required credit_card_ids returns no records and names the param', async () => {
    for (const args of [{}, undefined, { credit_card_ids: '' }, { credit_card_ids: null }]) {
        const result = await handler(args)
        assert.deepEqual(result.structuredContent.records, [])
        assert.match(result.content[0].text, /credit_card_ids/)
    }
})

test('wrong type and overlong value are rejected naming the param', async () => {
    const wrongType = await handler({ credit_card_ids: 42 })
    assert.deepEqual(wrongType.structuredContent.records, [])
    assert.match(wrongType.content[0].text, /credit_card_ids/)
    const tooLong = await handler({ credit_card_ids: 'x'.repeat(130) })
    assert.deepEqual(tooLong.structuredContent.records, [])
    assert.match(tooLong.content[0].text, /credit_card_ids/)
})

test('unknown keys are dropped from arguments', async () => {
    const result = await handler({ ...example.arguments, other: 'x' })
    assert.deepEqual(result.structuredContent.arguments, example.arguments)
})

test('no-match call returns the same top-level keys', async () => {
    const result = await handler({ credit_card_ids: 'no-such-card,another-missing-card' })
    assert.deepEqual(result.structuredContent.records, [])
    assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(result).sort(), ['content', 'structuredContent'])
})

test('credit_card_ids filters on credit_card_id alone, case-insensitively', async () => {
    for (const record of DATA) {
        if (record.credit_card_id === null || record.credit_card_id === undefined || record.credit_card_id === '') continue
        const result = await handler({ credit_card_ids: record.credit_card_id.toUpperCase() })
        const want = DATA.filter((r) => typeof r.credit_card_id === 'string' && r.credit_card_id.toLowerCase() === record.credit_card_id.toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(result), want)
        assert.ok(result.structuredContent.records.every((r) => r.credit_card_id))
    }
})

test('records are whole DATA objects', async () => {
    const result = await handler(example.arguments)
    for (const record of result.structuredContent.records) {
        assert.deepEqual(record, DATA.find((r) => r.id === record.id))
    }
})

test('comma-separated value of two card ids selects both', async () => {
    const withId = DATA.filter((r) => r.credit_card_id)
    const a = withId[withId.length - 1]
    const b = withId[2]
    const result = await handler({ credit_card_ids: ` ${a.credit_card_id} , ${b.credit_card_id} ` })
    const want = DATA.filter((r) => r === a || r === b).map((r) => r.id)
    assert.deepEqual(ids(result), want)
    assert.match(result.content[0].text, /2/)
})

test('a single id returns one record with a choose-two hint', async () => {
    const result = await handler({ credit_card_ids: DATA[3].credit_card_id })
    assert.deepEqual(ids(result), [DATA[3].id])
    assert.match(result.content[0].text, /two/)
})
