const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'credit_card_ids', type: 'string', required: true, maxLength: 193 },
]
const BINDING = { credit_card_ids: 'credit_card_id' }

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
    if (lastComma > lastDot) {
        s = s.replace(/\./g, '').replace(',', '.')
    } else {
        s = s.replace(/,/g, '')
    }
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
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const candidates = [argValue]
    if (typeof argValue === 'string' && argValue.includes(',')) {
        for (const part of argValue.split(',')) {
            const trimmed = part.trim()
            if (trimmed) candidates.push(trimmed)
        }
    }
    return items.some((item) => candidates.some((candidate) => scalarMatches(item, candidate)))
}

function typeOk(param, value) {
    if (param.type === 'string') return typeof value === 'string'
    if (param.type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (param.type === 'integer') return Number.isInteger(value)
    if (param.type === 'boolean') return typeof value === 'boolean'
    if (param.type === 'array') return Array.isArray(value)
    return true
}

function result(known, records, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const param of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, param.name) && input[param.name] !== undefined) {
            known[param.name] = input[param.name]
        }
    }

    for (const param of PARAMS) {
        const value = known[param.name]
        if (param.required && (value === undefined || value === null || (typeof value === 'string' && value.trim() === ''))) {
            return result(known, [], `Missing required parameter ${param.name}: send two credit card ids separated by a comma.`)
        }
        if (value === undefined || value === null) continue
        if (!typeOk(param, value)) {
            return result(known, [], `Invalid parameter ${param.name}: expected a ${param.type}.`)
        }
        if (param.maxLength && typeof value === 'string' && value.length > param.maxLength) {
            return result(known, [], `Invalid parameter ${param.name}: longer than ${param.maxLength} characters.`)
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((record) => supplied.every((name) => valueMatches(record[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((record) => {
            let matched = false
            for (const name of supplied) {
                const field = record[BINDING[name]]
                if (isEmpty(field)) continue
                if (!valueMatches(field, known[name])) return false
                matched = true
            }
            return matched
        })
        relaxed = records.length > 0
    }

    if (records.length === 0) {
        return result(known, [], 'No SecurBank credit card matches those ids.')
    }
    if (relaxed) {
        return result(known, records, 'No card matches every filter; showing cards that match some of them.')
    }
    const text = records.length === 2
        ? 'Comparing 2 SecurBank credit cards side by side.'
        : `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'}; choose exactly two to compare.`
    return result(known, records, text)
}
