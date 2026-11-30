const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'card_ids', type: 'string', required: true },
]

const BINDINGS = { card_ids: 'card_id' }

function typeOk(type, value) {
    if (type === 'string') return typeof value === 'string'
    if (type === 'integer') return Number.isInteger(value)
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'boolean') return typeof value === 'boolean'
    return true
}

function parseNumber(value) {
    if (typeof value === 'number') return value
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

function scalarMatches(recordValue, argValue) {
    if (recordValue === null || recordValue === undefined || argValue === null || argValue === undefined) return false
    if (typeof argValue === 'string') {
        return typeof recordValue === 'string' && recordValue.toLowerCase() === argValue.toLowerCase()
    }
    if (typeof argValue === 'boolean') return recordValue === argValue
    if (typeof argValue === 'number') {
        const n = parseNumber(recordValue)
        return n !== null && n === argValue
    }
    return recordValue === argValue
}

function matches(recordValue, argValue) {
    if (Array.isArray(recordValue)) return recordValue.some((item) => matches(item, argValue))
    if (typeof argValue === 'string' && argValue.includes(',')) {
        const items = argValue.split(',').map((s) => s.trim()).filter(Boolean)
        return [argValue, ...items].some((v) => scalarMatches(recordValue, v))
    }
    return scalarMatches(recordValue, argValue)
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
        if (Object.prototype.hasOwnProperty.call(input, p.name)) known[p.name] = input[p.name]
    }

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
            if (p.required) return result(`Missing required parameter ${p.name}.`, known, [])
            continue
        }
        if (!typeOk(p.type, value)) {
            return result(`Parameter ${p.name} must be a ${p.type}.`, known, [])
        }
    }

    const records = DATA.filter((record) =>
        Object.entries(BINDINGS).every(([param, field]) =>
            !(param in known) || known[param] === null || matches(record ? record[field] : undefined, known[param])))

    if (records.length === 0) return result('No SecurBank credit cards matched those card ids.', known, [])
    if (records.length === 1) return result('Found 1 SecurBank credit card; choose two to compare.', known, records)
    return result(`Comparing ${records.length} SecurBank credit cards side by side.`, known, records)
}
