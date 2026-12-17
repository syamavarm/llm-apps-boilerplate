const DATA = Array.from(require('./data.json'))

// Declared params from the fixture's action.params. params_binding is empty,
// so every param is context only: none of them filters the catalog.
const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 200 },
    { name: 'category', type: 'string', required: false, maxLength: 64 },
    { name: 'sort', type: 'string', required: false, maxLength: 32 },
    { name: 'limit', type: 'integer', required: false },
]

// Bound params: param name -> record field. Empty for this action.
const BINDING = {}

function typeError(spec, value) {
    if (spec.type === 'string') {
        if (typeof value !== 'string') return `${spec.name} must be a string.`
        if (spec.maxLength && [...value].length > spec.maxLength) {
            return `${spec.name} must be at most ${spec.maxLength} characters.`
        }
        return null
    }
    if (spec.type === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value)) return `${spec.name} must be an integer.`
        return null
    }
    if (spec.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return `${spec.name} must be a number.`
        return null
    }
    if (spec.type === 'boolean') {
        if (typeof value !== 'boolean') return `${spec.name} must be a boolean.`
        return null
    }
    return null
}

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function parseNumber(v) {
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
    if (typeof argValue === 'number') {
        const n = parseNumber(fieldValue)
        return !Number.isNaN(n) && n === argValue
    }
    if (typeof argValue === 'boolean') return fieldValue === argValue
    const want = String(argValue).trim().toLowerCase()
    if (String(fieldValue).trim().toLowerCase() === want) return true
    return false
}

function fieldMatches(fieldValue, argValue) {
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    if (items.some((item) => scalarMatches(item, argValue))) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        const parts = argValue.split(',').map((p) => p.trim()).filter(Boolean)
        return parts.some((p) => items.some((item) => scalarMatches(item, p)))
    }
    return false
}

function select(known) {
    const bound = Object.keys(BINDING).filter((p) => p in known)
    if (bound.length === 0) return { records: DATA.slice(), relaxed: false }
    const exact = DATA.filter((r) => bound.every((p) => fieldMatches(r?.[BINDING[p]], known[p])))
    if (exact.length > 0 || bound.length < 2) return { records: exact, relaxed: false }
    const relaxed = DATA.filter((r) => {
        let hit = false
        for (const p of bound) {
            const v = r?.[BINDING[p]]
            if (isEmpty(v)) continue
            if (!fieldMatches(v, known[p])) return false
            hit = true
        }
        return hit
    })
    return { records: relaxed, relaxed: relaxed.length > 0 }
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const spec of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, spec.name) && input[spec.name] !== undefined) {
            known[spec.name] = input[spec.name]
        }
    }

    for (const spec of PARAMS) {
        if (spec.required && !(spec.name in known)) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${spec.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (spec.name in known) {
            const err = typeError(spec, known[spec.name])
            if (err) {
                return {
                    content: [{ type: 'text', text: `Invalid parameter: ${err}` }],
                    structuredContent: { arguments: known, records: [] },
                }
            }
        }
    }

    const { records, relaxed } = select(known)
    let text
    if (records.length === 0) text = 'No SecurBank credit cards match this request.'
    else if (relaxed) text = `No card matches every filter; showing ${records.length} that match some of them.`
    else text = `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
