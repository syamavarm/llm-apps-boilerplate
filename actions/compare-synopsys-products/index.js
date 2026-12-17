const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'product_ids', type: 'string', required: true, maxLength: 481 },
]
const BINDING = { product_ids: 'product_id' }

function isEmpty(value) {
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function norm(value) {
    return String(value).trim().toLowerCase()
}

function fieldValues(value) {
    if (isEmpty(value)) return []
    return (Array.isArray(value) ? value : [value]).filter((v) => !isEmpty(v)).map(norm)
}

// Candidate values for one argument: the whole value first, then its comma-separated items.
function candidates(arg) {
    const whole = norm(arg)
    const items = String(arg).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    return [whole, ...items.filter((i) => i !== whole)]
}

// Index of the first candidate the field matches, or -1.
function matchIndex(record, field, arg) {
    const values = fieldValues(record?.[field])
    if (values.length === 0) return -1
    const cands = candidates(arg)
    for (let i = 0; i < cands.length; i += 1) {
        if (values.includes(cands[i])) return i
    }
    return -1
}

function select(known) {
    const bound = Object.keys(BINDING).filter((p) => known[p] !== undefined)
    if (bound.length === 0) return { records: DATA.slice(), relaxed: false }

    const exact = DATA.filter((r) => bound.every((p) => matchIndex(r, BINDING[p], known[p]) >= 0))
    let records = exact
    let relaxed = false
    if (exact.length === 0 && bound.length >= 2) {
        relaxed = true
        records = DATA.filter((r) => {
            let any = false
            for (const p of bound) {
                const field = BINDING[p]
                if (isEmpty(r?.[field])) continue
                if (matchIndex(r, field, known[p]) < 0) return false
                any = true
            }
            return any
        })
    }

    // Order by the position of the matching item in product_ids (the caller's order).
    if (bound.length === 1) {
        const p = bound[0]
        records = records
            .map((r, i) => ({ r, i, k: matchIndex(r, BINDING[p], known[p]) }))
            .sort((a, b) => a.k - b.k || a.i - b.i)
            .map((x) => x.r)
    }
    return { records, relaxed }
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    const reject = (text) => ({
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records: [] },
    })

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
            if (p.required) return reject(`Missing required parameter: ${p.name}.`)
            continue
        }
        if (p.type === 'string' && typeof value !== 'string') {
            return reject(`Parameter ${p.name} must be a string.`)
        }
        if (p.maxLength && value.length > p.maxLength) {
            return reject(`Parameter ${p.name} must be at most ${p.maxLength} characters.`)
        }
    }

    const { records, relaxed } = select(known)
    let text
    if (records.length === 0) text = 'No Synopsys products match the requested product_ids.'
    else if (relaxed) text = 'No product matches every filter; showing products that match some of them.'
    else if (records.length === 2) text = 'Comparing 2 Synopsys products.'
    else text = `Found ${records.length} Synopsys product${records.length === 1 ? '' : 's'}; a comparison needs exactly two.`

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
