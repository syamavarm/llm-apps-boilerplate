const test = require('node:test')
const assert = require('node:assert/strict')
const handler = require('../actions/view-synopsys-solution/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/view-synopsys-solution.json')
const DATA = require('../actions/view-synopsys-solution/data.json')
const fixture = require('../fixture.json')

const ids = (res) => res.structuredContent.records.map((r) => r.id)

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

test('records are whole data objects', async () => {
    const res = await handler({ solution_id: 'automotive' })
    assert.deepEqual(res.structuredContent.records, DATA.filter((r) => r.solution_id === 'automotive'))
})

for (const p of fixture.action.params.filter((x) => x.required)) {
    test(`missing required ${p.name} returns no records and names it`, async () => {
        const args = { ...example.arguments }
        delete args[p.name]
        const res = await handler(args)
        assert.deepEqual(res.structuredContent.records, [])
        assert.match(res.content[0].text, new RegExp(p.name))
        assert.equal(p.name in res.structuredContent.arguments, false)
    })
}

test('wrong type and over-long values are rejected naming the param', async () => {
    let res = await handler({ solution_id: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /solution_id/)
    res = await handler({ solution_id: 'a'.repeat(321) })
    assert.deepEqual(res.structuredContent.records, [])
    assert.match(res.content[0].text, /solution_id/)
})

test('no-match call keeps the same top-level keys', async () => {
    const res = await handler({ solution_id: 'no-such-solution' })
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(res.structuredContent.arguments, { solution_id: 'no-such-solution' })
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ solution_id: 'iot', extra: 'x' })
    assert.deepEqual(res.structuredContent.arguments, { solution_id: 'iot' })
})

test('solution_id filters on its own, case-insensitively, for every record', async () => {
    for (const rec of DATA) {
        const want = DATA.filter((r) => r.solution_id !== null && r.solution_id !== '' &&
            String(r.solution_id).toLowerCase() === String(rec.solution_id).toLowerCase()).map((r) => r.id)
        assert.deepEqual(ids(await handler({ solution_id: rec.solution_id })), want)
        assert.deepEqual(ids(await handler({ solution_id: String(rec.solution_id).toUpperCase() })), want)
    }
})

test('a record with an empty solution_id is never returned', async () => {
    const empties = DATA.filter((r) => r.solution_id === null || r.solution_id === '' || r.solution_id === undefined).map((r) => r.id)
    const all = DATA.map((r) => r.solution_id).filter(Boolean).join(',')
    const got = ids(await handler({ solution_id: all }))
    for (const id of empties) assert.equal(got.includes(id), false)
    assert.deepEqual(got, DATA.filter((r) => r.solution_id).map((r) => r.id))
})

test('comma-separated solution_id selects both records', async () => {
    const [a, b] = [DATA[0], DATA[2]]
    const res = await handler({ solution_id: `${a.solution_id}, ${b.solution_id}` })
    assert.deepEqual(ids(res), [a.id, b.id])
})
