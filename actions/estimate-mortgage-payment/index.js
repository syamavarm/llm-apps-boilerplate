const DATA = Array.from(require('./data.json'))

// action.params from the fixture. params_binding is empty, so every param is
// context only: none filters records, and the widget computes the scenario.
const PARAMS = [
    { name: 'loan_amount', type: 'number', required: false },
    { name: 'down_payment', type: 'number', required: false },
    { name: 'annual_interest_rate', type: 'number', required: false },
    { name: 'term_years', type: 'integer', required: false },
    { name: 'currency', type: 'string', required: false, maxLength: 3 },
]

function typeError(param, value) {
    if (param.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return `${param.name} must be a number.`
    } else if (param.type === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value)) return `${param.name} must be an integer.`
    } else if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength !== undefined && value.length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
    }
    return null
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const param of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, param.name) && input[param.name] !== undefined) {
            known[param.name] = input[param.name]
        }
    }

    for (const param of PARAMS) {
        if (param.required && (known[param.name] === undefined || known[param.name] === null)) {
            return {
                content: [{ type: 'text', text: `Missing required parameter ${param.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }
    for (const param of PARAMS) {
        if (known[param.name] === undefined || known[param.name] === null) continue
        const error = typeError(param, known[param.name])
        if (error) {
            return {
                content: [{ type: 'text', text: `Invalid parameter: ${error}` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }

    const records = DATA.slice()
    return {
        content: [{
            type: 'text',
            text: 'Prepared an illustrative mortgage payment scenario from your assumptions; it is not a lending offer or approval.',
        }],
        structuredContent: { arguments: known, records },
    }
}
