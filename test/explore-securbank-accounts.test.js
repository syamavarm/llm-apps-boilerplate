const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/explore-securbank-accounts/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/explore-securbank-accounts.json')
const fixture = require('../fixture.json')

const ALL_IDS = fixture.dataset.records.map((r) => r.id)

test('example arguments return the canonical tool result', async () => {
    const res = await handler(example.arguments)
    assert.deepEqual(res.structuredContent, expected)
})

test('content[0] is a text item', async () => {
    const res = await handler(example.arguments)
    assert.equal(res.content[0].type, 'text')
    assert.equal(typeof res.content[0].text, 'string')
    assert.deepEqual(Object.keys(res.content[0]).sort(), ['text', 'type'])
})

test('no required params: calling with no arguments returns every record in source order', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.arguments, {})
    assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('unbound account_goal is context only and never filters', async () => {
    for (const goal of ['investing', 'liquidity', 'retirement planning', 'nothing-matches-xyz', 'saving,investing']) {
        const res = await handler({ account_goal: goal })
        assert.deepEqual(res.structuredContent.arguments, { account_goal: goal })
        assert.deepEqual(res.structuredContent.records.map((r) => r.id), ALL_IDS)
    }
})

test('unknown keys are dropped from arguments', async () => {
    const res = await handler({ account_goal: 'saving', foo: 'bar' })
    assert.deepEqual(res.structuredContent.arguments, { account_goal: 'saving' })
})

test('wrong type for account_goal returns no records with the example keys and names the param', async () => {
    const res = await handler({ account_goal: 42 })
    assert.deepEqual(res.structuredContent.records, [])
    assert.deepEqual(Object.keys(res.structuredContent).sort(), Object.keys(expected).sort())
    assert.match(res.content[0].text, /account_goal/)
})

test('records are whole objects from the dataset', async () => {
    const res = await handler({})
    assert.deepEqual(res.structuredContent.records, fixture.dataset.records)
})
