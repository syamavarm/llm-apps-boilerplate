const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'card_id', type: 'string', required: true },
]
const BINDING = { card_id: 'card_id' }
const COMPARE_FIELD = 'card_id'

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function norm(value) {
    return String(value).trim().toLowerCase()
}

function parseNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^0-9.,-]/g, '')
    if (!/[0-9]/.test(s)) return null
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function valueMatches(fieldValue, candidates) {
    if (fieldValue === undefined || fieldValue === null) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    return items.some((item) => {
        if (item === undefined || item === null) return false
        return candidates.some((c) => {
            if (typeof c === 'number') {
                const n = parseNumber(item)
                return n !== null && n === c
            }
            return norm(item) === norm(c)
        })
    })
}

function recordMatches(record, field, arg) {
    const fieldValue = record ? record[field] : undefined
    if (typeof arg === 'string') {
        if (valueMatches(fieldValue, [arg])) return true
        const parts = arg.split(',').map((p) => p.trim()).filter(Boolean)
        return parts.length > 1 && valueMatches(fieldValue, parts)
    }
    return valueMatches(fieldValue, [arg])
}

function compareOptions(records) {
    const selected = new Set(records)
    return DATA.filter((r) => !selected.has(r) && !isEmpty(r[COMPARE_FIELD]))
        .map((r) => ({ id: r.id, name: r.name, [COMPARE_FIELD]: r[COMPARE_FIELD] }))
}

function result(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records, compare_options: compareOptions(records) },
    }
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name)) known[p.name] = input[p.name]
    }

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
            if (p.required) return result(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (p.type === 'string' && typeof value !== 'string') {
            return result(`Invalid parameter: ${p.name} must be a string.`, known, [])
        }
    }

    let records = DATA
    for (const [param, field] of Object.entries(BINDING)) {
        const value = known[param]
        if (value === undefined || value === null || value === '') continue
        records = records.filter((r) => recordMatches(r, field, value))
    }

    if (records.length === 0) {
        return result('No SecurBank credit card matches that card_id.', known, [])
    }
    const text = records.length === 1
        ? `Here are the details for the ${records[0].name}.`
        : `Found ${records.length} SecurBank credit cards.`
    return result(text, known, records)
}
