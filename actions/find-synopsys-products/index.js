const DATA = Array.from(require('./data.json'))

// Read-only product browse over the bundled Synopsys catalog records.
const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 200 },
    { name: 'portfolio', type: 'string', required: false, maxLength: 64 },
    { name: 'category', type: 'string', required: false, maxLength: 260 },
    { name: 'sort', type: 'string', required: false, maxLength: 32 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = { portfolio: 'portfolio', category: 'category' }

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function typeOk(param, value) {
    if (param.type === 'string') return typeof value === 'string'
    if (param.type === 'integer') return typeof value === 'number' && Number.isInteger(value)
    if (param.type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (param.type === 'boolean') return typeof value === 'boolean'
    return true
}

function parseNumber(value) {
    if (typeof value === 'number') return value
    if (typeof value !== 'string') return NaN
    let s = value.replace(/[^\d.,-]/g, '')
    if (!s) return NaN
    const lastComma = s.lastIndexOf(',')
    const lastDot = s.lastIndexOf('.')
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    return Number(s)
}

function scalarMatches(fieldValue, wanted) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof wanted === 'number') {
        const n = parseNumber(fieldValue)
        return !Number.isNaN(n) && n === wanted
    }
    if (typeof fieldValue === 'number') {
        const n = parseNumber(wanted)
        return !Number.isNaN(n) && n === fieldValue
    }
    return String(fieldValue).trim().toLowerCase() === String(wanted).trim().toLowerCase()
}

function candidates(wanted) {
    if (typeof wanted !== 'string') return [wanted]
    const list = [wanted]
    if (wanted.includes(',')) {
        for (const part of wanted.split(',')) {
            const t = part.trim()
            if (t) list.push(t)
        }
    }
    return list
}

function fieldMatches(fieldValue, wanted) {
    if (isEmpty(fieldValue)) return false
    const values = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const wants = candidates(wanted)
    return values.some((v) => wants.some((w) => scalarMatches(v, w)))
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    const reject = (text) => ({
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    })

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null) {
            if (p.required) return reject(`Missing required parameter: ${p.name}.`)
            continue
        }
        if (!typeOk(p, value)) return reject(`Invalid parameter: ${p.name} must be a ${p.type}.`)
        if (p.maxLength && typeof value === 'string' && value.length > p.maxLength) {
            return reject(`Invalid parameter: ${p.name} must be at most ${p.maxLength} characters.`)
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))

    let records = DATA.filter((r) => supplied.every((name) => fieldMatches(r[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let anyMatch = false
            for (const name of supplied) {
                const field = r[BINDING[name]]
                if (isEmpty(field)) continue
                if (!fieldMatches(field, known[name])) return false
                anyMatch = true
            }
            return anyMatch
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No Synopsys products match these filters.'
    else if (relaxed) text = `No product matches every filter; showing ${records.length} that match some of them.`
    else text = `Found ${records.length} Synopsys product${records.length === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
