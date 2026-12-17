const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/estimate-mortgage-payment/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/estimate-mortgage-payment.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const allIds = DATA.map((r) => r.id)
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce eds/estimate-mortgage-payment.json (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a single text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
    assert.match(res.content[0].text, /not a lending offer/)
})

test('no param is required, so an empty call returns every record', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
    const resUndef = await handler()
    assert.deepEqual(resUndef.structuredContent, { arguments: {}, records: DATA })
})

test('params_binding is empty: params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    for (const args of [
        { loan_amount: 1 },
        { down_payment: 0 },
        { annual_interest_rate: 0 },
        { term_years: 15 },
        { currency: 'EUR' },
        { currency: 'zzz', loan_amount: 999999999 },
    ]) {
        const res = await handler(args)
        assert.deepEqual(ids(res), allIds)
        assert.deepEqual(res.structuredContent.arguments, args)
    }
})

test('records are whole objects from the dataset', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ ...example.arguments, foo: 'bar', record_ids: ['x'] })
    assert.deepEqual(res.structuredContent.arguments, example.arguments)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
})

test('a wrong type returns records [] with the same keys, naming the param', async () => {
    const cases = [
        ['loan_amount', { loan_amount: '450000' }],
        ['loan_amount', { loan_amount: Number.NaN }],
        ['down_payment', { down_payment: 'lots' }],
        ['annual_interest_rate', { annual_interest_rate: '6.5%' }],
        ['term_years', { term_years: 30.5 }],
        ['term_years', { term_years: '30' }],
        ['currency', { currency: 840 }],
        ['currency', { currency: 'USDX' }],
    ]
    for (const [name, args] of cases) {
        const res = await handler({ ...example.arguments, ...args })
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.ok(res.content[0].text.includes(name), `content names ${name}`)
    }
})
