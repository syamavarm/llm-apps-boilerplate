const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 160 },
    { name: 'category', type: 'string', required: false, maxLength: 64 },
    { name: 'sort', type: 'string', required: false, maxLength: 40 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = { category: 'category' }

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function norm(value) {
    return String(value).trim().toLowerCase()
}

function scalarMatches(fieldValue, argValue) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof argValue === 'number') {
        const n = typeof fieldValue === 'number' ? fieldValue : parseNumber(String(fieldValue))
        return n !== null && n === argValue
    }
    return norm(fieldValue) === norm(argValue)
}

function parseNumber(text) {
    const cleaned = text.replace(/[^0-9.,-]/g, '')
    if (!cleaned) return null
    let s = cleaned
    if (s.includes(',') && s.includes('.')) {
        s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
    } else if (s.includes(',')) {
        s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '')
    }
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function fieldMatches(fieldValue, argValue) {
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
        const has = Object.prototype.hasOwnProperty.call(known, p.name)
        if (!has) {
            if (p.required) return reject(`Missing required parameter: ${p.name}.`)
            continue
        }
        const v = known[p.name]
        if (p.type === 'string') {
            if (typeof v !== 'string') return reject(`Parameter ${p.name} must be a string.`)
            if (p.maxLength && v.length > p.maxLength) {
                return reject(`Parameter ${p.name} must be at most ${p.maxLength} characters.`)
            }
        } else if (p.type === 'integer') {
            if (typeof v !== 'number' || !Number.isInteger(v)) return reject(`Parameter ${p.name} must be an integer.`)
        }
    }

    const bound = Object.keys(BINDING).filter((name) => Object.prototype.hasOwnProperty.call(known, name))

    let records
    let relaxed = false
    if (bound.length === 0) {
        records = DATA.slice()
    } else {
        records = DATA.filter((r) => bound.every((name) => fieldMatches(r[BINDING[name]], known[name])))
        if (records.length === 0 && bound.length >= 2) {
            records = DATA.filter((r) => {
                let any = false
                for (const name of bound) {
                    const fv = r[BINDING[name]]
                    if (isEmpty(fv)) continue
                    if (!fieldMatches(fv, known[name])) return false
                    any = true
                }
                return any
            })
            relaxed = records.length > 0
        }
    }

    let text
    if (records.length === 0) {
        text = 'No SecurBank credit cards match that request.'
    } else if (relaxed) {
        text = `No card matches every filter; showing ${records.length} that match some of them.`
    } else {
        text = `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'}.`
    }

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
