const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'product_id', type: 'string', required: true, maxLength: 256 },
]
const BINDING = { product_id: 'product_id' }

function norm(v) {
    return String(v).trim().toLowerCase()
}

function parseNumber(v) {
    if (typeof v === 'number') return v
    if (typeof v !== 'string') return NaN
    let s = v.replace(/[^\d.,-]/g, '')
    if (!s) return NaN
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    return s === '' ? NaN : Number(s)
}

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function scalarMatches(fieldValue, argValue) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof argValue === 'number' || typeof fieldValue === 'number') {
        const a = parseNumber(argValue)
        const b = parseNumber(fieldValue)
        if (!Number.isNaN(a) && !Number.isNaN(b)) return a === b
    }
    if (typeof argValue === 'boolean') return fieldValue === argValue
    if (typeof fieldValue === 'object') return false
    const f = norm(fieldValue)
    const whole = norm(argValue)
    if (f === whole) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        return argValue.split(',').map((s) => norm(s)).filter(Boolean).some((part) => part === f)
    }
    return false
}

function fieldMatches(fieldValue, argValue) {
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => scalarMatches(item, argValue))
    return scalarMatches(fieldValue, argValue)
}

function typeOk(value, type) {
    if (type === 'string') return typeof value === 'string'
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'integer') return Number.isInteger(value)
    if (type === 'boolean') return typeof value === 'boolean'
    if (type === 'array') return Array.isArray(value)
    return true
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
        const v = known[p.name]
        if (p.required && (v === undefined || v === null || (typeof v === 'string' && v.trim() === ''))) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${p.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (v !== undefined && v !== null && !typeOk(v, p.type)) {
            return {
                content: [{ type: 'text', text: `Invalid parameter ${p.name}: expected a ${p.type}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (typeof v === 'string' && p.maxLength && v.length > p.maxLength) {
            return {
                content: [{ type: 'text', text: `Invalid parameter ${p.name}: longer than ${p.maxLength} characters.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }

    const supplied = Object.keys(BINDING).filter((k) => known[k] !== undefined && known[k] !== null)
    let records = DATA.filter((r) => supplied.every((k) => fieldMatches(r[BINDING[k]], known[k])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let anyMatch = false
            for (const k of supplied) {
                const fv = r[BINDING[k]]
                if (isEmpty(fv)) continue
                if (!fieldMatches(fv, known[k])) return false
                anyMatch = true
            }
            return anyMatch
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No Synopsys product matches that product ID.'
    else if (relaxed) text = 'No product matches every filter; showing products that match some of them.'
    else text = `Found ${records.length} Synopsys product${records.length === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
