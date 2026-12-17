const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'card_ids', type: 'string', required: true, maxLength: 160 },
]

const BINDING = { card_ids: 'card_id' }

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

const norm = (v) => String(v).trim().toLowerCase()

// Candidate values for a string argument: the whole value first, then its comma-separated items.
const candidates = (value) => {
    const whole = norm(value)
    const items = String(value).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    return [whole, ...items.filter((i) => i !== whole)]
}

const matchesField = (field, value) => {
    if (isEmpty(field)) return false
    const values = Array.isArray(field) ? field : [field]
    const wanted = candidates(value)
    return values.some((item) => !isEmpty(item) && wanted.includes(norm(item)))
}

const respond = (text, known, records) => ({
    content: [{ type: 'text', text }],
    structuredContent: { arguments: known, records },
})

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name)) known[p.name] = input[p.name]
    }

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
            if (p.required) return respond(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (typeof value !== p.type) {
            return respond(`Parameter ${p.name} must be a ${p.type}.`, known, [])
        }
        if (p.maxLength && value.length > p.maxLength) {
            return respond(`Parameter ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.keys(BINDING).filter((k) => !isEmpty(known[k]))
    let records = DATA.filter((r) => supplied.every((k) => matchesField(r[BINDING[k]], known[k])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let hit = false
            for (const k of supplied) {
                const field = r[BINDING[k]]
                if (isEmpty(field)) continue
                if (!matchesField(field, known[k])) return false
                hit = true
            }
            return hit
        })
        relaxed = records.length > 0
    }

    if (records.length === 0) return respond('No SecurBank card matches those card ids.', known, [])
    if (relaxed) {
        return respond('No card matches every filter; showing cards that match some of them.', known, records)
    }
    if (records.length === 1) {
        return respond('Found 1 SecurBank card; choose two cards to compare them.', known, records)
    }
    return respond(`Comparing ${records.length} SecurBank credit cards.`, known, records)
}
