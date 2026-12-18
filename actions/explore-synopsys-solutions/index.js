const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 240 },
    { name: 'industry', type: 'string', required: false, maxLength: 100 },
    { name: 'technology', type: 'string', required: false, maxLength: 120 },
]

// params_binding is empty: every param is context only and never filters.
module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null) {
            if (p.required) {
                return reject(known, `Missing required parameter "${p.name}".`)
            }
            continue
        }
        if (typeof value !== 'string') {
            return reject(known, `Parameter "${p.name}" must be a string.`)
        }
        if (value.length > p.maxLength) {
            return reject(known, `Parameter "${p.name}" must be at most ${p.maxLength} characters.`)
        }
    }

    const records = DATA.slice()
    const text = records.length
        ? `Found ${records.length} Synopsys solution areas to explore.`
        : 'No Synopsys solution areas are available.'
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}

function reject(known, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    }
}
