const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'credit_card_id', type: 'string', required: true, maxLength: 128 },
]
const BINDING = { credit_card_id: 'credit_card_id' }
const COMPARE_FIELD = 'credit_card_id'

function isEmpty(value) {
    return value === undefined || value === null || value === '' ||
        (Array.isArray(value) && value.length === 0)
}

function parseNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^0-9.,-]/g, '')
    if (!/[0-9]/.test(s)) return null
    const lastComma = s.lastIndexOf(',')
    const lastDot = s.lastIndexOf('.')
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function scalarMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    if (typeof argValue === 'number') {
        const n = parseNumber(fieldValue)
        return n !== null && n === argValue
    }
    if (typeof argValue === 'string') {
        if (typeof fieldValue === 'object') return false
        const field = String(fieldValue).trim().toLowerCase()
        const whole = argValue.trim().toLowerCase()
        if (field === whole) return true
        if (argValue.includes(',')) {
            return argValue.split(',').map((p) => p.trim().toLowerCase())
                .filter((p) => p !== '').some((p) => p === field)
        }
        return false
    }
    return false
}

function fieldMatches(record, field, argValue) {
    const value = record ? record[field] : undefined
    if (isEmpty(value)) return false
    if (Array.isArray(value)) return value.some((item) => scalarMatches(item, argValue))
    return scalarMatches(value, argValue)
}

function compareOptions(records) {
    const selected = new Set(records)
    return DATA
        .filter((r) => !selected.has(r) && !isEmpty(r[COMPARE_FIELD]))
        .map((r) => ({ id: r.id, name: r.name, [COMPARE_FIELD]: r[COMPARE_FIELD] }))
}

function result(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records, compare_options: compareOptions(records) },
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
        if (p.required && (value === undefined || value === null || value === '')) {
            return result(`Missing required parameter: ${p.name}.`, known, [])
        }
        if (value === undefined || value === null) continue
        if (p.type === 'string' && typeof value !== 'string') {
            return result(`Invalid parameter: ${p.name} must be a string.`, known, [])
        }
        if (p.maxLength && typeof value === 'string' && [...value].length > p.maxLength) {
            return result(`Invalid parameter: ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const bound = Object.keys(BINDING).filter((k) => !isEmpty(known[k]))
    let records = DATA.filter((r) => bound.every((k) => fieldMatches(r, BINDING[k], known[k])))
    let relaxed = false
    if (records.length === 0 && bound.length >= 2) {
        records = DATA.filter((r) => {
            const contradicts = bound.some((k) => !isEmpty(r[BINDING[k]]) && !fieldMatches(r, BINDING[k], known[k]))
            const matchesOne = bound.some((k) => fieldMatches(r, BINDING[k], known[k]))
            return !contradicts && matchesOne
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit card matches that identifier.'
    else if (relaxed) text = 'No card matches every filter; showing cards that match some of them.'
    else if (records.length === 1) text = 'Found 1 SecurBank credit card.'
    else text = `Found ${records.length} SecurBank credit cards.`
    return result(text, known, records)
}
