const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/estimate-securbank-mortgage-scenario/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/estimate-securbank-mortgage-scenario.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ALL_IDS = DATA.map((r) => r.id)
const KEYS = Object.keys(expected).sort()

test('example arguments reproduce eds result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
    assert.match(res.content[0].text, /not a lending offer/)
})

test('no required params: an empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
    const res2 = await handler()
    assert.deepEqual(res2.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, foo: 'bar' })
    assert.deepEqual(res.structuredContent, expected)
})

test('unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ home_price: 1, down_payment: 999999, annual_interest_rate: 0, term_years: 1, repayment_frequency: 'fortnightly' })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
    assert.equal(res.structuredContent.arguments.repayment_frequency, 'fortnightly')
})

const invalid = [
    ['home_price', 'abc'],
    ['down_payment', '100'],
    ['annual_interest_rate', Number.NaN],
    ['term_years', 12.5],
    ['term_years', '30'],
    ['repayment_frequency', 42],
    ['repayment_frequency', 'x'.repeat(17)],
]
for (const [name, value] of invalid) {
    test(`invalid ${name} (${String(value).slice(0, 20)}) returns no records and names the param`, async () => {
        const res = await handler({ ...example.arguments, [name]: value })
        assert.deepEqual(Object.keys(res.structuredContent).sort(), KEYS)
        assert.deepEqual(res.structuredContent.records, [])
        assert.ok(res.content[0].text.includes(name))
        assert.deepEqual(res.structuredContent.arguments[name], value)
    })
}

test('a rejected call keeps the same top-level keys as the example', async () => {
    const res = await handler({ term_years: 'thirty' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), KEYS)
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('records are whole objects from the dataset', async () => {
    const res = await handler(example.arguments)
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})
