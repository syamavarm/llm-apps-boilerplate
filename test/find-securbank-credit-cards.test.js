const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-securbank-credit-cards/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-securbank-credit-cards.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const allIds = DATA.map((r) => r.id)
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example arguments reproduce eds/find-securbank-credit-cards.json (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a single text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
    assert.ok(!res.content[0].text.includes(DATA[0].name))
})

test('no required params: an empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
    assert.deepEqual(ids(res), allIds)
})

test('params_binding is empty, so unbound params never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    for (const args of [
        { category: 'travel' },
        { query: 'zzz-no-such-card' },
        { sort: 'annual fee' },
        { limit: 1 },
        { query: 'apex', category: 'business', sort: 'interest rate', limit: 2 },
    ]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.arguments, args)
        assert.deepEqual(ids(res), allIds)
    }
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({})
    res.structuredContent.records.forEach((r, i) => assert.deepEqual(r, DATA[i]))
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ query: 'travel', bogus: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { query: 'travel' })
})

test('invalid types return records: [] with the same top-level keys and name the param', async () => {
    const cases = [
        [{ query: 5 }, 'query'],
        [{ category: ['travel'] }, 'category'],
        [{ sort: {} }, 'sort'],
        [{ limit: '3' }, 'limit'],
        [{ limit: 1.5 }, 'limit'],
        [{ query: 'x'.repeat(161) }, 'query'],
        [{ category: 'x'.repeat(65) }, 'category'],
        [{ sort: 'x'.repeat(33) }, 'sort'],
    ]
    for (const [args, name] of cases) {
        const res = await handler(args)
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(res.structuredContent.arguments, args)
        assert.match(res.content[0].text, new RegExp(name))
    }
})

test('maxLength counts Unicode characters, not UTF-16 units', async () => {
    const res = await handler({ query: '\u{1F4B3}'.repeat(160) })
    assert.deepEqual(ids(res), allIds)
})

test('no compare_options or cart keys are emitted', async () => {
    const res = await handler({})
    assert.deepEqual(Object.keys(res.structuredContent).sort(), ['arguments', 'records'])
})
