const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'card_ids', type: 'string', required: true, maxLength: 161 },
]

const BINDING = { card_ids: 'card_id' }

function isEmpty(value) {
    return value === undefined || value === null || value === '' ||
        (Array.isArray(value) && value.length === 0)
}

function parseNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^0-9.,-]/g, '')
    if (!/[0-9]/.test(s)) return null
    const lastComma = s.lastIndexOf(',')
    const lastDot = s.lastIndexOf('.')
    if (lastComma > lastDot) {
        s = s.replace(/\./g, '').replace(',', '.')
    } else {
        s = s.replace(/,/g, '')
    }
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

function scalarMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    if (typeof argValue === 'number' || typeof fieldValue === 'number') {
        const a = parseNumber(argValue)
        const b = parseNumber(fieldValue)
        return a !== null && b !== null && a === b
    }
    if (typeof fieldValue === 'boolean' || typeof argValue === 'boolean') {
        return String(fieldValue).toLowerCase() === String(argValue).toLowerCase()
    }
    if (typeof fieldValue !== 'string' || typeof argValue !== 'string') return false
    return fieldValue.trim().toLowerCase() === argValue.trim().toLowerCase()
}

function valueMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const candidates = [argValue]
    if (typeof argValue === 'string' && argValue.includes(',')) {
        for (const part of argValue.split(',')) {
            const t = part.trim()
            if (t) candidates.push(t)
        }
    }
    return items.some((item) => !isEmpty(item) && candidates.some((c) => scalarMatches(item, c)))
}

function typeOk(value, type) {
    if (type === 'string') return typeof value === 'string'
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'integer') return Number.isInteger(value)
    if (type === 'boolean') return typeof value === 'boolean'
    if (type === 'array') return Array.isArray(value)
    return true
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
        const value = known[p.name]
        if (p.required && (value === undefined || value === null || value === '')) {
            return result(`Missing required parameter ${p.name}: provide two SecurBank card ids to compare.`, known, [])
        }
        if (value !== undefined && !typeOk(value, p.type)) {
            return result(`Invalid parameter ${p.name}: expected a ${p.type}.`, known, [])
        }
        if (typeof value === 'string' && p.maxLength && value.length > p.maxLength) {
            return result(`Invalid parameter ${p.name}: longer than ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((record) =>
        supplied.every((name) => valueMatches(record[BINDING[name]], known[name])))
    let relaxed = false

    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((record) => {
            let anyMatch = false
            for (const name of supplied) {
                const field = record[BINDING[name]]
                if (isEmpty(field)) continue
                if (!valueMatches(field, known[name])) return false
                anyMatch = true
            }
            return anyMatch
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) {
        text = 'No SecurBank credit card matches those card ids.'
    } else if (relaxed) {
        text = `No card matches every filter; showing ${records.length} cards that match some of them.`
    } else if (records.length === 2) {
        text = 'Comparing 2 SecurBank credit cards side by side.'
    } else if (records.length === 1) {
        text = 'Found 1 SecurBank credit card; choose a second card to compare.'
    } else {
        text = `Found ${records.length} SecurBank credit cards; a comparison uses exactly two.`
    }

    return result(text, known, records)
}
