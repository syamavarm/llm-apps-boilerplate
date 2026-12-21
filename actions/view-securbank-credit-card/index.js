const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'card_id', type: 'string', required: true, maxLength: 128 },
]
const BINDING = { card_id: 'card_id' }
const COMPARE_FIELD = 'card_id'

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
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
    if (isEmpty(fieldValue)) return false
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
        if (p.required && (value === undefined || value === null || (typeof value === 'string' && value.trim() === ''))) {
            return result(`The ${p.name} parameter is required.`, known, [])
        }
        if (value === undefined || value === null) continue
        if (p.type === 'string' && typeof value !== 'string') {
            return result(`The ${p.name} parameter must be a string.`, known, [])
        }
        if (p.maxLength && typeof value === 'string' && value.length > p.maxLength) {
            return result(`The ${p.name} parameter must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((r) => supplied.every((name) => valueMatches(r[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let hits = 0
            for (const name of supplied) {
                const field = r[BINDING[name]]
                if (isEmpty(field)) continue
                if (!valueMatches(field, known[name])) return false
                hits += 1
            }
            return hits > 0
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit card matches that card ID.'
    else if (relaxed) text = 'No card matches every filter; showing cards that match some of them.'
    else if (records.length === 1) text = `Showing the published details for the ${records[0].name}.`
    else text = `Showing the published details for ${records.length} SecurBank credit cards.`

    return result(text, known, records)
}
