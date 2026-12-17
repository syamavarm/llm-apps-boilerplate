const DATA = Array.from(require('./data.json'))

// Declared params of find-securbank-credit-cards. params_binding is empty, so
// every param is context only: none filters records.
const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 160 },
    { name: 'category', type: 'string', required: false, maxLength: 64 },
    { name: 'sort', type: 'string', required: false, maxLength: 32 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = {}

function typeError(param, value) {
    if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength && [...value].length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
    } else if (param.type === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value)) return `${param.name} must be an integer.`
    }
    return null
}

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function toNumber(v) {
    if (typeof v === 'number') return v
    if (typeof v !== 'string') return NaN
    const m = v.replace(/\s/g, '').match(/-?[\d.,]+/)
    if (!m) return NaN
    let s = m[0]
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    return Number(s)
}

function scalarMatches(fieldValue, arg) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof arg === 'number') return toNumber(fieldValue) === arg
    const f = String(fieldValue).trim().toLowerCase()
    const a = String(arg).trim().toLowerCase()
    if (f === a) return true
    if (typeof arg === 'string' && arg.includes(',')) {
        return arg.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).includes(f)
    }
    return false
}

function fieldMatches(fieldValue, arg) {
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => scalarMatches(item, arg))
    return scalarMatches(fieldValue, arg)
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
        if (p.name in known) {
            const err = typeError(p, known[p.name])
            if (err) {
                return {
                    content: [{ type: 'text', text: `Invalid parameter: ${err}` }],
                    structuredContent: { arguments: known, records: [] },
                }
            }
        }
    }

    const bound = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((r) => bound.every((name) => fieldMatches(r[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && bound.length >= 2) {
        records = DATA.filter((r) => {
            let hit = false
            for (const name of bound) {
                const v = r[BINDING[name]]
                if (isEmpty(v)) continue
                if (!fieldMatches(v, known[name])) return false
                hit = true
            }
            return hit
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit cards matched.'
    else if (relaxed) text = 'No card matches every filter; showing cards that match some of them.'
    else text = `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
