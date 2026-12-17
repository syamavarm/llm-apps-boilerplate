const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'project_goal', type: 'string', required: false, maxLength: 1000 },
    { name: 'industry', type: 'string', required: false, maxLength: 100 },
    { name: 'development_stage', type: 'string', required: false, maxLength: 120 },
    { name: 'technical_context', type: 'string', required: false, maxLength: 2000 },
    { name: 'priorities', type: 'string', required: false, maxLength: 500 },
]

// action.params_binding is empty: every param is context only and never filters.
const BINDING = {}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    for (const p of PARAMS) {
        const present = Object.prototype.hasOwnProperty.call(known, p.name)
        if (p.required && !present) {
            return reject(known, `Missing required parameter: ${p.name}.`)
        }
        if (!present) continue
        const v = known[p.name]
        if (typeof v !== p.type) {
            return reject(known, `Invalid parameter: ${p.name} must be a ${p.type}.`)
        }
        if (p.maxLength && [...v].length > p.maxLength) {
            return reject(known, `Invalid parameter: ${p.name} exceeds ${p.maxLength} characters.`)
        }
    }

    // No bound params, so every record is selected in source order.
    const records = DATA.filter(() => Object.keys(BINDING).length === 0)
    const n = records.length
    return {
        content: [{
            type: 'text',
            text: n
                ? `Found ${n} Synopsys solution area${n === 1 ? '' : 's'} to map against your objective.`
                : 'No Synopsys solution areas found.',
        }],
        structuredContent: { arguments: known, records },
    }
}

function reject(known, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    }
}
