const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/map-engineering-workflow/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/map-engineering-workflow.json')
const fixture = require('../fixture.json')

const PARAMS = fixture.action.params
const BINDING = fixture.action.params_binding
const RECORDS = fixture.dataset.records

test('example arguments return the canonical tool result (parity)', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a single short text item', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content.length, 1)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.deepEqual(Object.keys(result.content[0]).sort(), ['text', 'type'])
    for (const record of RECORDS) assert.ok(!result.content[0].text.includes(record.name))
})

test('no param is required; a call with no arguments returns every record in source order', async () => {
    assert.equal(PARAMS.filter((p) => p.required).length, 0)
    const result = await handler({})
    assert.deepEqual(result.structuredContent, { arguments: {}, records: RECORDS })
    const noArgs = await handler()
    assert.deepEqual(noArgs.structuredContent, { arguments: {}, records: RECORDS })
})

test('params_binding is empty, so unbound params never filter', async () => {
    assert.deepEqual(BINDING, {})
    for (const param of PARAMS) {
        const result = await handler({ [param.name]: 'zzz-no-such-value' })
        assert.deepEqual(result.structuredContent.arguments, { [param.name]: 'zzz-no-such-value' })
        assert.deepEqual(result.structuredContent.records.map((r) => r.id), RECORDS.map((r) => r.id))
    }
})

test('records are the same whole objects as the dataset', async () => {
    const result = await handler(example.arguments)
    result.structuredContent.records.forEach((record, i) => assert.deepEqual(record, RECORDS[i]))
})

test('unknown keys are dropped from arguments', async () => {
    const result = await handler({ industry: 'Automotive', bogus: 1, query: 'x' })
    assert.deepEqual(result.structuredContent.arguments, { industry: 'Automotive' })
})

test('a wrong-typed param is rejected with records [] and the same keys, naming the param', async () => {
    for (const param of PARAMS) {
        const result = await handler({ [param.name]: 42 })
        assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(result.structuredContent.records, [])
        assert.ok(result.content[0].text.includes(param.name))
    }
})

test('a param over its maxLength is rejected, naming the param', async () => {
    for (const param of PARAMS) {
        const atLimit = await handler({ [param.name]: 'é'.repeat(param.maxLength) })
        assert.equal(atLimit.structuredContent.records.length, RECORDS.length)
        const result = await handler({ [param.name]: 'a'.repeat(param.maxLength + 1) })
        assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(result.structuredContent.records, [])
        assert.ok(result.content[0].text.includes(param.name))
    }
})

test('result has no compare_options or cart keys', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(Object.keys(result.structuredContent).sort(), ['arguments', 'records'])
})
