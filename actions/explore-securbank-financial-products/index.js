const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'financial_goal', type: 'string', required: false, maxLength: 240 },
    { name: 'product_type', type: 'string', required: false, maxLength: 96 },
]

// Bound params: param name -> record field.
const BINDING = { product_type: 'product_type' }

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

function scalarMatches(fieldValue, wanted) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof wanted === 'number') {
        const n = parseNumber(fieldValue)
        return n !== null && n === wanted
    }
    if (typeof fieldValue === 'string' || typeof fieldValue === 'number' || typeof fieldValue === 'boolean') {
        return String(fieldValue).trim().toLowerCase() === String(wanted).trim().toLowerCase()
    }
    return false
}

function fieldMatches(fieldValue, wanted) {
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => scalarMatches(item, wanted))
    return scalarMatches(fieldValue, wanted)
}

function valueMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    if (fieldMatches(fieldValue, argValue)) return true
    if (typeof argValue === 'string' && argValue.includes(',')) {
        return argValue
            .split(',')
            .map((part) => part.trim())
            .filter((part) => part !== '')
            .some((part) => fieldMatches(fieldValue, part))
    }
    return false
}

function textResult(text, known, records) {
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
        if (value === undefined || value === null) {
            if (param.required) {
                return textResult(`Missing required parameter: ${param.name}.`, known, [])
            }
            continue
        }
        if (param.type === 'string' && typeof value !== 'string') {
            return textResult(`Invalid parameter: ${param.name} must be a string.`, known, [])
        }
        if (param.type === 'string' && param.maxLength && Array.from(value).length > param.maxLength) {
            return textResult(`Invalid parameter: ${param.name} must be at most ${param.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]) && !(typeof known[name] === 'string' && known[name].trim() === ''))

    let records = DATA.filter((record) => supplied.every((name) => valueMatches(record[BINDING[name]], known[name])))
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
    if (relaxed) {
        text = 'No SecurBank product matches every filter; showing products that match some of them.'
    } else if (records.length === 0) {
        text = 'No SecurBank product family matches that request.'
    } else {
        text = `Found ${records.length} SecurBank product ${records.length === 1 ? 'family' : 'families'}.`
    }
    return textResult(text, known, records)
}
