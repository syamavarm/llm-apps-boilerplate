const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/browse-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/browse-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const ids = (r) => r.structuredContent.records.map((x) => x.id)

test('example arguments reproduce the canonical tool result', async () => {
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

test('no required params: an empty call returns every record in dataset order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler()
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, {})
})

test('records are whole dataset objects', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, DATA)
})

test('unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    const args = { query: 'travel perks', category: 'travel', sort: 'annual fee', limit: 2 }
    const res = await handler(args)
    assert.deepEqual(res.structuredContent.arguments, args)
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ category: 'rewards', bogus: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { category: 'rewards' })
})

test('wrong types return no records and name the param, with the example keys', async () => {
    for (const [name, value] of [['limit', 'three'], ['limit', 2.5], ['query', 5], ['category', ['travel']], ['sort', true]]) {
        const res = await handler({ [name]: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(name))
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(res.structuredContent.arguments, { [name]: value })
    }
})

test('maxLength limits are enforced', async () => {
    for (const p of fixture.action.params.filter((x) => x.maxLength)) {
        const res = await handler({ [p.name]: 'a'.repeat(p.maxLength + 1) })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(p.name))
        const ok = await handler({ [p.name]: 'a'.repeat(p.maxLength) })
        assert.equal(ok.structuredContent.records.length, DATA.length)
    }
})

test('result has only arguments and records keys', async () => {
    const res = await handler({ category: 'low fee' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
    assert.ok(!('compare_options' in expected))
})
