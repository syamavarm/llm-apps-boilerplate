'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/search-synopsys-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/search-synopsys-products.json')
const fixture = require('../fixture.json')

const DATA = fixture.dataset.records
const BINDING = fixture.action.params_binding
const ids = (res) => res.structuredContent.records.map((r) => r.id)

const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const eq = (field, value) => !empty(field) &&
    String(field).trim().toLowerCase() === String(value).trim().toLowerCase()

function expectedIds(args) {
    const names = Object.keys(BINDING).filter((n) => !empty(args[n]))
    const exact = DATA.filter((r) => names.every((n) => eq(r[BINDING[n]], args[n])))
    if (exact.length || names.length < 2) return { ids: exact.map((r) => r.id), relaxed: false }
    const relaxed = DATA.filter((r) => {
        let hit = 0
        for (const n of names) {
            const f = r[BINDING[n]]
            if (empty(f)) continue
            if (!eq(f, args[n])) return false
            hit += 1
        }
        return hit > 0
    })
    return { ids: relaxed.map((r) => r.id), relaxed: true }
}

test('example arguments reproduce the canonical tool result (parity)', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
    assert.deepEqual(ids(res), example.record_ids)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.ok(res.content[0].text.length > 0)
})

test('no required params: an empty call returns every record in source order', async () => {
    const res = await handler({})
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
    assert.deepEqual(res.structuredContent.arguments, {})
})

test('invalid param types and lengths are rejected naming the param', async () => {
    for (const [args, name] of [
        [{ portfolio_area: 5 }, 'portfolio_area'],
        [{ category: ['Signoff'] }, 'category'],
        [{ limit: 2.5 }, 'limit'],
        [{ limit: '3' }, 'limit'],
        [{ query: 'x'.repeat(301) }, 'query'],
        [{ sort: 'y'.repeat(41) }, 'sort'],
    ]) {
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.ok(res.content[0].text.includes(name), `${name} named`)
        assert.deepEqual(Object.keys(res.structuredContent), Object.keys(expected))
    }
})

test('unknown keys are dropped; unbound params never filter', async () => {
    const res = await handler({ portfolio_area: 'Design', foo: 'bar', sort: 'name', limit: 1, query: 'zzz' })
    assert.deepEqual(res.structuredContent.arguments, { portfolio_area: 'Design', sort: 'name', limit: 1, query: 'zzz' })
    assert.deepEqual(ids(res), expectedIds({ portfolio_area: 'Design' }).ids)
})

test('no-match call returns the same top-level keys as the example', async () => {
    const res = await handler({ category: 'No Such Category' })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(Object.keys(res).sort(), ['content', 'structuredContent'])
})

test('each bound param filters on its own and skips records with an empty field', async () => {
    for (const [param, field] of Object.entries(BINDING)) {
        const values = [...new Set(DATA.map((r) => r[field]).filter((v) => !empty(v)))]
        for (const value of values) {
            const res = await handler({ [param]: value.toUpperCase() })
            const want = DATA.filter((r) => eq(r[field], value)).map((r) => r.id)
            assert.deepEqual(ids(res), want, `${param}=${value}`)
            for (const r of res.structuredContent.records) assert.ok(!empty(r[field]))
        }
    }
    const nullCategory = DATA.filter((r) => empty(r.category)).map((r) => r.id)
    assert.ok(nullCategory.length > 0)
    const res = await handler({ category: 'Signoff' })
    for (const id of nullCategory) assert.ok(!ids(res).includes(id))
})

test('two bound params with an exact match return only exact matches', async () => {
    const args = { portfolio_area: 'Design', category: 'Physical Implementation' }
    const want = expectedIds(args)
    assert.equal(want.relaxed, false)
    assert.ok(want.ids.length > 0)
    const res = await handler(args)
    assert.deepEqual(ids(res), want.ids)
    assert.ok(!/some of them/.test(res.content[0].text))
})

test('two bound params without an exact match fall back to the relaxed selection', async () => {
    const args = { portfolio_area: 'Design', category: 'Interface IP' }
    const want = expectedIds(args)
    assert.equal(want.relaxed, true)
    assert.ok(want.ids.length > 0)
    const res = await handler(args)
    assert.deepEqual(ids(res), want.ids)
    assert.match(res.content[0].text, /match some of them/)
    for (const r of res.structuredContent.records) {
        assert.ok(empty(r.portfolio_area) || eq(r.portfolio_area, args.portfolio_area))
        assert.ok(empty(r.category) || eq(r.category, args.category))
    }
})

test('relaxed fallback returns nothing when every record contradicts a value', async () => {
    const args = { portfolio_area: 'Synopsys IP', category: 'Simulation' }
    const want = expectedIds(args)
    assert.deepEqual(want.ids, [])
    const res = await handler(args)
    assert.deepEqual(ids(res), [])
})

test('comma-separated bound value selects records of both values', async () => {
    const res = await handler({ category: 'Signoff, Security IP' })
    const want = DATA.filter((r) => eq(r.category, 'Signoff') || eq(r.category, 'Security IP')).map((r) => r.id)
    assert.ok(want.length >= 2)
    assert.deepEqual(ids(res), want)
    const area = await handler({ portfolio_area: 'Verification Family,Synopsys IP' })
    const wantArea = DATA.filter((r) => r.portfolio_area !== 'Design').map((r) => r.id)
    assert.deepEqual(ids(area), wantArea)
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({ portfolio_area: 'Synopsys IP' })
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})
