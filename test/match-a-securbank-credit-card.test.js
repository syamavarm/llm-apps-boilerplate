const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/match-a-securbank-credit-card/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/match-a-securbank-credit-card.json')
const fixture = require('../fixture.json')

const allIds = fixture.dataset.records.map((r) => r.id)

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
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ spending_goal: 'travel', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { spending_goal: 'travel' })
})

test('a wrong-typed param returns no records, the same keys, and names the param', async () => {
    const res = await handler({ annual_spend: 'lots' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /annual_spend/)
})

test('unbound params are context only and never filter', async () => {
    for (const args of [
        { spending_goal: 'travel perks' },
        { repayment_pattern: 'carries a balance' },
        { profession: 'nurse' },
        { annual_spend: 50000 },
        { spending_goal: 'apex-card,low-fee-card' },
    ]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.arguments, args)
        assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
    }
})

test('records are whole dataset objects and no compare_options key is added', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent.records, fixture.dataset.records)
    assert.equal('compare_options' in res.structuredContent, false)
})
