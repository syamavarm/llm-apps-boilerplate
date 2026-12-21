const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../actions/assess-securbank-credit-card-fit/index.js')
const example = require('../eds/example.json')
const expected = require('../eds/assess-securbank-credit-card-fit.json')
const fixture = require('../fixture.json')

const ALL_IDS = fixture.dataset.records.map((r) => r.id)

test('example arguments reproduce the canonical tool result (parity)', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent, expected)
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), example.record_ids)
})

test('content[0] is a single text block', async () => {
    const result = await handler(example.arguments)
    assert.equal(result.content[0].type, 'text')
    assert.equal(typeof result.content[0].text, 'string')
    assert.deepEqual(Object.keys(result.content[0]).sort(), ['text', 'type'])
})

test('no required params: an empty call returns every record in source order', async () => {
    assert.equal(fixture.action.params.filter((p) => p.required).length, 0)
    const result = await handler({})
    assert.deepEqual(result.structuredContent.arguments, {})
    assert.deepEqual(result.structuredContent.records.map((r) => r.id), ALL_IDS)
})

test('params_binding is empty, so unbound params never filter', async () => {
    assert.deepEqual(fixture.action.params_binding, {})
    for (const args of [
        { primary_goal: 'lower fees' },
        { profession_or_lifestyle: 'nothing-matches-this-zzz' },
        { annual_eligible_spend: 50000 },
        { pays_balance_in_full: false },
    ]) {
        const result = await handler(args)
        assert.deepEqual(result.structuredContent.arguments, args)
        assert.deepEqual(result.structuredContent.records.map((r) => r.id), ALL_IDS)
    }
})

test('records are whole objects from the dataset', async () => {
    const result = await handler(example.arguments)
    assert.deepEqual(result.structuredContent.records, fixture.dataset.records)
})

test('unknown keys are dropped from arguments', async () => {
    const result = await handler({ primary_goal: 'travel rewards', card_id: 'apex-card', extra: 1 })
    assert.deepEqual(result.structuredContent.arguments, { primary_goal: 'travel rewards' })
})

test('rejected calls return records [] with the same top-level keys and name the param', async () => {
    const cases = [
        [{ annual_eligible_spend: 'lots' }, 'annual_eligible_spend'],
        [{ pays_balance_in_full: 'yes' }, 'pays_balance_in_full'],
        [{ primary_goal: 42 }, 'primary_goal'],
        [{ primary_goal: 'x'.repeat(161) }, 'primary_goal'],
        [{ profession_or_lifestyle: 'x'.repeat(121) }, 'profession_or_lifestyle'],
    ]
    for (const [args, name] of cases) {
        const result = await handler(args)
        assert.deepEqual(Object.keys(result.structuredContent).sort(), Object.keys(expected).sort())
        assert.deepEqual(result.structuredContent.records, [])
        assert.match(result.content[0].text, new RegExp(name))
    }
})

test('content never lists record names', async () => {
    const result = await handler(example.arguments)
    for (const r of fixture.dataset.records) {
        assert.ok(!result.content[0].text.includes(r.name))
    }
})
