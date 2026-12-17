const DATA = Array.from(require('./data.json'))

// action.params from the fixture. params_binding is empty, so every param is
// context only: none filters the records.
const PARAMS = [
    { name: 'rewards_priority', type: 'string', maxLength: 80 },
    { name: 'spending_pattern', type: 'string', maxLength: 240 },
    { name: 'pays_balance_in_full', type: 'boolean' },
    { name: 'annual_card_spend', type: 'number' },
    { name: 'travel_frequency', type: 'string', maxLength: 40 },
]
const REQUIRED = []

function result(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}

function typeError(spec, value) {
    if (spec.type === 'string') {
        if (typeof value !== 'string') return `${spec.name} must be a string.`
        if (spec.maxLength && [...value].length > spec.maxLength) {
            return `${spec.name} must be at most ${spec.maxLength} characters.`
        }
    } else if (spec.type === 'boolean') {
        if (typeof value !== 'boolean') return `${spec.name} must be true or false.`
    } else if (spec.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return `${spec.name} must be a number.`
    }
    return null
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const spec of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, spec.name) && input[spec.name] !== undefined) {
            known[spec.name] = input[spec.name]
        }
    }

    for (const name of REQUIRED) {
        if (!(name in known) || known[name] === null || known[name] === '') {
            return result(`Missing required parameter: ${name}.`, known, [])
        }
    }
    for (const spec of PARAMS) {
        if (!(spec.name in known)) continue
        const error = typeError(spec, known[spec.name])
        if (error) return result(`Invalid parameter: ${error}`, known, [])
    }

    // No bound params: every published card is returned in source order.
    const records = DATA.slice()
    const n = records.length
    const text = n === 0
        ? 'No SecurBank cards are available to compare.'
        : `Found ${n} SecurBank card${n === 1 ? '' : 's'} to weigh against your preferences; this is not an approval assessment.`
    return result(text, known, records)
}
