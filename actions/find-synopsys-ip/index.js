const DATA = Array.from(require('./data.json'))

// Params from action.params. params_binding is empty, so every param is
// context only: none filters records, and none is required.
const PARAMS = {
    query: { type: 'string', maxLength: 300 },
    ip_type: { type: 'string', maxLength: 100 },
    interface_standard: { type: 'string', maxLength: 160 },
    target_application: { type: 'string', maxLength: 300 },
    foundry_or_process: { type: 'string', maxLength: 160 },
    technical_requirements: { type: 'string', maxLength: 1500 },
}
const REQUIRED = []
const BINDING = {}

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function matchesValue(field, value) {
    if (isEmpty(field)) return false
    if (Array.isArray(field)) return field.some((item) => matchesValue(item, value))
    const target = String(value).trim().toLowerCase()
    const own = String(field).trim().toLowerCase()
    if (own === target) return true
    if (typeof value === 'string' && value.includes(',')) {
        return value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).includes(own)
    }
    return false
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const name of Object.keys(PARAMS)) {
        if (Object.prototype.hasOwnProperty.call(input, name) && input[name] !== undefined) {
            known[name] = input[name]
        }
    }

    for (const name of REQUIRED) {
        if (isEmpty(known[name])) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }
    for (const [name, spec] of Object.entries(PARAMS)) {
        if (!(name in known)) continue
        const value = known[name]
        if (typeof value !== spec.type) {
            return {
                content: [{ type: 'text', text: `Parameter ${name} must be a ${spec.type}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (spec.maxLength && value.length > spec.maxLength) {
            return {
                content: [{ type: 'text', text: `Parameter ${name} must be at most ${spec.maxLength} characters.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }

    const bound = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((record) => bound.every((name) => matchesValue(record[BINDING[name]], known[name])))
    let relaxed = false
    if (bound.length >= 2 && records.length === 0) {
        records = DATA.filter((record) => {
            let hit = false
            for (const name of bound) {
                const field = record[BINDING[name]]
                if (isEmpty(field)) continue
                if (!matchesValue(field, known[name])) return false
                hit = true
            }
            return hit
        })
        relaxed = records.length > 0
    }

    const count = records.length
    const text = count === 0
        ? 'No Synopsys offerings match this request.'
        : relaxed
            ? `No offering matches every filter; showing ${count} that match some of them.`
            : `Found ${count} Synopsys ${count === 1 ? 'offering' : 'offerings'} to review for this request.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
