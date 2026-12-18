const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'question', type: 'string', required: false, maxLength: 500 },
    { name: 'industry', type: 'string', required: false, maxLength: 200 },
    { name: 'technology', type: 'string', required: false, maxLength: 200 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = { industry: 'industry', technology: 'technology' }

function isEmptyField(value) {
    return value === undefined || value === null || value === '' ||
        (Array.isArray(value) && value.length === 0)
}

function parseNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^0-9.,-]/g, '')
    if (!s || !/[0-9]/.test(s)) return null
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
        else s = s.replace(/,/g, '')
    } else if (s.includes(',')) {
        s = s.replace(',', '.')
    }
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function scalarMatches(fieldValue, argValue) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof argValue === 'number' || typeof fieldValue === 'number') {
        const a = parseNumber(argValue)
        const b = parseNumber(fieldValue)
        if (a !== null && b !== null) return a === b
    }
    return String(fieldValue).trim().toLowerCase() === String(argValue).trim().toLowerCase()
}

function valueMatches(fieldValue, argValue) {
    if (isEmptyField(fieldValue)) return false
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

function validate(args) {
    for (const p of PARAMS) {
        const v = args[p.name]
        if (v === undefined || v === null) {
            if (p.required) return `Missing required parameter "${p.name}".`
            continue
        }
        if (p.type === 'string') {
            if (typeof v !== 'string') return `Parameter "${p.name}" must be a string.`
            if (p.maxLength && Array.from(v).length > p.maxLength) {
                return `Parameter "${p.name}" must be at most ${p.maxLength} characters.`
            }
        } else if (p.type === 'integer') {
            if (typeof v !== 'number' || !Number.isInteger(v)) return `Parameter "${p.name}" must be an integer.`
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

    const supplied = Object.keys(BINDING).filter((param) => {
        const v = known[param]
        return v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === '')
    })

    let records = DATA.filter((r) => supplied.every((param) => valueMatches(r[BINDING[param]], known[param])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let anyMatch = false
            for (const param of supplied) {
                const field = r[BINDING[param]]
                if (isEmptyField(field)) continue
                if (!valueMatches(field, known[param])) return false
                anyMatch = true
            }
            return anyMatch
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) {
        text = 'No Synopsys solutions matched those filters.'
    } else if (relaxed) {
        text = `No solution matches every filter; showing ${records.length} that match some of them.`
    } else {
        text = `Found ${records.length} Synopsys solution area${records.length === 1 ? '' : 's'}.`
    }

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
