const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'financial_goal', type: 'string', required: false, maxLength: 300 },
    { name: 'time_horizon', type: 'string', required: false, maxLength: 40 },
    { name: 'liquidity_priority', type: 'string', required: false, maxLength: 80 },
]


function reject(known, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    }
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
        const value = known[p.name]
        if (value === undefined || value === null) {
            if (p.required) return reject(known, `Missing required parameter: ${p.name}.`)
            continue
        }
        if (typeof value !== p.type) {
            return reject(known, `Parameter ${p.name} must be a ${p.type}.`)
        }
        if (p.maxLength && [...value].length > p.maxLength) {
            return reject(known, `Parameter ${p.name} must be at most ${p.maxLength} characters.`)
        }
    }

    // No bound params: every call selects every record in source order.
    const records = DATA.slice()
    const text = records.length === 0
        ? 'No SecurBank account options found.'
        : `Found ${records.length} SecurBank account option${records.length === 1 ? '' : 's'}; general information only, not investment or tax advice.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
