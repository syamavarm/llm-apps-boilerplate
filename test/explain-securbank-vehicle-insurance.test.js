const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/explain-securbank-vehicle-insurance/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explain-securbank-vehicle-insurance.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const allIds = DATA.map((r) => r.id)
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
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
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
    const res2 = await handler()
    assert.deepEqual(ids(res2), allIds)
})

test('params are unbound context: any values return all records unchanged', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ user_scenario: 'Motorbike used for deliveries', coverage_priority: 'renewal' })
    assert.deepEqual(ids(res), allIds)
    assert.deepEqual(res.structuredContent.records, DATA)
    const res2 = await handler({ coverage_priority: 'zzz-nothing-matches' })
    assert.deepEqual(ids(res2), allIds)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ coverage_priority: 'claims', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { coverage_priority: 'claims' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('wrong type is rejected naming the param, with the same keys', async () => {
    const res = await handler({ user_scenario: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /user_scenario/)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('maxLength is enforced naming the param', async () => {
    const res = await handler({ coverage_priority: 'x'.repeat(81) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /coverage_priority/)
    const ok = await handler({ coverage_priority: 'x'.repeat(80) })
    assert.deepEqual(ids(ok), allIds)
})

test('content is a short status, never a quote or a record list', async () => {
    const res = await handler(example.arguments)
    assert.match(res.content[0].text, /not a quote/)
    for (const f of DATA[0].features) assert.ok(!res.content[0].text.includes(f))
})
