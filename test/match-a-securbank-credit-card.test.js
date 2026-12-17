const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/match-a-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/match-a-securbank-credit-card.json')
const fixture = require('../fixture.json')

const ALL_IDS = fixture.dataset.records.map((r) => r.id)

test('example arguments return the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.ok(res.content[0].text.length > 0)
})

test('no required params: empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
    const res2 = await handler()
    assert.deepEqual(res2.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('params_binding is empty: unbound params never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ spending_priority: 'zzz-no-such-thing', profession: 'astronaut', travel_frequency: 'never', pays_balance_in_full: false, annual_card_spend: 0 })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({ profession: 'designer' })
    assert.deepEqual(res.structuredContent.records, fixture.dataset.records)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
})

test('wrong types are rejected with records [] and the param named', async () => {
    const cases = [
        ['spending_priority', 5],
        ['pays_balance_in_full', 'yes'],
        ['annual_card_spend', '45000'],
        ['travel_frequency', true],
        ['profession', 12],
    ]
    for (const [name, value] of cases) {
        const res = await handler({ [name]: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.match(res.content[0].text, new RegExp(name))
    }
})

test('strings over maxLength are rejected naming the param', async () => {
    const res = await handler({ travel_frequency: 'x'.repeat(41) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /travel_frequency/)
    const ok = await handler({ travel_frequency: 'x'.repeat(40) })
    assert.equal(ok.structuredContent.records.length, ALL_IDS.length)
})

test('content never lists record names', async () => {
    const res = await handler(example.arguments)
    for (const r of fixture.dataset.records) assert.ok(!res.content[0].text.includes(r.name))
})
