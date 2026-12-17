const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'credit_card_ids', type: 'string', required: true, maxLength: 129 },
]

const BINDING = { credit_card_ids: 'credit_card_id' }

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function norm(value) {
    return String(value).trim().toLowerCase()
}

function parseNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^0-9.,-]/g, '')
    if (!/[0-9]/.test(s)) return null
    if (s.includes('.') && s.includes(',')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
        else s = s.replace(/,/g, '')
    } else if (s.includes(',')) {
        s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '')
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
    if (typeof fieldValue === 'object') return false
    if (norm(fieldValue) === norm(argValue)) return true
    return false
}

function fieldMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    if (items.some((item) => scalarMatches(item, argValue))) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        const parts = argValue.split(',').map((p) => p.trim()).filter((p) => p !== '')
        return parts.some((part) => items.some((item) => scalarMatches(item, part)))
    }
    return false
}

function typeOk(param, value) {
    if (param.type === 'string') return typeof value === 'string'
    if (param.type === 'number' || param.type === 'integer') return typeof value === 'number' && Number.isFinite(value)
    if (param.type === 'boolean') return typeof value === 'boolean'
    if (param.type === 'array') return Array.isArray(value)
    return true
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const param of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, param.name) && input[param.name] !== undefined) {
            known[param.name] = input[param.name]
        }
    }

    const reject = (text) => ({
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    })

    for (const param of PARAMS) {
        const value = known[param.name]
        if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
            if (param.required) return reject(`Missing required parameter: ${param.name}.`)
            continue
        }
        if (!typeOk(param, value)) return reject(`Invalid parameter ${param.name}: expected a ${param.type}.`)
        if (param.maxLength && typeof value === 'string' && value.length > param.maxLength) {
            return reject(`Invalid parameter ${param.name}: longer than ${param.maxLength} characters.`)
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((record) => supplied.every((name) => fieldMatches(record[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((record) => {
            let matched = 0
            for (const name of supplied) {
                const field = record[BINDING[name]]
                if (isEmpty(field)) continue
                if (!fieldMatches(field, known[name])) return false
                matched += 1
            }
            return matched > 0
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit card matches those identifiers.'
    else if (relaxed) text = `No card matches every filter; showing ${records.length} that match some of them.`
    else if (records.length === 1) text = 'Found 1 SecurBank credit card; choose two cards to compare.'
    else text = `Comparing ${records.length} SecurBank credit cards side by side.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
