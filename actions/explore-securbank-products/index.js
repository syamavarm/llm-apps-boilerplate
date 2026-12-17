const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'goal', type: 'string', required: false, maxLength: 160 },
    { name: 'product_family', type: 'string', required: false, maxLength: 80 },
]

const BINDING = { product_family: 'product_family' }

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function norm(value) {
    return String(value).trim().toLowerCase()
}

function valueMatches(fieldValue, argValue) {
    if (isEmpty(fieldValue)) return false
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => valueMatches(item, argValue))
    if (typeof fieldValue === 'object') return false
    const field = norm(fieldValue)
    const whole = norm(argValue)
    if (field === whole) return true
    return String(argValue)
        .split(',')
        .map((part) => part.trim().toLowerCase())
        .filter((part) => part !== '')
        .some((part) => part === field)
}

function plural(n) {
    return n === 1 ? 'product family' : 'product families'
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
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
        if (value === undefined || value === null) {
            if (param.required) return reject(`Missing required parameter: ${param.name}.`)
            continue
        }
        if (param.type === 'string') {
            if (typeof value !== 'string') return reject(`Parameter ${param.name} must be a string.`)
            if (param.maxLength && Array.from(value).length > param.maxLength) {
                return reject(`Parameter ${param.name} must be at most ${param.maxLength} characters.`)
            }
        }
    }

    const supplied = Object.keys(BINDING).filter((p) => !isEmpty(known[p]))
    let records = DATA.filter((record) => supplied.every((p) => valueMatches(record[BINDING[p]], known[p])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((record) => {
            let matched = 0
            for (const p of supplied) {
                const field = record[BINDING[p]]
                if (isEmpty(field)) continue
                if (!valueMatches(field, known[p])) return false
                matched += 1
            }
            return matched > 0
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank product family matches that request.'
    else if (relaxed) text = 'No product family matches every filter; showing families that match some of them.'
    else text = `Found ${records.length} SecurBank ${plural(records.length)}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
