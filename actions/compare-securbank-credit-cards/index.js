const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'credit_card_ids', type: 'string', required: true, maxLength: 195 },
]
const BINDING = { credit_card_ids: 'credit_card_id' }

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function parseNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null
    if (typeof v !== 'string') return null
    let s = v.replace(/[^0-9.,-]/g, '')
    if (!/[0-9]/.test(s)) return null
    if (s.includes(',') && s.includes('.')) {
        s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
    } else if (s.includes(',')) {
        s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '')
    }
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function scalarMatches(fieldValue, argValue) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof argValue === 'number' || typeof fieldValue === 'number') {
        const a = parseNumber(argValue)
        const b = parseNumber(fieldValue)
        return a !== null && b !== null && a === b
    }
    if (typeof argValue === 'boolean' || typeof fieldValue === 'boolean') {
        return String(fieldValue).toLowerCase() === String(argValue).toLowerCase()
    }
    return String(fieldValue).trim().toLowerCase() === String(argValue).trim().toLowerCase()
}

function valueMatches(fieldValue, argValue) {
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const candidates = [argValue]
    if (typeof argValue === 'string' && argValue.includes(',')) {
        for (const part of argValue.split(',')) {
            const t = part.trim()
            if (t) candidates.push(t)
        }
    }
    return items.some((item) => candidates.some((c) => scalarMatches(item, c)))
}

function typeOk(type, value) {
    if (type === 'string') return typeof value === 'string'
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'integer') return Number.isInteger(value)
    if (type === 'boolean') return typeof value === 'boolean'
    if (type === 'array') return Array.isArray(value)
    return true
}

function result(text, known, records) {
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
        const v = known[p.name]
        if (p.required && (v === undefined || v === null || (typeof v === 'string' && v.trim() === ''))) {
            return result(`Missing required parameter: ${p.name}.`, known, [])
        }
        if (v !== undefined && v !== null && !typeOk(p.type, v)) {
            return result(`Parameter ${p.name} must be a ${p.type}.`, known, [])
        }
        if (typeof v === 'string' && p.maxLength && v.length > p.maxLength) {
            return result(`Parameter ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((k) => !isEmpty(known[k]))
    let records = DATA.filter((r) => supplied.every((k) => valueMatches(r[BINDING[k]], known[k])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let hit = false
            for (const k of supplied) {
                const f = r[BINDING[k]]
                if (isEmpty(f)) continue
                if (!valueMatches(f, known[k])) return false
                hit = true
            }
            return hit
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit cards match those identifiers.'
    else if (relaxed) text = `No card matches every filter; showing ${records.length} that match some of them.`
    else if (records.length === 2) text = 'Comparing 2 SecurBank credit cards side by side.'
    else if (records.length === 1) text = 'Found 1 SecurBank credit card; choose two cards to compare.'
    else text = `Found ${records.length} SecurBank credit cards; choose exactly two to compare.`
    return result(text, known, records)
}
