const DATA = Array.from(require('./data.json'))

// From action.params. No param is required.
const PARAMS = [
    { name: 'spending_goal', type: 'string', required: false },
    { name: 'repayment_pattern', type: 'string', required: false },
    { name: 'profession', type: 'string', required: false },
    { name: 'annual_spend', type: 'number', required: false },
]

// action.params_binding is empty: every param is context only and never filters.
const BINDING = {}

function typeOk(type, value) {
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'string') return typeof value === 'string'
    if (type === 'boolean') return typeof value === 'boolean'
    return true
}

function toNumber(value) {
    if (typeof value === 'number') return value
    if (typeof value !== 'string') return NaN
    const cleaned = value.replace(/[^0-9.,-]/g, '')
    if (!cleaned) return NaN
    const lastComma = cleaned.lastIndexOf(',')
    const lastDot = cleaned.lastIndexOf('.')
    let normal = cleaned
    if (lastComma > lastDot) normal = cleaned.replace(/\./g, '').replace(',', '.')
    else normal = cleaned.replace(/,/g, '')
    return Number(normal)
}

function valueMatches(fieldValue, arg) {
    if (fieldValue === null || fieldValue === undefined) return false
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => valueMatches(item, arg))
    if (typeof arg === 'number') {
        const n = toNumber(fieldValue)
        return Number.isFinite(n) && n === arg
    }
    const a = String(arg).trim().toLowerCase()
    const f = String(fieldValue).trim().toLowerCase()
    if (f === a) return true
    const items = String(arg).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    return items.length > 1 && items.includes(f)
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    for (const p of PARAMS) {
        if (p.required && (known[p.name] === undefined || known[p.name] === null || known[p.name] === '')) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${p.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (known[p.name] !== undefined && known[p.name] !== null && !typeOk(p.type, known[p.name])) {
            return {
                content: [{ type: 'text', text: `Parameter ${p.name} must be a ${p.type}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }

    let records = DATA
    for (const [param, field] of Object.entries(BINDING)) {
        const value = known[param]
        if (value === undefined || value === null || value === '') continue
        records = records.filter((r) => r && valueMatches(r[field], value))
    }

    const text = records.length === 0
        ? 'No SecurBank credit cards matched.'
        : `Found ${records.length} SecurBank credit card${records.length === 1 ? '' : 's'} to compare against your preferences.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
