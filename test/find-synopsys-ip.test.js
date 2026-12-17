const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-synopsys-ip/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-synopsys-ip.json')
const fixture = require('../fixture.json')
const DATA = require('../actions/find-synopsys-ip/data.json')

const allIds = DATA.map((r) => r.id)
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce eds/find-synopsys-ip.json (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no params are required: an empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(ids(res), allIds)
})

test('unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    for (const p of fixture.action.params) {
        const res = await handler({ [p.name]: 'zzz-no-such-value' })
        assert.deepEqual(ids(res), allIds, p.name)
        assert.deepEqual(res.structuredContent.arguments, { [p.name]: 'zzz-no-such-value' })
    }
})

test('unknown keys are dropped and values kept unchanged', async () => {
    const res = await handler({ ip_type: 'Interface IP', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { ip_type: 'Interface IP' })
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('a wrong type is rejected with records [] naming the param, same keys', async () => {
    const res = await handler({ query: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /query/)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('a value over maxLength is rejected naming the param', async () => {
    const res = await handler({ ip_type: 'x'.repeat(101) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /ip_type/)
})

test('result has exactly the keys of the canonical tool result', async () => {
    const res = await handler({ interface_standard: 'PCI Express, CXL' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
    assert.ok(!res.content[0].text.includes(DATA[0].name))
})
