const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'query', type: 'string', required: false },
    { name: 'sort', type: 'string', required: false },
    { name: 'limit', type: 'integer', required: false },
]

// params_binding is empty: every param is context only and never filters.
const BINDING = {}

function typeOk(type, value) {
    if (type === 'string') return typeof value === 'string'
    if (type === 'integer') return Number.isInteger(value)
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'boolean') return typeof value === 'boolean'
    return true
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    for (const p of PARAMS) {
        if (p.required && !(p.name in known)) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${p.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (p.name in known && known[p.name] !== null && !typeOk(p.type, known[p.name])) {
            return {
                content: [{ type: 'text', text: `Parameter ${p.name} must be of type ${p.type}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }

    const bound = Object.keys(BINDING).filter((name) => name in known)
    const records = bound.length === 0 ? DATA.slice() : DATA.filter(() => true)

    const text = records.length === 0
        ? 'No SecurBank credit cards matched.'
        : `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'}.`
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
