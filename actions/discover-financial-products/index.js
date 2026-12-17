const DATA = Array.from(require('./data.json'))

// action.params; params_binding is empty, so both params are context only.
const PARAMS = [
    { name: 'financial_goal', type: 'string', required: false, maxLength: 120 },
    { name: 'customer_context', type: 'string', required: false, maxLength: 600 },
]

const reject = (known, text) => ({
    content: [{ type: 'text', text }],
    structuredContent: { arguments: known, records: [] },
})

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null) {
            if (p.required) return reject(known, `Missing required parameter: ${p.name}.`)
            continue
        }
        if (typeof value !== p.type) {
            return reject(known, `Parameter ${p.name} must be a ${p.type}.`)
        }
        if (p.maxLength && Array.from(value).length > p.maxLength) {
            return reject(known, `Parameter ${p.name} must be at most ${p.maxLength} characters.`)
        }
    }

    // No bound params: every record is returned in source order.
    const records = DATA.slice()
    const text = records.length
        ? `Found ${records.length} SecurBank offerings.`
        : 'No SecurBank offerings are available.'

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
