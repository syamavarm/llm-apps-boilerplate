const DATA = Array.from(require('./data.json'))

// action.params: all optional strings; params_binding is {} so none filters.
const PARAMS = [
    { name: 'project_goal', type: 'string', required: false, maxLength: 500 },
    { name: 'industry', type: 'string', required: false, maxLength: 100 },
    { name: 'development_stage', type: 'string', required: false, maxLength: 120 },
    { name: 'engineering_challenges', type: 'string', required: false, maxLength: 800 },
]

const BINDING = {}

function isEmpty(value) {
    return value === undefined || value === null || value === '' ||
        (Array.isArray(value) && value.length === 0)
}

function reject(known, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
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
        const value = known[param.name]
        if (param.required && isEmpty(value)) {
            return reject(known, `Missing required parameter: ${param.name}.`)
        }
        if (value === undefined || value === null) continue
        if (typeof value !== param.type) {
            return reject(known, `Parameter ${param.name} must be a ${param.type}.`)
        }
        if (param.maxLength && Array.from(value).length > param.maxLength) {
            return reject(known, `Parameter ${param.name} must be at most ${param.maxLength} characters.`)
        }
    }

    // No param is bound, so every record is selected in source order.
    const records = DATA.filter(() => Object.keys(BINDING).length === 0)

    const count = records.length
    const text = count === 0
        ? 'No Synopsys solution areas or products were found for this workflow.'
        : `Mapped ${count} Synopsys product${count === 1 ? '' : 's'} across the public portfolio to this engineering workflow.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
