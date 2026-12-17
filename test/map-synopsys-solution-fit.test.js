const { test } = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/map-synopsys-solution-fit/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/map-synopsys-solution-fit.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const PARAMS = fixture.action.params

test('example arguments return the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.ok(res.content[0].text.length > 0)
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no param is required; an empty call returns every record in source order', async () => {
    assert.equal(PARAMS.filter((p) => p.required).length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
    const res2 = await handler()
    assert.deepEqual(res2.structuredContent.records, DATA)
})

test('params_binding is empty: unbound params are context only and never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    for (const p of PARAMS) {
        const res = await handler({ [p.name]: 'zzz-no-such-value' })
        assert.deepEqual(res.structuredContent.arguments, { [p.name]: 'zzz-no-such-value' })
        assert.deepEqual(res.structuredContent.records, DATA)
    }
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ industry: 'Automotive', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { industry: 'Automotive' })
})

test('a wrong-typed param is rejected naming it, with the same keys', async () => {
    for (const p of PARAMS) {
        const res = await handler({ [p.name]: 42 })
        assert.deepEqual(res.structuredContent.records, [])
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
        assert.match(res.content[0].text, new RegExp(p.name))
    }
})

test('a param over maxLength is rejected naming it', async () => {
    for (const p of PARAMS) {
        const res = await handler({ [p.name]: 'x'.repeat(p.maxLength + 1) })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(p.name))
        const ok = await handler({ [p.name]: 'x'.repeat(p.maxLength) })
        assert.equal(ok.structuredContent.records.length, DATA.length)
    }
})

test('records are whole objects from the dataset and content does not list them', async () => {
    const res = await handler(example.arguments)
    res.structuredContent.records.forEach((r, i) => assert.deepEqual(r, DATA[i]))
    assert.ok(!res.content[0].text.includes(DATA[0].name))
})
