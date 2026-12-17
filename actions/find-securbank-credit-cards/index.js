const DATA = Array.from(require('./data.json'))

// From action.params. params_binding is empty, so no param filters records;
// query, card_goal and limit are context only.
const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 120 },
    { name: 'card_goal', type: 'string', required: false, maxLength: 60 },
    { name: 'limit', type: 'integer', required: false },
]

function validate(args) {
    for (const p of PARAMS) {
        const has = Object.prototype.hasOwnProperty.call(args, p.name) && args[p.name] !== undefined
        if (!has) {
            if (p.required) return `Missing required parameter: ${p.name}.`
            continue
        }
        const v = args[p.name]
        if (p.type === 'string') {
            if (typeof v !== 'string') return `Parameter ${p.name} must be a string.`
            if (p.maxLength && v.length > p.maxLength) {
                return `Parameter ${p.name} must be at most ${p.maxLength} characters.`
            }
        } else if (p.type === 'integer') {
            if (typeof v !== 'number' || !Number.isInteger(v)) return `Parameter ${p.name} must be an integer.`
        }
    }
    return null
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    const error = validate(input)
    if (error) {
        return {
            content: [{ type: 'text', text: error }],
            structuredContent: { arguments: known, records: [] },
        }
    }

    const records = DATA.slice()
    const n = records.length
    return {
        content: [{ type: 'text', text: n === 0 ? 'No SecurBank credit cards found.' : `Found ${n} SecurBank credit card${n === 1 ? '' : 's'}.` }],
        structuredContent: { arguments: known, records },
    }
}
