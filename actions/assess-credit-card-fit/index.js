const DATA = Array.from(require('./data.json'))

// Params from action.params. params_binding is empty, so every param is
// context only: none filters records; all published card categories return.
const PARAMS = [
    { name: 'primary_goal', type: 'string', required: false, maxLength: 120 },
    { name: 'pays_balance_in_full', type: 'boolean', required: false },
    { name: 'annual_card_spend', type: 'number', required: false },
    { name: 'travels_frequently', type: 'boolean', required: false },
    { name: 'additional_context', type: 'string', required: false, maxLength: 500 },
]

// Bound params: param name -> record field. Empty for this action.
const BINDING = {}

function typeOk (param, value) {
    if (param.type === 'string') return typeof value === 'string'
    if (param.type === 'number') return typeof value === 'number' && Number.isFinite(value)
    if (param.type === 'boolean') return typeof value === 'boolean'
    return true
}

function isEmpty (v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function toNumber (v) {
    if (typeof v === 'number') return v
    if (typeof v !== 'string') return NaN
    const cleaned = v.replace(/[^0-9.,-]/g, '')
    if (/,\d{2}$/.test(cleaned)) return Number(cleaned.replace(/\./g, '').replace(',', '.'))
    return Number(cleaned.replace(/,/g, ''))
}

function scalarMatches (fieldValue, arg) {
    if (fieldValue === undefined || fieldValue === null) return false
    if (typeof arg === 'number') return toNumber(fieldValue) === arg
    if (typeof arg === 'boolean') return fieldValue === arg
    if (typeof arg === 'string') {
        const f = String(fieldValue).toLowerCase()
        const whole = arg.trim().toLowerCase()
        if (f === whole) return true
        return arg.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).includes(f)
    }
    return false
}

function fieldMatches (fieldValue, arg) {
    if (Array.isArray(fieldValue)) return fieldValue.some((item) => scalarMatches(item, arg))
    return scalarMatches(fieldValue, arg)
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
        const has = Object.prototype.hasOwnProperty.call(known, p.name)
        if (p.required && !has) {
            return reject(known, `Missing required parameter: ${p.name}.`)
        }
        if (has && !typeOk(p, known[p.name])) {
            return reject(known, `Parameter ${p.name} must be a ${p.type}.`)
        }
        if (has && p.maxLength && known[p.name].length > p.maxLength) {
            return reject(known, `Parameter ${p.name} must be at most ${p.maxLength} characters.`)
        }
    }

    const bound = Object.keys(BINDING).filter((name) => Object.prototype.hasOwnProperty.call(known, name))
    let records = DATA.filter((r) => bound.every((name) => fieldMatches(r[BINDING[name]], known[name])))
    let relaxed = false
    if (records.length === 0 && bound.length >= 2) {
        records = DATA.filter((r) => {
            let any = false
            for (const name of bound) {
                const v = r[BINDING[name]]
                if (isEmpty(v)) continue
                if (!fieldMatches(v, known[name])) return false
                any = true
            }
            return any
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) {
        text = 'No SecurBank card categories match these preferences.'
    } else if (relaxed) {
        text = 'No card matches every filter; showing cards that match some of them.'
    } else {
        text = `Found ${records.length} SecurBank card ${records.length === 1 ? 'category' : 'categories'} to weigh against these preferences; this is not an eligibility decision or application.`
    }

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}

function reject (known, text) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    }
}
