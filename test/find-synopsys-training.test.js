const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-synopsys-training/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-synopsys-training.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const BINDING = fixture.action.params_binding
const BOUND = Object.keys(BINDING)

const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const eq = (f, a) => typeof f === 'string' && f.trim().toLowerCase() === String(a).trim().toLowerCase()
const ids = (res) => res.structuredContent.records.map((r) => r.id)

function exactIds(args) {
    return DATA.filter((r) => Object.keys(args).every((k) => eq(r[BINDING[k]], args[k]))).map((r) => r.id)
}

function relaxedIds(args) {
    return DATA.filter((r) => {
        let m = 0
        for (const k of Object.keys(args)) {
            const f = r[BINDING[k]]
            if (empty(f)) continue
            if (!eq(f, args[k])) return false
            m += 1
        }
        return m > 0
    }).map((r) => r.id)
}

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

test('no params are required; empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(res.structuredContent, { arguments: {}, records: DATA })
})

test('invalid param types are rejected naming the param', async () => {
    for (const [name, value] of [['product_name', 5], ['language', ['English']], ['limit', 'ten'], ['limit', 2.5], ['query', 'x'.repeat(301)]]) {
        const res = await handler({ [name]: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(name))
        assert.deepEqual(res.structuredContent.arguments, { [name]: value })
    }
})

test('unknown keys are dropped and unbound params do not filter', async () => {
    const res = await handler({ foo: 'bar', location: 'Nowhere', sort: 'price', limit: 1, query: 'zzz' })
    assert.deepEqual(res.structuredContent.arguments, { location: 'Nowhere', sort: 'price', limit: 1, query: 'zzz' })
    assert.equal(res.structuredContent.records.length, DATA.length)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ product_name: 'No Such Product' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('each bound param filters on its own, case-insensitively', async () => {
    for (const name of BOUND) {
        const values = [...new Set(DATA.map((r) => r[BINDING[name]]).filter((v) => !empty(v)))]
        for (const value of values) {
            const res = await handler({ [name]: value.toUpperCase() })
            const want = exactIds({ [name]: value })
            assert.deepEqual(ids(res), want, `${name}=${value}`)
            for (const r of res.structuredContent.records) assert.ok(!empty(r[BINDING[name]]))
        }
    }
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({ language: 'English' })
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})

test('exact match on every bound field returns only those records', async () => {
    const r = DATA[0]
    const args = { product_name: r.product_name, training_format: r.training_format, language: r.language }
    const res = await handler(args)
    assert.deepEqual(ids(res), exactIds(args))
    assert.ok(ids(res).includes(r.id))
    assert.doesNotMatch(res.content[0].text, /some of them/)
})

test('no single record matching all values gives the relaxed selection', async () => {
    const cases = [
        { product_name: 'Euclide', training_format: 'ILT (Instructor-Led Training)' },
        { product_name: 'VC SpyGlass', language: 'English' },
        { training_format: 'E-learning', language: 'Simplified Chinese' },
    ]
    for (const args of cases) {
        assert.deepEqual(exactIds(args), [])
        const res = await handler(args)
        const want = relaxedIds(args)
        assert.deepEqual(ids(res), want)
        for (const rec of res.structuredContent.records) {
            for (const k of Object.keys(args)) {
                const f = rec[BINDING[k]]
                assert.ok(empty(f) || eq(f, args[k]), 'no contradicting field')
            }
        }
        if (want.length > 0) assert.match(res.content[0].text, /some of them/)
    }
})

test('comma-separated product_name selects both records', async () => {
    const res = await handler({ product_name: 'Euclide, VCS' })
    const want = DATA.filter((r) => r.product_name === 'Euclide' || r.product_name === 'VCS').map((r) => r.id)
    assert.deepEqual(ids(res), want)
    assert.equal(want.length, 2)
    assert.deepEqual(res.structuredContent.arguments, { product_name: 'Euclide, VCS' })
})
