'use strict'

const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 300 },
    { name: 'portfolio_area', type: 'string', required: false, maxLength: 100 },
    { name: 'category', type: 'string', required: false, maxLength: 280 },
    { name: 'sort', type: 'string', required: false, maxLength: 40 },
    { name: 'limit', type: 'integer', required: false },
]

// param name -> record field
const BINDING = {
    portfolio_area: 'portfolio_area',
    category: 'category',
}

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function parseNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^0-9.,-]/g, '')
    if (!/[0-9]/.test(s)) return null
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
        const b = parseNumber(fieldValue)
        return a !== null && b !== null && a === b
    }
    if (typeof argValue === 'boolean' || typeof fieldValue === 'boolean') {
        return String(fieldValue).toLowerCase() === String(argValue).toLowerCase()
    }
    return String(fieldValue).trim().toLowerCase() === String(argValue).trim().toLowerCase()
}

function valueMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const candidates = [argValue]
    if (typeof argValue === 'string' && argValue.includes(',')) {
        for (const part of argValue.split(',')) {
            const trimmed = part.trim()
            if (trimmed) candidates.push(trimmed)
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
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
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

    let records = DATA.filter((record) =>
        supplied.every((name) => valueMatches(record[BINDING[name]], known[name])))
    let relaxed = false

    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((record) => {
            let matched = 0
            for (const name of supplied) {
                const field = record[BINDING[name]]
                if (isEmpty(field)) continue
                if (!valueMatches(field, known[name])) return false
                matched += 1
            }
            return matched > 0
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) {
        text = 'No Synopsys products match this search.'
    } else if (relaxed) {
        text = `No product matches every filter; showing ${records.length} Synopsys ${records.length === 1 ? 'product' : 'products'} that match some of them.`
    } else {
        text = `Found ${records.length} Synopsys ${records.length === 1 ? 'product' : 'products'}.`
    }

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
