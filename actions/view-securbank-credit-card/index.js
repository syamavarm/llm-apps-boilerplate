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
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
        else s = s.replace(/,/g, '')
    } else if (s.includes(',')) {
        s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '')
    }
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function scalarMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    if (typeof argValue === 'number' || typeof fieldValue === 'number') {
        const a = parseNumber(argValue)
        const b = parseNumber(fieldValue)
        if (a !== null && b !== null) return a === b
    }
    if (typeof fieldValue === 'object') return false
    return String(fieldValue).trim().toLowerCase() === String(argValue).trim().toLowerCase()
}

function valueMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    if (items.some((item) => scalarMatches(item, argValue))) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        const parts = argValue.split(',').map((p) => p.trim()).filter(Boolean)
        return parts.some((part) => items.some((item) => scalarMatches(item, part)))
    }
    return false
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
        if (Object.prototype.hasOwnProperty.call(input, p.name)) known[p.name] = input[p.name]
    }

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null || value === '') {
            if (p.required) return result(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (p.type === 'string' && typeof value !== 'string') {
            return result(`Parameter ${p.name} must be a string.`, known, [])
        }
        if (p.maxLength && value.length > p.maxLength) {
            return result(`Parameter ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((r) => supplied.every((name) => valueMatches(r[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let anyMatch = false
            for (const name of supplied) {
                const field = r[BINDING[name]]
                if (isEmpty(field)) continue
                if (!valueMatches(field, known[name])) return false
                anyMatch = true
            }
            return anyMatch
        })
        relaxed = records.length > 0
    }

    if (records.length === 0) {
        return result('No SecurBank credit card matches that identifier.', known, [])
    }
    if (relaxed) {
        return result('No card matches every filter; showing cards that match some of them.', known, records)
    }
    const text = records.length === 1
        ? `Showing details for the SecurBank ${records[0].name}.`
        : `Showing details for ${records.length} SecurBank credit cards.`
    return result(text, known, records)
}
