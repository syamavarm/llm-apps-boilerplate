const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/compare-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/compare-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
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
    for (const args of [{}, undefined, { credit_card_ids: '' }]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /credit_card_ids/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('wrong type and over-long values are rejected naming the param', async () => {
    for (const value of [42, ['apex-card'], 'x'.repeat(194)]) {
        const res = await handler({ credit_card_ids: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /credit_card_ids/)
    }
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, bogus: 'x' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ credit_card_ids: 'no-such-card,other-missing' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('credit_card_ids filters on credit_card_id alone, case-insensitively', async () => {
    for (const record of DATA) {
        if (record.credit_card_id === null || record.credit_card_id === '') continue
        const res = await handler({ credit_card_ids: record.credit_card_id.toUpperCase() })
        const want = DATA.filter((r) => typeof r.credit_card_id === 'string'
            && r.credit_card_id.toLowerCase() === record.credit_card_id.toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(res), want)
        for (const r of res.structuredContent.records) {
            assert.ok(r.credit_card_id !== null && r.credit_card_id !== '')
        }
    }
})

test('records are whole dataset objects', async () => {
    const res = await handler({ credit_card_ids: 'rewards-card,low-fee-card' })
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})

test('only one bound param, so the relaxed multi-param fallback does not apply', () => {
    assert.equal(Object.keys(fixture.action.params_binding).length, 1)
})

test('comma-separated value of two card ids selects both, in dataset order', async () => {
    const a = DATA[4]
    const b = DATA[2]
    const res = await handler({ credit_card_ids: `${a.credit_card_id}, ${b.credit_card_id}` })
    const want = DATA.filter((r) => r.id === a.id || r.id === b.id).map((r) => r.id)
    assert.deepEqual(ids(res), want)
    assert.equal(res.structuredContent.records.length, 2)
})

test('no compare_options, since the example sets no compare_field', async () => {
    assert.equal(example.compare_field, undefined)
    const res = await handler({ credit_card_ids: 'low-rate-card,the-ultimate-card' })
    assert.equal('compare_options' in res.structuredContent, false)
})
