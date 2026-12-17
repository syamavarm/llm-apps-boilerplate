const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/prepare-securbank-mortgage-quote/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/prepare-securbank-mortgage-quote.json')
const fixture = require('../fixture.json')

const ALL_IDS = fixture.dataset.records.map((r) => r.id)

test('example arguments return the canonical tool result (parity)', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a text block with a string', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.deepEqual(Object.keys(result.content[0]).sort(), ['text', 'type'])
    assert.match(result.content[0].text, /illustrative|non-binding/i)
})

test('no params are required: an empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const result = await handler({})
    assert.deepEqual(result.structuredContent.arguments, {})
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('records are whole objects from the dataset', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent.records, fixture.dataset.records)
})

test('unknown keys are dropped and known values kept unchanged', async () => {
    const result = await handler({ ...example.arguments, extra: 'x', record_id: 'nope' })
    assert.deepEqual(result.structuredContent.arguments, example.arguments)
})

test('unbound params are context only and never filter', async () => {
    const result = await handler({ property_location: 'Nowhere at all', home_price: 1, down_payment: 999999999 })
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('partial arguments echo only the params sent', async () => {
    const result = await handler({ home_price: 500000 })
    assert.deepEqual(result.structuredContent, { arguments: { home_price: 500000 }, records: fixture.dataset.records })
})

for (const [name, bad] of [
    ['home_price', '850000'],
    ['down_payment', Number.NaN],
    ['loan_term_years', 30.5],
    ['assumed_interest_rate', 'six'],
    ['property_location', 42],
    ['purchase_timeline', ['soon']],
]) {
    test(`invalid ${name} is rejected with records [] and named in content`, async () => {
        const result = await handler({ ...example.arguments, [name]: bad })
        assert.deepEqual(result.structuredContent.records, [])
        assert.match(result.content[0].text, new RegExp(name))
        assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    })
}

test('strings over maxLength are rejected', async () => {
    const r1 = await handler({ property_location: 'a'.repeat(161) })
    assert.deepEqual(r1.structuredContent.records, [])
    assert.match(r1.content[0].text, /property_location/)
    const r2 = await handler({ purchase_timeline: 'b'.repeat(81) })
    assert.deepEqual(r2.structuredContent.records, [])
    assert.match(r2.content[0].text, /purchase_timeline/)
    const ok = await handler({ property_location: 'é'.repeat(160) })
    assert.equal(ok.structuredContent.records.length, ALL_IDS.length)
})

test('a rejected (empty) result keeps the same top-level keys as the example', async () => {
    const result = await handler({ loan_term_years: 'thirty' })
    assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(result).sort(), ['content', 'structuredContent'])
})

test('a non-object argument is treated as an empty call', async () => {
    const result = await handler(null)
    assert.deepEqual(result.structuredContent.arguments, {})
    assert.equal(result.structuredContent.records.length, ALL_IDS.length)
})
