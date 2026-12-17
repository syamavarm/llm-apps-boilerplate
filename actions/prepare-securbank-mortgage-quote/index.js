const DATA = Array.from(require('./data.json'))

// Params from action.params. params_binding is empty, so every param is
// context only: none filters records, and every call returns all of DATA.
const PARAMS = [
    { name: 'property_location', type: 'string', required: false, maxLength: 160 },
    { name: 'purchase_timeline', type: 'string', required: false, maxLength: 80 },
    { name: 'home_price', type: 'number', required: false },
    { name: 'down_payment', type: 'number', required: false },
    { name: 'loan_term_years', type: 'integer', required: false },
    { name: 'assumed_interest_rate', type: 'number', required: false },
]

const BINDING = {}

function typeError(param, value) {
    if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength && Array.from(value).length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
        return null
    }
    if (param.type === 'number') {
        return typeof value === 'number' && Number.isFinite(value) ? null : `${param.name} must be a number.`
    }
    if (param.type === 'integer') {
        return Number.isInteger(value) ? null : `${param.name} must be an integer.`
    }
    return null
}

function reject(known, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    }
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const param of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, param.name) && input[param.name] !== undefined) {
            known[param.name] = input[param.name]
        }
    }

    for (const param of PARAMS) {
        if (param.required && (known[param.name] === undefined || known[param.name] === null || known[param.name] === '')) {
            return reject(known, `Missing required parameter: ${param.name}.`)
        }
    }
    for (const param of PARAMS) {
        if (known[param.name] === undefined) continue
        const err = typeError(param, known[param.name])
        if (err) return reject(known, `Invalid parameter: ${err}`)
    }

    // No bound params: select every record in source order.
    const records = Object.keys(BINDING).length === 0 ? DATA.slice() : []

    const text = records.length
        ? 'Prepared a non-binding mortgage scenario for SecurBank\'s quote form; the payment is illustrative only.'
        : 'No SecurBank mortgage offering is available for this scenario.'

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
