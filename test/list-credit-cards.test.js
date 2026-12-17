const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/list-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/list-credit-cards.json')
const fixture = require('../fixture.json')
const DATA = require('../actions/list-credit-cards/data.json')

const ids = (result) => result.structuredContent.records.map((r) => r.id)

test('example arguments reproduce eds/list-credit-cards.json (parity)', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(ids(result), example.record_ids)
})

test('content[0] is a text item', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.deepEqual(Object.keys(result.content[0]).sort(), ['text', 'type'])
})

test('data.json is the fixture dataset verbatim', () => {
    assert.deepEqual(DATA, fixture.dataset.records)
})

test('no param is required, so a call without arguments succeeds', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const result = await handler()
    assert.deepEqual(result.structuredContent, { arguments: {}, records: DATA })
})

test('params_binding is empty: unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const result = await handler({ query: 'no such card zzz', category: 'travel', limit: 2 })
    assert.deepEqual(ids(result), DATA.map((r) => r.id))
    assert.deepEqual(result.structuredContent.arguments, { query: 'no such card zzz', category: 'travel', limit: 2 })
})

test('unknown keys are dropped from arguments', async () => {
    const result = await handler({ category: 'business', bogus: 1 })
    assert.deepEqual(result.structuredContent.arguments, { category: 'business' })
    assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
})

test('records are whole objects from the dataset', async () => {
    const result = await handler({})
    result.structuredContent.records.forEach((r, i) => assert.deepEqual(r, DATA[i]))
})

test('wrong types are rejected with empty records naming the param', async () => {
    for (const [args, name] of [[{ query: 5 }, 'query'], [{ category: ['x'] }, 'category'], [{ limit: 2.5 }, 'limit'], [{ limit: '3' }, 'limit']]) {
        const result = await handler(args)
        assert.deepEqual(result.structuredContent.records, [])
        assert.match(result.content[0].text, new RegExp(name))
        assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('maxLength is enforced and names the param', async () => {
    const q = await handler({ query: 'a'.repeat(161) })
    assert.deepEqual(q.structuredContent.records, [])
    assert.match(q.content[0].text, /query/)
    const c = await handler({ category: 'a'.repeat(65) })
    assert.deepEqual(c.structuredContent.records, [])
    assert.match(c.content[0].text, /category/)
    const ok = await handler({ query: 'a'.repeat(160) })
    assert.equal(ok.structuredContent.records.length, DATA.length)
})

test('content is one short sentence that does not list records', async () => {
    const result = await handler({})
    const text = result.content[0].text
    for (const r of DATA) assert.ok(!text.includes(r.name))
    assert.match(text, /^Found \d+ /)
})
