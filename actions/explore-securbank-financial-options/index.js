const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'financial_goal', type: 'string', required: false, maxLength: 300 },
]

// action.params_binding is empty: financial_goal is context only and never filters.
const BINDING = {}

function pickKnown(args) {
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(args, p.name) && args[p.name] !== undefined) {
            known[p.name] = args[p.name]
        }
    }
    return known
}

function validate(known) {
    for (const p of PARAMS) {
        const has = Object.prototype.hasOwnProperty.call(known, p.name)
        if (!has) {
            if (p.required) return `Missing required parameter: ${p.name}.`
            continue
        }
        const v = known[p.name]
        if (p.type === 'string') {
            if (typeof v !== 'string') return `Parameter ${p.name} must be a string.`
            if (p.maxLength && v.length > p.maxLength) {
                return `Parameter ${p.name} must be at most ${p.maxLength} characters.`
            }
        }
    }
    return null
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = pickKnown(input)
    const error = validate(known)
    if (error) {
        return {
            content: [{ type: 'text', text: error }],
            structuredContent: { arguments: known, records: [] },
        }
    }
    // No bound params are supplied, so every record is selected in source order.
    const records = Object.keys(BINDING).length === 0 ? DATA.slice() : []
    const text = records.length
        ? `Found ${records.length} SecurBank offerings to explore for this goal.`
        : 'No SecurBank offerings were found.'
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
