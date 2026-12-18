const test = require('node:test')
const assert = require('node:assert/strict')
const handler = require('../actions/explore-synopsys-solutions/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explore-synopsys-solutions.json')
const fixture = require('../fixture.json')
const DATA = require('../actions/explore-synopsys-solutions/data.json')

test('example arguments reproduce eds result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: empty call returns all records in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), fixture.dataset.records.map((r) => r.id))
})

test('params_binding is empty: unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const res = await handler({ query: 'zzz-no-such-thing', industry: 'Nowhere', technology: 'None' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.equal(res.structuredContent.records.length, DATA.length)
    assert.deepEqual(res.structuredContent.arguments, { query: 'zzz-no-such-thing', industry: 'Nowhere', technology: 'None' })
})

test('records are whole objects from data.json', async () => {
    const res = await handler({ industry: 'Automotive' })
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ query: 'HPC', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { query: 'HPC' })
})

test('wrong type is rejected naming the param', async () => {
    const res = await handler({ industry: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.match(res.content[0].text, /industry/)
})

test('over-long value is rejected naming the param', async () => {
    const res = await handler({ technology: 'x'.repeat(121) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /technology/)
})

test('result has no extra keys', async () => {
    const res = await handler({})
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
})
