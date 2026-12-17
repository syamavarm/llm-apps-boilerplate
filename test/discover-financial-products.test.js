const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/discover-financial-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/discover-financial-products.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const allIds = RECORDS.map((r) => r.id)

test('example arguments reproduce the canonical tool result', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
})

test('content[0] is a text item', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.deepEqual(Object.keys(result.content[0]).sort(), ['text', 'type'])
})

test('no required params: calling with no arguments returns every record', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const result = await handler()
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), allIds)
    assert.deepEqual(result.structuredContent.arguments, {})
})

test('unbound params are context only and never filter', async () => {
    const args = { financial_goal: 'zzz no such goal', customer_context: 'Prefers low fees.' }
    const result = await handler(args)
    assert.deepEqual(result.structuredContent.arguments, args)
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), allIds)
    assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
})

test('records are whole objects from the dataset, in source order', async () => {
    const result = await handler({ financial_goal: 'buying a home' })
    assert.deepEqual(result.structuredContent.records, RECORDS)
})

test('unknown keys are dropped from arguments', async () => {
    const result = await handler({ financial_goal: 'saving', extra: 1 })
    assert.deepEqual(result.structuredContent.arguments, { financial_goal: 'saving' })
})

test('wrong type returns no records and names the param', async () => {
    for (const name of ['financial_goal', 'customer_context']) {
        const result = await handler({ [name]: 42 })
        assert.deepEqual(result.structuredContent.records, [])
        assert.match(result.content[0].text, new RegExp(name))
        assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('over-long values are rejected naming the param', async () => {
    let result = await handler({ financial_goal: 'a'.repeat(121) })
    assert.deepEqual(result.structuredContent.records, [])
    assert.match(result.content[0].text, /financial_goal/)
    result = await handler({ customer_context: 'a'.repeat(601) })
    assert.deepEqual(result.structuredContent.records, [])
    assert.match(result.content[0].text, /customer_context/)
    result = await handler({ financial_goal: 'a'.repeat(120) })
    assert.equal(result.structuredContent.records.length, RECORDS.length)
})

test('content text does not list records', async () => {
    const result = await handler({})
    for (const r of RECORDS) assert.ok(!result.content[0].text.includes(r.name))
})
