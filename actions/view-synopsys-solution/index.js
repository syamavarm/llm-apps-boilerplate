const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'solution_id', type: 'string', required: true, maxLength: 320 },
]

const BINDING = { solution_id: 'solution_id' }

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

const parseNumber = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null
    if (typeof v !== 'string') return null
    let s = v.replace(/[^\d.,-]/g, '')
    if (!/\d/.test(s)) return null
    const lastComma = s.lastIndexOf(',')
    const lastDot = s.lastIndexOf('.')
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
    const n = Number(s)
    return Number.isFinite(n) ? n : null
}

const scalarMatches = (fieldValue, wanted) => {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof wanted === 'number') {
        const n = parseNumber(fieldValue)
        return n !== null && n === wanted
    }
    if (typeof wanted === 'boolean') return fieldValue === wanted
    if (typeof fieldValue === 'object') return false
    return String(fieldValue).trim().toLowerCase() === String(wanted).trim().toLowerCase()
}

const valueMatches = (fieldValue, wanted) => {
    if (isEmpty(fieldValue)) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const tryOne = (w) => items.some((item) => scalarMatches(item, w))
    if (tryOne(wanted)) return true
    if (typeof wanted === 'string' && wanted.includes(',')) {
        return wanted.split(',').map((p) => p.trim()).filter(Boolean).some(tryOne)
    }
    return false
}

const typeOk = (value, type) => {
    if (type === 'string') return typeof value === 'string'
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'integer') return Number.isInteger(value)
    if (type === 'boolean') return typeof value === 'boolean'
    if (type === 'array') return Array.isArray(value)
    return true
}

const result = (known, records, text) => ({
    content: [{ type: 'text', text }],
    structuredContent: { arguments: known, records },
})

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    for (const p of PARAMS) {
        const v = known[p.name]
        if (p.required && (v === undefined || v === null || (typeof v === 'string' && v.trim() === ''))) {
            return result(known, [], `Missing required parameter: ${p.name}.`)
        }
        if (v === undefined || v === null) continue
        if (!typeOk(v, p.type)) {
            return result(known, [], `Parameter ${p.name} must be a ${p.type}.`)
        }
        if (p.maxLength && typeof v === 'string' && Array.from(v).length > p.maxLength) {
            return result(known, [], `Parameter ${p.name} is longer than ${p.maxLength} characters.`)
        }
    }

    const supplied = Object.keys(BINDING).filter((name) => !isEmpty(known[name]))
    let records = DATA
    let relaxed = false
    if (supplied.length > 0) {
        records = DATA.filter((r) => supplied.every((name) => valueMatches(r[BINDING[name]], known[name])))
        if (records.length === 0 && supplied.length >= 2) {
            records = DATA.filter((r) => {
                let anyMatch = false
                for (const name of supplied) {
                    const field = r[BINDING[name]]
                    if (isEmpty(field)) continue
                    if (!valueMatches(field, known[name])) return false
                    anyMatch = true
                }
                return anyMatch
            })
            relaxed = records.length > 0
        }
    }

    let text
    if (records.length === 0) text = 'No Synopsys solution matches that solution_id.'
    else if (relaxed) text = 'No solution matches every filter; showing solutions that match some of them.'
    else if (records.length === 1) text = 'Found 1 Synopsys solution.'
    else text = `Found ${records.length} Synopsys solutions.`

    return result(known, records, text)
}
