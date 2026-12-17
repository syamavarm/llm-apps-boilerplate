const DATA = Array.from(require('./data.json'))

// Declared params of estimate-securbank-mortgage-scenario. None is required
// and params_binding is empty, so no param filters the records.
const PARAMS = [
    { name: 'home_price', type: 'number', required: false },
    { name: 'down_payment', type: 'number', required: false },
    { name: 'annual_interest_rate', type: 'number', required: false },
    { name: 'term_years', type: 'integer', required: false },
    { name: 'repayment_frequency', type: 'string', required: false, maxLength: 16 },
]

const BINDING = {}

function typeError(param, value) {
    if (param.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return `${param.name} must be a number.`
    } else if (param.type === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value)) return `${param.name} must be an integer.`
    } else if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength && value.length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
    }
    return null
}

function result(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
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
            return result(`Missing required parameter: ${param.name}.`, known, [])
        }
    }
    for (const param of PARAMS) {
        if (known[param.name] === undefined || known[param.name] === null) continue
        const error = typeError(param, known[param.name])
        if (error) return result(`Invalid parameter: ${error}`, known, [])
    }

    // No bound params: every record is selected, in source order.
    const bound = Object.keys(BINDING).filter((name) => known[name] !== undefined)
    const records = bound.length === 0 ? DATA.slice() : []

    if (records.length === 0) {
        return result('No SecurBank mortgage option matched this scenario.', known, records)
    }
    const noun = records.length === 1 ? 'option' : 'options'
    return result(
        `Illustrative repayment scenario with ${records.length} SecurBank mortgage ${noun}; this is not a lending offer.`,
        known,
        records,
    )
}
