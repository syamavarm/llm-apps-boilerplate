const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'product_ids', type: 'string', required: true, maxLength: 320 },
]

const BINDING = { product_ids: 'product_id' }

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function norm(value) {
    return String(value).trim().toLowerCase()
}

function fieldValues(record, field) {
    const value = record ? record[field] : undefined
    if (isEmpty(value)) return []
    return (Array.isArray(value) ? value : [value]).filter((v) => !isEmpty(v)).map(norm)
}

// Returns the index of the argument item a record matches, or -1.
function matchIndex(record, field, arg) {
    const values = fieldValues(record, field)
    if (values.length === 0) return -1
    const whole = norm(arg)
    if (values.includes(whole)) return 0
    const items = String(arg).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    for (let i = 0; i < items.length; i += 1) {
        if (values.includes(items[i])) return i
    }
    return -1
}

function result(known, records, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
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
        if (p.required && (value === undefined || value === null || (typeof value === 'string' && value.trim() === ''))) {
            return result(known, [], `Missing required parameter: ${p.name}.`)
        }
        if (value !== undefined && p.type === 'string' && typeof value !== 'string') {
            return result(known, [], `Parameter ${p.name} must be a string.`)
        }
        if (typeof value === 'string' && p.maxLength && value.length > p.maxLength) {
            return result(known, [], `Parameter ${p.name} is longer than ${p.maxLength} characters.`)
        }
    }

    const arg = known.product_ids
    const field = BINDING.product_ids
    const matched = []
    DATA.forEach((record, position) => {
        const idx = matchIndex(record, field, arg)
        if (idx >= 0) matched.push({ record, idx, position })
    })
    // Columns follow the order of ids in product_ids, then dataset order.
    matched.sort((a, b) => a.idx - b.idx || a.position - b.position)
    const records = matched.map((m) => m.record)

    if (records.length === 0) {
        return result(known, [], 'No Synopsys product matches those product ids.')
    }
    if (records.length === 1) {
        return result(known, records, 'Found 1 Synopsys product; name two products to compare them.')
    }
    return result(known, records, `Comparing ${records.length} Synopsys products.`)
}
