const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'credit_card_id', type: 'string', required: true, maxLength: 128 },
]
const BINDING = { credit_card_id: 'credit_card_id' }
const COMPARE_FIELD = 'credit_card_id'

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

function matchesValue(fieldValue, arg) {
    if (isEmpty(fieldValue)) return false
    const items = Array.isArray(fieldValue) ? fieldValue : [fieldValue]
    const a = String(arg).trim().toLowerCase()
    const parts = String(arg).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    return items.some((item) => {
        if (item === null || item === undefined) return false
        const v = String(item).trim().toLowerCase()
        return v === a || parts.includes(v)
    })
}

function compareOptions(records) {
    const chosen = new Set(records)
    return DATA
        .filter((r) => !chosen.has(r) && !isEmpty(r[COMPARE_FIELD]))
        .map((r) => ({ id: r.id, name: r.name, [COMPARE_FIELD]: r[COMPARE_FIELD] }))
}

function result(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records, compare_options: compareOptions(records) },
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
        if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
            if (p.required) return result(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (typeof v !== p.type) return result(`Parameter ${p.name} must be a ${p.type}.`, known, [])
        if (p.maxLength && [...v].length > p.maxLength) {
            return result(`Parameter ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((k) => !isEmpty(known[k]))
    let records = DATA.filter((r) => supplied.every((k) => matchesValue(r[BINDING[k]], known[k])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let hit = false
            for (const k of supplied) {
                const fv = r[BINDING[k]]
                if (isEmpty(fv)) continue
                if (!matchesValue(fv, known[k])) return false
                hit = true
            }
            return hit
        })
        relaxed = records.length > 0
    }

    if (records.length === 0) return result('No SecurBank credit card matches that identifier.', known, [])
    if (relaxed) return result('No card matches every filter; showing cards that match some of them.', known, records)
    const text = records.length === 1
        ? 'Found 1 SecurBank credit card.'
        : `Found ${records.length} SecurBank credit cards.`
    return result(text, known, records)
}
