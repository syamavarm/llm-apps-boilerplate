const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-securbank-credit-cards.json')
const fixture = require('../fixture.json')
const DATA = require('../actions/find-securbank-credit-cards/data.json')

const allIds = DATA.map((r) => r.id)

test('example arguments return the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a text block with a string', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no param is required, so a call without arguments returns every record', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler()
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
    assert.deepEqual(res.structuredContent.arguments, {})
})

test('records are whole objects from data.json', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('params_binding is empty: unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const args = { query: 'travel rewards', card_category: 'travel', sort: 'annual fee', limit: 2 }
    const res = await handler(args)
    assert.deepEqual(res.structuredContent.arguments, args)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
    const other = await handler({ card_category: 'nonexistent-category-xyz' })
    assert.deepEqual(other.structuredContent.records.map((r) => r.id), allIds)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ query: 'low fee', foo: 'bar', card_id: 'apex-card' })
    assert.deepEqual(res.structuredContent.arguments, { query: 'low fee' })
})

test('a wrong type is rejected with records [] naming the param', async () => {
    for (const [name, value] of [['query', 5], ['card_category', ['travel']], ['sort', true], ['limit', 'two'], ['limit', 1.5]]) {
        const res = await handler({ [name]: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(name))
    }
})

test('a string longer than maxLength is rejected naming the param', async () => {
    const res = await handler({ card_category: 'x'.repeat(65) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /card_category/)
    const ok = await handler({ card_category: 'x'.repeat(64) })
    assert.equal(ok.structuredContent.records.length, DATA.length)
})

test('an empty result keeps the same top-level keys as the example', async () => {
    const res = await handler({ limit: 'none' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('content never lists record names', async () => {
    const res = await handler({})
    for (const r of DATA) assert.ok(!res.content[0].text.includes(r.name))
})
