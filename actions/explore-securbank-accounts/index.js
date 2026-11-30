const DATA = Array.from(require('./data.json'))

// action.params: name -> expected type and required flag.
const PARAMS = {
    account_goal: { type: 'string', required: false },
}

// action.params_binding is empty: no param filters records.
const BINDING = {}

function typeOk(value, type) {
    if (type === 'string') return typeof value === 'string'
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (type === 'boolean') return typeof value === 'boolean'
    return true
}

function parseNumber(value) {
    if (typeof value === 'number') return value
    if (typeof value !== 'string') return NaN
    let s = value.replace(/[^\d.,-]/g, '')
    if (s.includes(',') && s.includes('.')) {
        s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
    } else if (s.includes(',')) {
        s = s.replace(',', '.')
    }
    return s === '' ? NaN : Number(s)
}

function itemMatches(item, arg) {
    if (item === null || item === undefined) return false
    if (typeof arg === 'number') return parseNumber(item) === arg
    if (typeof arg === 'string') {
        const whole = arg.trim().toLowerCase()
        const s = String(item).trim().toLowerCase()
        if (s === whole) return true
        return arg.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean).includes(s)
    }
    return item === arg
}

function fieldMatches(fieldValue, arg) {
    if (Array.isArray(fieldValue)) return fieldValue.some((v) => itemMatches(v, arg))
    return itemMatches(fieldValue, arg)
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const name of Object.keys(PARAMS)) {
        if (Object.prototype.hasOwnProperty.call(input, name) && input[name] !== undefined) known[name] = input[name]
    }

    for (const [name, spec] of Object.entries(PARAMS)) {
        if (spec.required && (known[name] === undefined || known[name] === null || known[name] === '')) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (known[name] !== undefined && known[name] !== null && !typeOk(known[name], spec.type)) {
            return {
                content: [{ type: 'text', text: `Parameter ${name} must be a ${spec.type}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
    }

    let records = DATA
    for (const [param, field] of Object.entries(BINDING)) {
        const arg = known[param]
        if (arg === undefined || arg === null || arg === '') continue
        records = records.filter((r) => r && fieldMatches(r[field], arg))
    }

    const text = records.length === 0
        ? 'No SecurBank account offerings matched.'
        : `Found ${records.length} SecurBank account offering${records.length === 1 ? '' : 's'}.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
