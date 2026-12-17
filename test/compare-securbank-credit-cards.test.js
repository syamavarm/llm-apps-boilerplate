const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const FIELD = fixture.action.params_binding.credit_card_ids
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

test('example arguments reproduce the canonical tool result', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a text block', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.ok(result.content[0].text.length > 0)
})

test('missing required credit_card_ids returns no records and names the param', async () => {
    for (const args of [{}, { credit_card_ids: '' }, { credit_card_ids: null }, undefined]) {
        const result = await handler(args)
        assert.deepEqual(result.structuredContent.records, [])
        assert.ok(result.content[0].text.includes('credit_card_ids'))
        assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type and over-long values are rejected naming the param', async () => {
    for (const value of [42, ['apex-card'], 'a'.repeat(258)]) {
        const result = await handler({ credit_card_ids: value })
        assert.deepEqual(result.structuredContent.records, [])
        assert.ok(result.content[0].text.includes('credit_card_ids'))
    }
})

test('unknown keys are dropped from arguments', async () => {
    const result = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(result.structuredContent.arguments, example.arguments)
})

test('no-match call returns the same top-level keys with empty records', async () => {
    const result = await handler({ credit_card_ids: 'no-such-card,another-missing-card' })
    assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(result.structuredContent.records, [])
    assert.equal(result.content[0].type, 'text')
})

test('credit_card_ids filters on credit_card_id alone, case-insensitively', async () => {
    for (const record of DATA.filter((r) => !isEmpty(r[FIELD]))) {
        const result = await handler({ credit_card_ids: record[FIELD] })
        const want = DATA.filter((r) => !isEmpty(r[FIELD]) && String(r[FIELD]).toLowerCase() === String(record[FIELD]).toLowerCase())
        assert.deepEqual(result.structuredContent.records, want)
        const upper = await handler({ credit_card_ids: String(record[FIELD]).toUpperCase() })
        assert.deepEqual(upper.structuredContent.records, want)
        for (const r of result.structuredContent.records) assert.ok(!isEmpty(r[FIELD]))
    }
})

test('records are whole dataset objects', async () => {
    const result = await handler(example.arguments)
    for (const r of result.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})

test('comma-separated value of two ids selects both records', async () => {
    const [a, b] = [DATA[2], DATA[4]]
    const result = await handler({ credit_card_ids: ` ${b[FIELD]} , ${a[FIELD]} ` })
    const want = DATA.filter((r) => r[FIELD] === a[FIELD] || r[FIELD] === b[FIELD])
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), want.map((r) => r.id))
    assert.equal(result.structuredContent.records.length, 2)
})

test('one known id and one unknown id returns only the known card', async () => {
    const result = await handler({ credit_card_ids: `${DATA[0][FIELD]},unknown-card` })
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), [DATA[0].id])
})
