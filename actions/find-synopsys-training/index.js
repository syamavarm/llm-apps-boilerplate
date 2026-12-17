const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'query', type: 'string', required: false, maxLength: 300 },
    { name: 'product_name', type: 'string', required: false, maxLength: 240 },
    { name: 'training_format', type: 'string', required: false, maxLength: 80 },
    { name: 'language', type: 'string', required: false, maxLength: 80 },
    { name: 'location', type: 'string', required: false, maxLength: 200 },
    { name: 'sort', type: 'string', required: false, maxLength: 40 },
    { name: 'limit', type: 'integer', required: false },
]

const BINDING = {
    product_name: 'product_name',
    training_format: 'training_format',
    language: 'language',
}

function isEmpty(value) {
    return value === undefined || value === null || value === '' ||
        (Array.isArray(value) && value.length === 0)
}

function parseNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^\d.,-]/g, '')
    if (!/\d/.test(s)) return null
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
    if (typeof fieldValue === 'boolean' || typeof argValue === 'boolean') {
        return String(fieldValue).toLowerCase() === String(argValue).trim().toLowerCase()
    }
    if (typeof fieldValue !== 'string') return false
    const f = fieldValue.trim().toLowerCase()
    const a = String(argValue).trim().toLowerCase()
    if (f === '' || a === '') return false
    if (f === a) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        return argValue.split(',').map((s) => s.trim().toLowerCase())
            .filter(Boolean).some((item) => item === f)
    }
    return false
}

function fieldMatches(fieldValue, argValue) {
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => scalarMatches(item, argValue))
    return scalarMatches(fieldValue, argValue)
}

function validate(args) {
    for (const p of PARAMS) {
        const v = args[p.name]
        if (v === undefined || v === null) {
            if (p.required) return `Missing required parameter: ${p.name}.`
            continue
        }
        if (p.type === 'string') {
            if (typeof v !== 'string') return `Parameter ${p.name} must be a string.`
            if (p.maxLength && [...v].length > p.maxLength) {
                return `Parameter ${p.name} must be at most ${p.maxLength} characters.`
            }
        } else if (p.type === 'integer') {
            if (typeof v !== 'number' || !Number.isInteger(v)) return `Parameter ${p.name} must be an integer.`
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
        supplied.every((name) => fieldMatches(record[BINDING[name]], known[name])))
    let relaxed = false

    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((record) => {
            let matched = 0
            for (const name of supplied) {
                const fieldValue = record[BINDING[name]]
                if (isEmpty(fieldValue)) continue
                if (!fieldMatches(fieldValue, known[name])) return false
                matched += 1
            }
            return matched > 0
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) {
        text = 'No Synopsys training options match these filters.'
    } else if (relaxed) {
        text = `No training option matches every filter; showing ${records.length} that match some of them.`
    } else {
        text = `Found ${records.length} Synopsys training option${records.length === 1 ? '' : 's'}.`
    }

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
