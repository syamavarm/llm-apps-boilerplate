const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 240 },
    { name: 'portfolio_area', type: 'string', required: false, maxLength: 80 },
    { name: 'sort', type: 'string', required: false, maxLength: 32 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = { portfolio_area: 'portfolio_area' }

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function parseNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null
    if (typeof v !== 'string') return null
    let s = v.replace(/[^0-9.,-]/g, '')
    if (!s) return null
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
        const f = parseNumber(fieldValue)
        return a !== null && f !== null && a === f
    }
    if (typeof argValue === 'string') {
        const f = String(fieldValue).trim().toLowerCase()
        const whole = argValue.trim().toLowerCase()
        if (whole && f === whole) return true
        if (argValue.includes(',')) {
            return argValue.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean).some((p) => p === f)
        }
        return false
    }
    return fieldValue === argValue
}

function fieldMatches(fieldValue, argValue) {
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => scalarMatches(item, argValue))
    return scalarMatches(fieldValue, argValue)
}

function validate(params) {
    for (const p of PARAMS) {
        const v = params[p.name]
        if (v === undefined || v === null) {
            if (p.required) return `Missing required parameter: ${p.name}.`
            continue
        }
        if (p.type === 'string') {
            if (typeof v !== 'string') return `Parameter ${p.name} must be a string.`
            if (p.maxLength && v.length > p.maxLength) return `Parameter ${p.name} must be at most ${p.maxLength} characters.`
        } else if (p.type === 'integer') {
            if (typeof v !== 'number' || !Number.isInteger(v)) return `Parameter ${p.name} must be an integer.`
        }
    }
    return null
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    const error = validate(known)
    if (error) {
        return {
            content: [{ type: 'text', text: error }],
            structuredContent: { arguments: known, records: [] },
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((r) => supplied.every((name) => fieldMatches(r[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let matchedOne = false
            for (const name of supplied) {
                const fv = r[BINDING[name]]
                if (isEmpty(fv)) continue
                if (!fieldMatches(fv, known[name])) return false
                matchedOne = true
            }
            return matchedOne
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No Synopsys products match this search.'
    else if (relaxed) text = 'No product matches every filter; showing products that match some of them.'
    else text = `Found ${records.length} Synopsys product${records.length === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
