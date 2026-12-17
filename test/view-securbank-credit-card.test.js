const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-securbank-credit-card.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const ids = (res) => res.structuredContent.records.map((r) => r.id)
const expectedOptions = (selectedIds) => DATA
    .filter((r) => !selectedIds.includes(r.id) && !isEmpty(r.credit_card_id))
    .map((r) => ({ id: r.id, name: r.name, credit_card_id: r.credit_card_id }))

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

test('missing required credit_card_id returns no records and names the param', async () => {
    for (const args of [{}, undefined, { credit_card_id: '' }, { credit_card_id: null }]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /credit_card_id/)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(res.structuredContent.compare_options, expectedOptions([]))
    }
})

test('wrong type and overlong values are rejected naming the param', async () => {
    for (const value of [42, ['apex-card'], 'x'.repeat(129)]) {
        const res = await handler({ credit_card_id: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, /credit_card_id/)
    }
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ credit_card_id: 'apex-card', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { credit_card_id: 'apex-card' })
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ credit_card_id: 'no-such-card' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
    assert.deepEqual(res.structuredContent.compare_options, expectedOptions([]))
})

test('credit_card_id filters on its own for every record, case-insensitively', async () => {
    for (const record of DATA.filter((r) => !isEmpty(r.credit_card_id))) {
        const want = DATA.filter((r) => !isEmpty(r.credit_card_id) &&
            String(r.credit_card_id).toLowerCase() === String(record.credit_card_id).toLowerCase()).map((r) => r.id)
        const res = await handler({ credit_card_id: record.credit_card_id.toUpperCase() })
        assert.deepEqual(ids(res), want)
        for (const r of res.structuredContent.records) {
            assert.ok(!isEmpty(r.credit_card_id), 'record with empty bound field returned')
            assert.deepEqual(r, DATA.find((d) => d.id === r.id))
        }
    }
})

test('a comma-separated value selects both records', async () => {
    const [a, b] = DATA.filter((r) => !isEmpty(r.credit_card_id))
    const res = await handler({ credit_card_id: `${a.credit_card_id}, ${b.credit_card_id}` })
    assert.deepEqual(ids(res), [a.id, b.id])
})

test('compare_options for another card leave that card out', async () => {
    const other = DATA[DATA.length - 1]
    const res = await handler({ credit_card_id: other.credit_card_id })
    assert.deepEqual(ids(res), [other.id])
    const optionIds = res.structuredContent.compare_options.map((o) => o.id)
    assert.ok(!optionIds.includes(other.id))
    assert.deepEqual(res.structuredContent.compare_options, expectedOptions([other.id]))
})
