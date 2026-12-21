const DATA = Array.from(require('./data.json'))

// action.params; params_binding is {} so every param is context only.
const PARAMS = [
    { name: 'primary_goal', type: 'string', required: false, maxLength: 160 },
    { name: 'profession_or_lifestyle', type: 'string', required: false, maxLength: 120 },
    { name: 'annual_eligible_spend', type: 'number', required: false },
    { name: 'pays_balance_in_full', type: 'boolean', required: false },
]

function typeError (param, value) {
    if (param.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return `${param.name} must be a number.`
        return null
    }
    if (param.type === 'boolean') {
        if (typeof value !== 'boolean') return `${param.name} must be true or false.`
        return null
    }
    if (typeof value !== 'string') return `${param.name} must be a string.`
    if (param.maxLength && value.length > param.maxLength) {
        return `${param.name} must be at most ${param.maxLength} characters.`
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
        if (param.required && (known[param.name] === undefined || known[param.name] === null || known[param.name] === '')) {
            return {
                content: [{ type: 'text', text: `Missing required parameter ${param.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (param.name in known && known[param.name] !== null) {
            const error = typeError(param, known[param.name])
            if (error) {
                return {
                    content: [{ type: 'text', text: `Invalid parameter: ${error}` }],
                    structuredContent: { arguments: known, records: [] },
                }
            }
        }
    }

    // No bound params: every published card profile is returned in source order.
    const records = DATA.slice()
    const count = records.length
    const text = count
        ? `Comparing your inputs with ${count} SecurBank card profile${count === 1 ? '' : 's'}; this is not an approval or financial advice.`
        : 'No SecurBank card profiles are available.'

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
