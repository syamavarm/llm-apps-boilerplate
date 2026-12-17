const DATA = Array.from(require('./data.json'))

// action.params from the fixture. params_binding is empty, so no param filters:
// every param is context only and every valid call returns the whole catalog.
const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 160 },
    { name: 'category', type: 'string', required: false, maxLength: 64 },
    { name: 'sort', type: 'string', required: false, maxLength: 32 },
    { name: 'limit', type: 'integer', required: false },
]

function typeError(param, value) {
    if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength && Array.from(value).length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
    } else if (param.type === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value)) return `${param.name} must be an integer.`
    }
    return null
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
        const present = Object.prototype.hasOwnProperty.call(known, param.name)
        if (!present || known[param.name] === null) {
            if (param.required) {
                return {
                    content: [{ type: 'text', text: `Missing required parameter: ${param.name}.` }],
                    structuredContent: { arguments: known, records: [] },
                }
            }
            continue
        }
        const error = typeError(param, known[param.name])
        if (error) {
            return {
                content: [{ type: 'text', text: `Invalid parameter: ${error}` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }

    const records = DATA.slice()
    const noun = records.length === 1 ? 'credit card' : 'credit cards'
    const text = records.length
        ? `Found ${records.length} SecurBank ${noun}.`
        : 'No SecurBank credit cards found.'
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
