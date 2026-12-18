const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/prepare-securbank-mortgage-quote/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/prepare-securbank-mortgage-quote.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: an empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: RECORDS })
})

test('params_binding is empty: unbound params never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ purchase_price: 1, down_payment: 999999, desired_term_years: 5, additional_context: 'zzz' })
    assert.deepEqual(res.structuredContent.records, RECORDS)
    assert.match(res.content[0].text, /covers the purchase price/)
})

test('unknown keys are dropped and known values are unchanged', async () => {
    const res = await handler({ purchase_price: 400000, foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { purchase_price: 400000 })
})

test('estimate sentence for a valid price and down payment', async () => {
    const res = await handler({ purchase_price: 650000, down_payment: 130000 })
    assert.match(res.content[0].text, /520,000/)
    assert.match(res.content[0].text, /not a rate or approval/)
})

test('missing figures ask for them', async () => {
    const res = await handler({ desired_term_years: 30 })
    assert.match(res.content[0].text, /purchase price and down payment/)
    assert.equal(res.structuredContent.records.length, RECORDS.length)
})

test('invalid types return records: [] and name the param, same keys as example', async () => {
    const cases = [
        [{ purchase_price: '650000' }, 'purchase_price'],
        [{ down_payment: 'lots' }, 'down_payment'],
        [{ desired_term_years: 12.5 }, 'desired_term_years'],
        [{ additional_context: 42 }, 'additional_context'],
        [{ additional_context: 'x'.repeat(501) }, 'additional_context'],
    ]
    for (const [args, name] of cases) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.ok(res.content[0].text.includes(name), `${name} named`)
    }
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({})
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, RECORDS.find((x) => x.id === r.id))
    }
})
