const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'credit_card_id', type: 'string', required: true, maxLength: 128 },
]
const BINDING = { credit_card_id: 'credit_card_id' }
const COMPARE_FIELD = 'credit_card_id'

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
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const one = (a) => items.some((item) => scalarMatches(item, a))
    if (one(argValue)) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        return argValue.split(',').map((p) => p.trim()).filter(Boolean).some(one)
    }
    return false
}

function compareOptions(records) {
    const ids = new Set(records.map((r) => r.id))
    return DATA
        .filter((r) => !ids.has(r.id) && !isEmpty(r[COMPARE_FIELD]))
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
        const v = known[p.name]
        if (v === undefined || v === null || v === '') {
            if (p.required) return result(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (p.type === 'string' && typeof v !== 'string') {
            return result(`Parameter ${p.name} must be a string.`, known, [])
        }
        if (p.maxLength && typeof v === 'string' && [...v].length > p.maxLength) {
            return result(`Parameter ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((k) => !isEmpty(known[k]))
    let records = DATA.filter((r) => supplied.every((k) => valueMatches(r[BINDING[k]], known[k])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let any = false
            for (const k of supplied) {
                const f = r[BINDING[k]]
                if (isEmpty(f)) continue
                if (!valueMatches(f, known[k])) return false
                any = true
            }
            return any
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit card matches that identifier.'
    else if (relaxed) text = 'No card matches every filter; showing cards that match some of them.'
    else if (records.length === 1) text = 'Showing 1 SecurBank credit card.'
    else text = `Showing ${records.length} SecurBank credit cards.`
    return result(text, known, records)
}
