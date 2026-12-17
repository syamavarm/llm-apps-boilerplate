const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const allIds = DATA.map((r) => r.id)

test('example arguments reproduce the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: an empty call succeeds with every record', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler()
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
})

test('params_binding is empty: unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const args = { query: 'zzz-no-such-card', card_goal: 'nonexistent goal', limit: 1 }
    const res = await handler(args)
    assert.deepEqual(res.structuredContent.arguments, args)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), allIds)
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ query: 'travel', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { query: 'travel' })
})

test('invalid param types are rejected with records: [] and the same keys', async () => {
    const cases = [
        [{ query: 5 }, 'query'],
        [{ card_goal: ['travel'] }, 'card_goal'],
        [{ limit: '3' }, 'limit'],
        [{ limit: 2.5 }, 'limit'],
        [{ query: 'x'.repeat(121) }, 'query'],
        [{ card_goal: 'x'.repeat(61) }, 'card_goal'],
    ]
    for (const [args, name] of cases) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.match(res.content[0].text, new RegExp(name))
    }
})

test('content is one short sentence that does not list records', async () => {
    const res = await handler({})
    const text = res.content[0].text
    for (const r of DATA) assert.ok(!text.includes(r.name))
    assert.match(text, /6/)
})
