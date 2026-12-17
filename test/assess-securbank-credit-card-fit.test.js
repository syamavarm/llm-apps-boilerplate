const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/assess-securbank-credit-card-fit/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/assess-securbank-credit-card-fit.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const PARAMS = fixture.action.params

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

test('each missing required param is rejected and named', async () => {
    const required = PARAMS.filter((p) => p.required)
    for (const p of required) {
        const args = { ...example.arguments }
        delete args[p.name]
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(p.name))
    }
    // No params are required: an empty call returns every record.
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
})

test('a wrong type is rejected with the same keys and names the param', async () => {
    const cases = {
        rewards_priority: 5,
        spending_pattern: false,
        pays_balance_in_full: 'yes',
        annual_card_spend: '18000',
        travel_frequency: 'x'.repeat(41),
    }
    for (const [name, value] of Object.entries(cases)) {
        const res = await handler({ ...example.arguments, [name]: value })
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(name))
        assert.equal(res.structuredContent.arguments[name], value)
    }
})

test('unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({
        rewards_priority: 'no such priority zzz',
        travel_frequency: 'never',
        pays_balance_in_full: false,
        annual_card_spend: 0,
    })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), DATA.map((r) => r.id))
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('unknown keys are dropped from arguments and records are whole DATA objects', async () => {
    const res = await handler({ rewards_priority: 'travel perks', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { rewards_priority: 'travel perks' })
    res.structuredContent.records.forEach((r, i) => assert.deepEqual(r, DATA[i]))
})

test('content never lists record names', async () => {
    const res = await handler(example.arguments)
    for (const r of DATA) assert.ok(!res.content[0].text.includes(r.name))
})
