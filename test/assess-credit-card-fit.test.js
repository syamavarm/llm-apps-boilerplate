const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/assess-credit-card-fit/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/assess-credit-card-fit.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ALL_IDS = DATA.map((r) => r.id)
const PARAMS = fixture.action.params

test('example arguments return the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.ok(res.content[0].text.length > 0)
})

test('no required params: an empty call returns every record in source order', async () => {
    assert.equal(PARAMS.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('records are whole dataset objects', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('params_binding is empty, so unbound context params never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ primary_goal: 'lower interest', pays_balance_in_full: false, annual_card_spend: 50000, travels_frequently: false, additional_context: 'groceries and fuel' })
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ primary_goal: 'rewards', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { primary_goal: 'rewards' })
})

for (const p of PARAMS) {
    test(`wrong type for ${p.name} returns no records and names the param`, async () => {
        const bad = p.type === 'string' ? 42 : 'not-a-' + p.type
        const res = await handler({ [p.name]: bad })
        assert.deepEqual(res.structuredContent.records, [])
        assert.ok(res.content[0].text.includes(p.name))
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    })
}

for (const p of PARAMS.filter((x) => x.maxLength)) {
    test(`${p.name} longer than maxLength is rejected and named`, async () => {
        const res = await handler({ [p.name]: 'x'.repeat(p.maxLength + 1) })
        assert.deepEqual(res.structuredContent.records, [])
        assert.ok(res.content[0].text.includes(p.name))
    })
}

test('a rejected call keeps the same top-level keys as the example', async () => {
    const res = await handler({ annual_card_spend: 'lots' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})
