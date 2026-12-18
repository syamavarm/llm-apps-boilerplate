const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/find-synopsys-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/find-synopsys-products.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const BINDING = fixture.action.params_binding
const BOUND = Object.keys(BINDING)

const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const eq = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase()
const ids = (res) => res.structuredContent.records.map((r) => r.id)

test('example parity: returns eds result exactly', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.ok(res.content[0].text.length > 0)
})

test('no required params: empty call returns every record in source order', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    assert.equal(required.length, 0)
    const res = await handler({})
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, {})
})

test('invalid type is rejected naming the param', async () => {
    const res = await handler({ limit: 'ten' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /limit/)
    const res2 = await handler({ portfolio: 5 })
    assert.deepEqual(res2.structuredContent.records, [])
    assert.match(res2.content[0].text, /portfolio/)
})

test('over-long string is rejected naming the param', async () => {
    const res = await handler({ query: 'x'.repeat(201) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /query/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ portfolio: 'No Such Portfolio' })
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
})

test('unknown keys are dropped and unbound params do not filter', async () => {
    const res = await handler({ portfolio: 'Verification', query: 'zzz-nothing', sort: 'name', limit: 1, bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { portfolio: 'Verification', query: 'zzz-nothing', sort: 'name', limit: 1 })
    const want = DATA.filter((r) => !empty(r.portfolio) && eq(r.portfolio, 'Verification')).map((r) => r.id)
    assert.deepEqual(ids(res), want)
})

for (const param of BOUND) {
    test(`bound param ${param} filters on its own`, async () => {
        const field = BINDING[param]
        const values = [...new Set(DATA.filter((r) => !empty(r[field])).map((r) => r[field]))]
        for (const value of values) {
            const res = await handler({ [param]: value })
            const want = DATA.filter((r) => !empty(r[field]) && eq(r[field], value)).map((r) => r.id)
            assert.deepEqual(ids(res), want)
            for (const r of res.structuredContent.records) assert.ok(!empty(r[field]))
        }
        const lower = await handler({ [param]: values[0].toLowerCase() })
        assert.deepEqual(ids(lower), DATA.filter((r) => !empty(r[field]) && eq(r[field], values[0])).map((r) => r.id))
    })
}

function relaxedExpected(args) {
    return DATA.filter((r) => {
        let any = false
        for (const p of Object.keys(args)) {
            const f = r[BINDING[p]]
            if (empty(f)) continue
            if (!eq(f, args[p])) return false
            any = true
        }
        return any
    }).map((r) => r.id)
}

test('two bound params with exact matches return only those', async () => {
    const args = { portfolio: 'Design (EDA)', category: 'Signoff' }
    const res = await handler(args)
    const want = DATA.filter((r) => BOUND.every((p) => !empty(r[BINDING[p]]) && eq(r[BINDING[p]], args[p]))).map((r) => r.id)
    assert.ok(want.length > 0)
    assert.deepEqual(ids(res), want)
})

test('contradictory bound params use the relaxed rule', async () => {
    const args = { portfolio: 'Verification', category: 'Interface IP' }
    const res = await handler(args)
    const want = relaxedExpected(args)
    assert.deepEqual(ids(res), want)
    if (want.length > 0) assert.match(res.content[0].text, /some of them/)
    else assert.deepEqual(res.structuredContent.records, [])
})

test('comma-separated bound string selects both values', async () => {
    const res = await handler({ category: 'Signoff, Interface IP' })
    const want = DATA.filter((r) => eq(r.category, 'Signoff') || eq(r.category, 'Interface IP')).map((r) => r.id)
    assert.deepEqual(ids(res), want)
    const res2 = await handler({ portfolio: 'Synopsys IP,Ansys Simulation' })
    const want2 = DATA.filter((r) => eq(r.portfolio, 'Synopsys IP') || eq(r.portfolio, 'Ansys Simulation')).map((r) => r.id)
    assert.deepEqual(ids(res2), want2)
})

test('records are whole dataset objects', async () => {
    const res = await handler({ portfolio: 'Ansys Simulation' })
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})
