const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/view-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-securbank-credit-card.json')
const fixture = require('../fixture.json')
const DATA = require('../actions/view-securbank-credit-card/data.json')

const ids = (sc) => sc.records.map((r) => r.id)

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res.structuredContent), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('missing required credit_card_id returns no records and names it', async () => {
    for (const p of fixture.action.params.filter((x) => x.required)) {
        const res = await handler({})
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(res.structuredContent.arguments, {})
        assert.match(res.content[0].text, new RegExp(p.name))
        assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
    }
})

test('wrong type and too-long values are rejected naming the param', async () => {
    const r1 = await handler({ credit_card_id: 42 })
    assert.deepEqual(r1.structuredContent.records, [])
    assert.match(r1.content[0].text, /credit_card_id/)
    const r2 = await handler({ credit_card_id: 'x'.repeat(129) })
    assert.deepEqual(r2.structuredContent.records, [])
    assert.match(r2.content[0].text, /credit_card_id/)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ credit_card_id: 'rewards-card', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { credit_card_id: 'rewards-card' })
})

test('no-match call returns the same top-level keys', async () => {
    const res = await handler({ credit_card_id: 'no-such-card' })
    assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
    assert.deepEqual(res.structuredContent.records, [])
    assert.equal(res.structuredContent.compare_options.length, DATA.length)
})

test('credit_card_id filters on its own, case-insensitively, and never returns empty-field records', async () => {
    for (const rec of DATA) {
        const res = await handler({ credit_card_id: rec.credit_card_id.toUpperCase() })
        const want = DATA.filter((r) => r.credit_card_id && r.credit_card_id.toLowerCase() === rec.credit_card_id.toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(res.structuredContent), want)
        for (const r of res.structuredContent.records) {
            assert.ok(r.credit_card_id !== null && r.credit_card_id !== '')
            assert.ok(DATA.some((d) => d.id === r.id))
        }
    }
})

test('comma-separated value selects both cards', async () => {
    const a = DATA[1], b = DATA[3]
    const res = await handler({ credit_card_id: `${a.credit_card_id}, ${b.credit_card_id}` })
    assert.deepEqual(ids(res.structuredContent), [a.id, b.id])
})

test('compare_options for another card leave that card out', async () => {
    const target = DATA[2]
    const res = await handler({ credit_card_id: target.credit_card_id })
    const opts = res.structuredContent.compare_options
    assert.ok(!opts.some((o) => o.id === target.id))
    assert.deepEqual(opts.map((o) => o.id), DATA.filter((r) => r.id !== target.id && r.credit_card_id).map((r) => r.id))
    for (const o of opts) assert.deepEqual(Object.keys(o), ['id', 'name', 'credit_card_id'])
})
