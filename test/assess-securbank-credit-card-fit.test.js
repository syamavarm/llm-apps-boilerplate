const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/assess-securbank-credit-card-fit/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/assess-securbank-credit-card-fit.json')
const fixture = require('../fixture.json')

const ALL_IDS = fixture.dataset.records.map((r) => r.id)

test('example arguments return the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: an empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('params_binding is empty: unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ primary_goal: 'low fee', profession: 'student', payoff_habit: 'carry a balance', annual_card_spend: 1000 })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('records are whole dataset objects', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, fixture.dataset.records)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ primary_goal: 'travel rewards', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { primary_goal: 'travel rewards' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
})

test('wrong number type is rejected with records [] and the same keys, naming the param', async () => {
    const res = await handler({ annual_card_spend: 'lots' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.match(res.content[0].text, /annual_card_spend/)
})

test('wrong string type is rejected naming the param', async () => {
    const res = await handler({ profession: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /profession/)
})

test('string over maxLength is rejected naming the param', async () => {
    const res = await handler({ primary_goal: 'x'.repeat(121) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /primary_goal/)
    const ok = await handler({ primary_goal: 'x'.repeat(120) })
    assert.equal(ok.structuredContent.records.length, ALL_IDS.length)
})

test('content is one short sentence and does not list records', async () => {
    const res = await handler(example.arguments)
    for (const r of fixture.dataset.records) assert.ok(!res.content[0].text.includes(r.name))
    assert.match(res.content[0].text, /not an eligibility/)
})

test('handler returns no compare_options or cart keys', async () => {
    assert.equal(example.compare_field, undefined)
    assert.equal(example.cart, undefined)
    const res = await handler(example.arguments)
    assert.equal('compare_options' in res.structuredContent, false)
    assert.equal('cart' in res.structuredContent, false)
})
