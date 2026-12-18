const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'product_id', type: 'string', required: true, maxLength: 320 },
]
const BINDING = { product_id: 'product_id' }
const COMPARE_FIELD = 'product_id'

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

const parseNumber = (v) => {
    if (typeof v === 'number') return v
    if (typeof v !== 'string') return NaN
    let s = v.replace(/[^\d.,-]/g, '')
    if (!s) return NaN
    const lastComma = s.lastIndexOf(',')
    const lastDot = s.lastIndexOf('.')
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    const n = Number(s)
    return Number.isFinite(n) ? n : NaN
}

const scalarMatches = (fieldValue, argValue) => {
    if (isEmpty(fieldValue)) return false
    if (typeof argValue === 'number' || typeof fieldValue === 'number') {
        const a = parseNumber(argValue)
        const b = parseNumber(fieldValue)
        return !Number.isNaN(a) && !Number.isNaN(b) && a === b
    }
    if (typeof fieldValue === 'object') return false
    return String(fieldValue).trim().toLowerCase() === String(argValue).trim().toLowerCase()
}

const fieldMatches = (fieldValue, argValue) => {
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const test = (a) => items.some((item) => scalarMatches(item, a))
    if (test(argValue)) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        return argValue.split(',').map((s) => s.trim()).filter(Boolean).some(test)
    }
    return false
}

const compareOptions = (records) => {
    const selected = new Set(records)
    return DATA
        .filter((r) => !selected.has(r) && !isEmpty(r[COMPARE_FIELD]))
        .map((r) => ({ id: r.id, name: r.name, [COMPARE_FIELD]: r[COMPARE_FIELD] }))
}

const result = (text, known, records) => ({
    content: [{ type: 'text', text }],
    structuredContent: { arguments: known, records, compare_options: compareOptions(records) },
})

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    for (const p of PARAMS) {
        const v = known[p.name]
        if (p.required && (v === undefined || v === null || v === '')) {
            return result(`Missing required parameter: ${p.name}.`, known, [])
        }
        if (v === undefined || v === null) continue
        if (p.type === 'string' && typeof v !== 'string') {
            return result(`Invalid parameter: ${p.name} must be a string.`, known, [])
        }
        if (p.maxLength && typeof v === 'string' && v.length > p.maxLength) {
            return result(`Invalid parameter: ${p.name} is longer than ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((k) => !isEmpty(known[k]))
    let records = DATA.filter((r) => supplied.every((k) => fieldMatches(r[BINDING[k]], known[k])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let hits = 0
            for (const k of supplied) {
                const fv = r[BINDING[k]]
                if (isEmpty(fv)) continue
                if (!fieldMatches(fv, known[k])) return false
                hits += 1
            }
            return hits > 0
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No Synopsys product matches that product_id.'
    else if (relaxed) text = 'No product matches every filter; showing products that match some of them.'
    else text = `Found ${records.length} Synopsys product${records.length === 1 ? '' : 's'}.`
    return result(text, known, records)
}
