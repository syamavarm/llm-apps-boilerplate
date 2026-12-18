const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const FIELD = fixture.action.params_binding.credit_card_ids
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

test('missing required credit_card_ids returns no records and names the param', async () => {
    for (const args of [{}, { credit_card_ids: '' }, undefined]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /credit_card_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
    }
})

test('wrong type and over-long values are rejected naming the param', async () => {
    let res = await handler({ credit_card_ids: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /credit_card_ids/)
    res = await handler({ credit_card_ids: 'x'.repeat(196) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /credit_card_ids/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ credit_card_ids: 'no-such-card, another-missing-card' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.equal(typeof res.content[0].text, 'string')
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('the bound param filters on its own, case-insensitively', async () => {
    for (const rec of RECORDS.filter((r) => r[FIELD])) {
        const res = await handler({ credit_card_ids: rec[FIELD].toUpperCase() })
        const want = RECORDS.filter((r) => String(r[FIELD] || '').toLowerCase() === rec[FIELD].toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(res), want)
        assert.ok(res.structuredContent.records.every((r) => r[FIELD]))
    }
})

test('records with an empty bound field are never returned', async () => {
    const all = RECORDS.map((r) => r[FIELD]).filter(Boolean).join(',')
    const res = await handler({ credit_card_ids: all })
    assert.ok(res.structuredContent.records.every((r) => r[FIELD] !== null && r[FIELD] !== '' && r[FIELD] !== undefined))
})

test('a comma-separated value of two record values selects both records', async () => {
    const [a, b] = RECORDS.slice(2, 4)
    const res = await handler({ credit_card_ids: ` ${a[FIELD]} ,${b[FIELD]} ` })
    assert.deepEqual(ids(res), [a.id, b.id])
    assert.equal(res.content[0].text, 'Comparing 2 SecurBank credit cards side by side.')
})

test('returned records are whole dataset objects', async () => {
    const res = await handler(example.arguments)
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, RECORDS.find((x) => x.id === r.id))
    }
})
