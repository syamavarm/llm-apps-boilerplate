const DATA = Array.from(require('./data.json'))

// action.params from the fixture; params_binding is empty, so every param is context only.
const PARAMS = [
    { name: 'user_scenario', type: 'string', required: false, maxLength: 600 },
    { name: 'coverage_priority', type: 'string', required: false, maxLength: 80 },
]
const BINDING = {}

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function toNumber(v) {
    if (typeof v === 'number') return v
    if (typeof v !== 'string') return NaN
    let s = v.replace(/[^\d.,-]/g, '')
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    return s === '' ? NaN : Number(s)
}

function scalarMatches(fieldValue, arg) {
    if (isEmpty(fieldValue)) return false
    if (typeof arg === 'number') return toNumber(fieldValue) === arg
    if (typeof fieldValue === 'object') return false
    return String(fieldValue).trim().toLowerCase() === String(arg).trim().toLowerCase()
}

function valueMatches(fieldValue, arg) {
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const candidates = [arg]
    if (typeof arg === 'string' && arg.includes(',')) {
        candidates.push(...arg.split(',').map((s) => s.trim()).filter(Boolean))
    }
    return candidates.some((c) => items.some((item) => scalarMatches(item, c)))
}

function select(known) {
    const bound = Object.keys(BINDING).filter((p) => p in known)
    if (bound.length === 0) return { records: DATA.slice(), relaxed: false }
    const exact = DATA.filter((r) => bound.every((p) => valueMatches(r?.[BINDING[p]], known[p])))
    if (exact.length > 0 || bound.length < 2) return { records: exact, relaxed: false }
    const relaxed = DATA.filter((r) => {
        let hit = false
        for (const p of bound) {
            const field = r?.[BINDING[p]]
            if (isEmpty(field)) continue
            if (!valueMatches(field, known[p])) return false
            hit = true
        }
        return hit
    })
    return { records: relaxed, relaxed: relaxed.length > 0 }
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
        if (v === undefined || v === null) {
            if (p.required) return result(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (p.type === 'string' && typeof v !== 'string') {
            return result(`Invalid parameter: ${p.name} must be a string.`, known, [])
        }
        if (p.type === 'string' && p.maxLength && v.length > p.maxLength) {
            return result(`Invalid parameter: ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const { records, relaxed } = select(known)
    if (records.length === 0) {
        return result('No SecurBank vehicle-insurance information matches this request.', known, [])
    }
    const lead = relaxed ? 'No option matches every filter; showing options that match some of them. ' : ''
    const n = records.length
    return result(
        `${lead}Showing ${n} published SecurBank vehicle-insurance ${n === 1 ? 'overview' : 'overviews'} to explain against your situation; this is not a quote or coverage confirmation.`,
        known,
        records,
    )
}
