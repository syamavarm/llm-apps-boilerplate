const DATA = Array.from(require('./data.json'))

const PARAMS = [{ name: 'card_ids', type: 'string', required: true, maxLength: 260 }]
const BINDING = { card_ids: 'card_id' }

const norm = (v) => String(v).trim().toLowerCase()

function isEmpty(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

function scalarMatches(fieldValue, wanted) {
    if (isEmpty(fieldValue)) return false
    if (typeof fieldValue === 'number' || typeof wanted === 'number') {
        const a = Number(String(fieldValue).replace(/[^0-9.-]/g, ''))
        const b = Number(String(wanted).replace(/[^0-9.-]/g, ''))
        return !Number.isNaN(a) && !Number.isNaN(b) && a === b
    }
    return norm(fieldValue) === norm(wanted)
}

function fieldMatches(fieldValue, wanted) {
    if (isEmpty(fieldValue)) return false
    const values = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    return values.some((v) => scalarMatches(v, wanted))
}

// Returns the wanted values a record matches: the whole value first, then its comma-separated items.
function wantedValues(arg) {
    if (typeof arg !== 'string') return [arg]
    const items = arg.split(',').map((s) => s.trim()).filter(Boolean)
    return [arg, ...items]
}

// Index of the first wanted value (in argument order) that the record matches, or -1.
function matchIndex(record, param, arg) {
    const field = record[BINDING[param]]
    if (typeof arg === 'string' && fieldMatches(field, arg)) return 0
    const values = wantedValues(arg).slice(typeof arg === 'string' ? 1 : 0)
    for (let i = 0; i < values.length; i += 1) {
        if (fieldMatches(field, values[i])) return i
    }
    return -1
}

function result(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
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
        const v = known[p.name]
        if (p.required && (v === undefined || v === null || (typeof v === 'string' && v.trim() === ''))) {
            return result(`Missing required parameter card_ids: give two SecurBank card ids separated by a comma.`, known, [])
        }
        if (v !== undefined && typeof v !== p.type) {
            return result(`Invalid parameter ${p.name}: expected a ${p.type}.`, known, [])
        }
        if (typeof v === 'string' && p.maxLength && v.length > p.maxLength) {
            return result(`Invalid parameter ${p.name}: longer than ${p.maxLength} characters.`, known, [])
        }
    }

    const bound = Object.keys(BINDING).filter((k) => known[k] !== undefined)
    let records = DATA
    if (bound.length === 1) {
        const param = bound[0]
        records = DATA
            .map((r, i) => ({ r, i, m: matchIndex(r, param, known[param]) }))
            .filter((x) => x.m >= 0)
            .sort((a, b) => a.m - b.m || a.i - b.i)
            .map((x) => x.r)
    }

    if (records.length === 0) {
        return result('No SecurBank card matches the requested card ids.', known, [])
    }
    if (records.length !== 2) {
        return result(`Found ${records.length} SecurBank card${records.length === 1 ? '' : 's'}; a comparison needs exactly two.`, known, records)
    }
    return result(`Comparing ${records.length} SecurBank credit cards side by side.`, known, records)
}
