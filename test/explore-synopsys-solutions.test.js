const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/explore-synopsys-solutions/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explore-synopsys-solutions.json')
const fixture = require('../fixture.json')

const RECORDS = fixture.dataset.records
const BINDING = fixture.action.params_binding
const PARAMS = fixture.action.params

const ids = (res) => res.structuredContent.records.map((r) => r.id)
const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const eq = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase()

test('example arguments reproduce the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('required params: none declared; each missing required param would be rejected', async () => {
    const required = PARAMS.filter((p) => p.required)
    for (const p of required) {
        const args = { ...example.arguments }
        delete args[p.name]
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(p.name))
    }
    assert.equal(required.length, 0)
})

test('invalid types and lengths are rejected naming the param', async () => {
    for (const [name, value] of [['industry', 5], ['technology', ['Cloud']], ['question', 'x'.repeat(501)], ['limit', 2.5], ['limit', '3']]) {
        const res = await handler({ [name]: value })
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(name))
        assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    }
})

test('unknown keys are dropped and arguments are echoed unchanged', async () => {
    const res = await handler({ industry: 'Medical', bogus: 1, limit: 2 })
    assert.deepEqual(res.structuredContent.arguments, { industry: 'Medical', limit: 2 })
})

test('no-match call returns the same top-level keys', async () => {
    const res = await handler({ industry: 'Underwater Basket Weaving' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('no bound params returns every record in source order', async () => {
    const res = await handler({ question: 'What does Synopsys offer?' })
    assert.deepEqual(ids(res), RECORDS.map((r) => r.id))
})

test('each bound param filters on its own and skips records with an empty field', async () => {
    for (const [param, field] of Object.entries(BINDING)) {
        const sample = RECORDS.find((r) => !empty(r[field]))
        const value = sample[field].toUpperCase()
        const res = await handler({ [param]: value })
        const want = RECORDS.filter((r) => !empty(r[field]) && eq(r[field], value)).map((r) => r.id)
        assert.deepEqual(ids(res), want)
        assert.ok(want.length > 0)
        for (const r of res.structuredContent.records) assert.ok(!empty(r[field]))
    }
})

test('two bound params: exact matches only, else relaxed selection', async () => {
    const params = Object.keys(BINDING)
    assert.ok(params.length >= 2)
    const matches = (r, vals) => {
        let any = false
        for (const p of params) {
            const f = r[BINDING[p]]
            if (empty(f)) continue
            if (!eq(f, vals[p])) return false
            any = true
        }
        return any
    }
    const exactRec = RECORDS.find((r) => params.every((p) => !empty(r[BINDING[p]])))
    if (exactRec) {
        const vals = Object.fromEntries(params.map((p) => [p, exactRec[BINDING[p]]]))
        const res = await handler(vals)
        const want = RECORDS.filter((r) => params.every((p) => !empty(r[BINDING[p]]) && eq(r[BINDING[p]], vals[p]))).map((r) => r.id)
        assert.deepEqual(ids(res), want)
    }
    const ind = RECORDS.find((r) => !empty(r.industry))
    const tech = RECORDS.find((r) => !empty(r.technology))
    const vals = { industry: ind.industry, technology: tech.technology }
    const exact = RECORDS.filter((r) => params.every((p) => !empty(r[BINDING[p]]) && eq(r[BINDING[p]], vals[p])))
    assert.equal(exact.length, 0)
    const want = RECORDS.filter((r) => matches(r, vals)).map((r) => r.id)
    const res = await handler(vals)
    assert.deepEqual(ids(res), want)
    assert.ok(want.length > 0)
    assert.match(res.content[0].text, /match some/i)

    const none = await handler({ industry: 'Nope', technology: 'Also nope' })
    assert.deepEqual(ids(none), RECORDS.filter((r) => matches(r, { industry: 'Nope', technology: 'Also nope' })).map((r) => r.id))
    assert.deepEqual(ids(none), [])
})

test('comma-separated value selects both records', async () => {
    for (const [param, field] of Object.entries(BINDING)) {
        const two = RECORDS.filter((r) => !empty(r[field])).slice(0, 2)
        const res = await handler({ [param]: `${two[0][field]} , ${two[1][field]}` })
        assert.deepEqual(ids(res), two.map((r) => r.id))
    }
})

test('limit and question are context only', async () => {
    const res = await handler({ industry: 'AI Infrastructure, Medical, Memory', limit: 1, question: 'Memory?' })
    assert.equal(res.structuredContent.records.length, 3)
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, RECORDS)
})
