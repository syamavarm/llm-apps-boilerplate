const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-synopsys-semiconductor-ip/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-synopsys-semiconductor-ip.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const allIds = DATA.map((r) => r.id)

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.ok(res.content[0].text.length > 0)
})

test('no param is required, so a call without args returns all records', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler()
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
    assert.deepEqual(res.structuredContent.arguments, {})
})

test('a rejected call keeps the same top-level keys and names the param', async () => {
    const res = await handler({ ip_category: 42 })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /ip_category/)
})

test('a value over maxLength is rejected naming the param', async () => {
    const res = await handler({ query: 'x'.repeat(241) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /query/)
})

test('unbound params are context only and never filter', async () => {
    const args = {
        query: 'no such capability zzz',
        ip_category: 'Interface IP',
        interface_or_standard: 'PCI Express',
        target_market: 'HPC',
        process_node: '3nm',
    }
    const res = await handler(args)
    assert.deepEqual(res.structuredContent.arguments, args)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
})

test('records are whole dataset objects in source order', async () => {
    const res = await handler({ query: 'PCIe' })
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ query: 'USB', bogus: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { query: 'USB' })
})

test('params_binding is empty, so no bound-param filtering applies', () => {
    assert.deepEqual(fixture.action.params_binding, {})
    assert.equal(example.compare_field, undefined)
    assert.equal(expected.compare_options, undefined)
})
