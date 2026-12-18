const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'project_goal', type: 'string', required: false, maxLength: 1000 },
    { name: 'industry', type: 'string', required: false, maxLength: 80 },
    { name: 'development_stage', type: 'string', required: false, maxLength: 100 },
    { name: 'technical_constraints', type: 'string', required: false, maxLength: 1500 },
    { name: 'current_toolchain', type: 'string', required: false, maxLength: 1000 },
    { name: 'focus_areas', type: 'string', required: false, maxLength: 500 },
]

// action.params_binding is empty: every param is context only and never filters.

function reject(known, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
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

    const records = DATA.slice()
    return {
        content: [{
            type: 'text',
            text: `Found ${records.length} Synopsys portfolio areas to map against this project; technical fit still needs validation.`,
        }],
        structuredContent: { arguments: known, records },
    }
}
