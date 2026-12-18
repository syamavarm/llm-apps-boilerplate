const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/discover-synopsys-products/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/discover-synopsys-products.json')
const DATA = require('../actions/discover-synopsys-products/data.json')
const fixture = require('../fixture.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text block', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('each missing required param is rejected by name', async () => {
    const required = fixture.action.params.filter((p) => p.required)
    for (const p of required) {
        const args = { ...example.arguments }
        delete args[p.name]
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(p.name))
    }
})

test('invalid types are rejected and name the param', async () => {
    let res = await handler({ portfolio_area: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /portfolio_area/)
    res = await handler({ limit: 2.5 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /limit/)
    res = await handler({ query: 'x'.repeat(241) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /query/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ portfolio_area: 'No Such Area' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { portfolio_area: 'No Such Area' })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ portfolio_area: 'IP', bogus: 1 })
    assert.deepEqual(res.structuredContent.arguments, { portfolio_area: 'IP' })
})

test('portfolio_area filters on its own, case-insensitively, skipping empty fields', async () => {
    const areas = [...new Set(DATA.map((r) => r.portfolio_area).filter((v) => !isEmpty(v)))]
    for (const area of areas) {
        const want = DATA.filter((r) => !isEmpty(r.portfolio_area) && r.portfolio_area.toLowerCase() === area.toLowerCase()).map((r) => r.id)
        const res = await handler({ portfolio_area: area.toUpperCase() })
        assert.deepEqual(ids(res), want)
        for (const r of res.structuredContent.records) assert.ok(!isEmpty(r.portfolio_area))
    }
})

test('unbound params never filter', async () => {
    const res = await handler({ query: 'zzz-nothing', sort: 'alphabetical', limit: 1 })
    assert.deepEqual(ids(res), DATA.map((r) => r.id))
})

test('comma-separated portfolio_area selects both values', async () => {
    const res = await handler({ portfolio_area: 'Optical Design, Photonic Design' })
    const want = DATA.filter((r) => ['optical design', 'photonic design'].includes(String(r.portfolio_area).toLowerCase())).map((r) => r.id)
    assert.ok(want.length >= 2)
    assert.deepEqual(ids(res), want)
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({ portfolio_area: 'System' })
    for (const r of res.structuredContent.records) {
        assert.deepEqual(r, DATA.find((d) => d.id === r.id))
    }
})
