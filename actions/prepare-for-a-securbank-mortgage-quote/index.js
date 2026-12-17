const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'home_buying_goal', type: 'string', required: false, maxLength: 300 },
    { name: 'estimated_property_price', type: 'number', required: false },
    { name: 'deposit_amount', type: 'number', required: false },
    { name: 'property_location', type: 'string', required: false, maxLength: 120 },
    { name: 'purchase_timeline', type: 'string', required: false, maxLength: 40 },
]

// params_binding is empty: no param filters records; every param is context only.
const BINDING = {}

function result(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}

function validate(param, value) {
    if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength && Array.from(value).length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
    } else if (param.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return `${param.name} must be a number.`
        if (value < 0) return `${param.name} must not be negative.`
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

    for (const p of PARAMS) {
        if (p.required && (known[p.name] === undefined || known[p.name] === null || known[p.name] === '')) {
            return result(`Missing required parameter ${p.name}.`, known, [])
        }
    }
    for (const p of PARAMS) {
        if (known[p.name] === undefined) continue
        const err = validate(p, known[p.name])
        if (err) return result(`Invalid parameter: ${err}`, known, [])
    }

    const bound = Object.keys(BINDING).filter((k) => known[k] !== undefined)
    // With no bound params supplied, every record is selected in source order.
    const records = bound.length === 0 ? DATA.slice() : DATA.slice()

    const text = records.length
        ? `Prepared a quote-ready summary with ${records.length} SecurBank home loan offers; this does not estimate approval or rates.`
        : 'No SecurBank home loan offers are available for this summary.'
    return result(text, known, records)
}
