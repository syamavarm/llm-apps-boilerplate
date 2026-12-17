const DATA = Array.from(require('./data.json'))

// Params from action.params. params_binding is empty, so every param is
// context only: none of them filters the catalog.
const PARAMS = [
    { name: 'spending_priority', type: 'string', required: false, maxLength: 120 },
    { name: 'pays_balance_in_full', type: 'boolean', required: false },
    { name: 'annual_card_spend', type: 'number', required: false },
    { name: 'travel_frequency', type: 'string', required: false, maxLength: 40 },
    { name: 'profession', type: 'string', required: false, maxLength: 100 },
]


function typeOk(value, type) {
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    return typeof value === type
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    const reject = (text) => ({
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    })

    for (const p of PARAMS) {
        const has = Object.prototype.hasOwnProperty.call(known, p.name)
        if (!has) {
            if (p.required) return reject(`Missing required parameter: ${p.name}.`)
            continue
        }
        const value = known[p.name]
        if (!typeOk(value, p.type)) {
            return reject(`Parameter ${p.name} must be a ${p.type}.`)
        }
        if (p.type === 'string' && p.maxLength && Array.from(value).length > p.maxLength) {
            return reject(`Parameter ${p.name} must be at most ${p.maxLength} characters.`)
        }
    }

    // No bound params: select every record in source order.
    const records = DATA.slice()

    const text = records.length
        ? `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'} to compare against your priorities; this is not an approval decision.`
        : 'No SecurBank credit cards are available to compare.'

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
