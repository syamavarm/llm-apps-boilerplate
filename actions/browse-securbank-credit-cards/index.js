const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 160 },
    { name: 'category', type: 'string', required: false, maxLength: 80 },
    { name: 'sort', type: 'string', required: false, maxLength: 32 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = { category: 'category' }

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function typeError(p, v) {
    if (p.type === 'string') {
        if (typeof v !== 'string') return `${p.name} must be a string`
        if (p.maxLength && Array.from(v).length > p.maxLength) return `${p.name} must be at most ${p.maxLength} characters`
    } else if (p.type === 'integer') {
        if (typeof v !== 'number' || !Number.isInteger(v)) return `${p.name} must be an integer`
    }
    return null
}

function parseNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null
    if (typeof v !== 'string') return null
    let s = v.replace(/[^0-9.,-]/g, '')
    if (!/[0-9]/.test(s)) return null
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function scalarMatches(fieldValue, argValue) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof argValue === 'number') {
        const n = parseNumber(fieldValue)
        return n !== null && n === argValue
    }
    const a = String(argValue).trim().toLowerCase()
    if (typeof fieldValue === 'number') {
        const n = parseNumber(argValue)
        return n !== null && n === fieldValue
    }
    return String(fieldValue).trim().toLowerCase() === a
}

function fieldMatches(fieldValue, argValue) {
    const values = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const test = (arg) => values.some((fv) => scalarMatches(fv, arg))
    if (test(argValue)) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        return argValue.split(',').map((s) => s.trim()).filter(Boolean).some(test)
    }
    return false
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
        if (p.required && isEmpty(known[p.name])) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${p.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (known[p.name] !== undefined && known[p.name] !== null) {
            const err = typeError(p, known[p.name])
            if (err) {
                return {
                    content: [{ type: 'text', text: `Invalid parameter: ${err}.` }],
                    structuredContent: { arguments: known, records: [] },
                }
            }
        }
    }

    const supplied = Object.keys(BINDING).filter((k) => !isEmpty(known[k]) && !(typeof known[k] === 'string' && known[k].trim() === ''))

    let records
    let relaxed = false
    if (supplied.length === 0) {
        records = DATA.slice()
    } else {
        records = DATA.filter((r) => supplied.every((k) => fieldMatches(r[BINDING[k]], known[k])))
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
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit cards match that request.'
    else if (relaxed) text = `No card matches every filter; showing ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'} that match some of them.`
    else text = `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
