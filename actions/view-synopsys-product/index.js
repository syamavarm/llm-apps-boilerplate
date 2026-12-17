const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'product_id', type: 'string', required: true, maxLength: 240 },
    { name: 'cart_id', type: 'string', required: false, maxLength: 36 },
]

const BINDING = { product_id: 'product_id' }

const COMPARE_FIELD = 'product_id'

function isEmpty (value) {
    return value === undefined || value === null || value === '' ||
        (Array.isArray(value) && value.length === 0)
}

function parseNumber (value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null
    let s = value.replace(/[^\d.,-]/g, '')
    if (!/\d/.test(s)) return null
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

function scalarMatches (fieldValue, argValue) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof argValue === 'number' || typeof fieldValue === 'number') {
        const a = parseNumber(argValue)
        const b = parseNumber(fieldValue)
        return a !== null && b !== null && a === b
    }
    if (typeof argValue === 'boolean' || typeof fieldValue === 'boolean') {
        return String(fieldValue).toLowerCase() === String(argValue).toLowerCase()
    }
    if (typeof fieldValue === 'object') return false
    return String(fieldValue).trim().toLowerCase() === String(argValue).trim().toLowerCase()
}

function fieldMatches (fieldValue, argValue) {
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

function compareOptions (records) {
    const selected = new Set(records)
    return DATA
        .filter((r) => !selected.has(r) && !isEmpty(r[COMPARE_FIELD]))
        .map((r) => ({ id: r.id, name: r.name, [COMPARE_FIELD]: r[COMPARE_FIELD] }))
}

function result (text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: {
            arguments: known,
            records,
            compare_options: compareOptions(records),
        },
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
        if (value === undefined || value === null || value === '') {
            if (p.required) {
                return result(`Missing required parameter: ${p.name}.`, known, [])
            }
            continue
        }
        if (typeof value !== p.type) {
            return result(`Parameter ${p.name} must be a ${p.type}.`, known, [])
        }
        if (p.maxLength && value.length > p.maxLength) {
            return result(`Parameter ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA.filter((r) => supplied.every((name) => fieldMatches(r[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let any = false
            for (const name of supplied) {
                const field = r[BINDING[name]]
                if (isEmpty(field)) continue
                if (!fieldMatches(field, known[name])) return false
                any = true
            }
            return any
        })
        relaxed = records.length > 0
    }

    if (records.length === 0) {
        return result('No Synopsys product matches that product id.', known, [])
    }
    if (relaxed) {
        return result('No product matches every filter; showing products that match some of them.', known, records)
    }
    const text = records.length === 1
        ? `Showing details for ${records[0].name}.`
        : `Showing details for ${records.length} Synopsys products.`
    return result(text, known, records)
}
