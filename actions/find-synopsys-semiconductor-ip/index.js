const DATA = Array.from(require('./data.json'))

// action.params; params_binding is empty, so every param is context only.
const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 240 },
    { name: 'ip_category', type: 'string', required: false, maxLength: 80 },
    { name: 'interface_or_standard', type: 'string', required: false, maxLength: 100 },
    { name: 'target_market', type: 'string', required: false, maxLength: 100 },
    { name: 'process_node', type: 'string', required: false, maxLength: 80 },
]

const PARAMS_BINDING = {}

function reply (text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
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
        const value = known[p.name]
        if (value === undefined || value === null) {
            if (p.required) return reply(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (typeof value !== p.type) {
            return reply(`Invalid parameter: ${p.name} must be a ${p.type}.`, known, [])
        }
        if (p.maxLength && value.length > p.maxLength) {
            return reply(`Invalid parameter: ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    // No param is bound to a record field, so no supplied value filters the records.
    const bound = Object.keys(PARAMS_BINDING).filter((name) => known[name] !== undefined && known[name] !== null)
    void bound
    const records = DATA.slice()

    const n = records.length
    const text = n === 0
        ? 'No Synopsys offerings found.'
        : `Found ${n} Synopsys ${n === 1 ? 'offering' : 'offerings'}.`
    return reply(text, known, records)
}
