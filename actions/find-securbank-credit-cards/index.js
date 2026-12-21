const DATA = Array.from(require('./data.json'))

// action.params from the fixture. params_binding is {}, so every param is
// context only: none filters records.
const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 200 },
    { name: 'card_category', type: 'string', required: false, maxLength: 64 },
    { name: 'sort', type: 'string', required: false, maxLength: 32 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = {}

function typeError(param, value) {
    if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength && Array.from(value).length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
        return null
    }
    if (param.type === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value)) return `${param.name} must be an integer.`
        return null
    }
    return null
}

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function toNumber(v) {
    if (typeof v === 'number') return v
    if (typeof v !== 'string') return NaN
    const cleaned = v.replace(/[^0-9.,-]/g, '')
    if (!cleaned) return NaN
    let normalized = cleaned
    if (/,\d{1,2}$/.test(cleaned)) normalized = cleaned.replace(/\./g, '').replace(',', '.')
    else normalized = cleaned.replace(/,/g, '')
    return Number(normalized)
}

function scalarMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    if (typeof argValue === 'number') return toNumber(fieldValue) === argValue
    const a = String(argValue).trim().toLowerCase()
    return String(fieldValue).trim().toLowerCase() === a
}

function valueMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const candidates = [argValue]
    if (typeof argValue === 'string' && argValue.includes(',')) {
        candidates.push(...argValue.split(',').map((s) => s.trim()).filter(Boolean))
    }
    return items.some((item) => candidates.some((c) => scalarMatches(item, c)))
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
    let records = DATA
    let relaxed = false
    if (bound.length) {
        records = DATA.filter((r) => bound.every((name) => valueMatches(r[BINDING[name]], known[name])))
        if (!records.length && bound.length >= 2) {
            records = DATA.filter((r) => {
                let hits = 0
                for (const name of bound) {
                    const field = r[BINDING[name]]
                    if (isEmpty(field)) continue
                    if (!valueMatches(field, known[name])) return false
                    hits += 1
                }
                return hits > 0
            })
            relaxed = records.length > 0
        }
    }

    const n = records.length
    let text
    if (!n) text = 'No SecurBank credit cards matched.'
    else if (relaxed) text = `No card matches every filter; showing ${n} card${n === 1 ? '' : 's'} that match some of them.`
    else text = `Found ${n} SecurBank credit card${n === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
