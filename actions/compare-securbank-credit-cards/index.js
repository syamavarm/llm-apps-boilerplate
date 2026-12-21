const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'card_ids', type: 'string', required: true, maxLength: 259 },
]
const BINDING = { card_ids: 'card_id' }

function scalarMatches(recordValue, argValue) {
    if (recordValue === null || recordValue === undefined || argValue === null || argValue === undefined) return false
    if (typeof argValue === 'string') {
        return typeof recordValue === 'string' && recordValue.toLowerCase() === argValue.toLowerCase()
    }
    return recordValue === argValue
}

function valueMatches(recordValue, argValue) {
    if (Array.isArray(recordValue)) return recordValue.some((item) => valueMatches(item, argValue))
    if (typeof argValue === 'string' && argValue.includes(',')) {
        const items = argValue.split(',').map((s) => s.trim()).filter(Boolean)
        return [argValue, ...items].some((v) => scalarMatches(recordValue, v))
    }
    return scalarMatches(recordValue, argValue)
}

function isEmpty(value) {
    return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
}

function reply(text, known, records) {
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name)) known[p.name] = input[p.name]
    }

    for (const p of PARAMS) {
        const value = known[p.name]
        if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
            if (p.required) return reply(`Missing required parameter: ${p.name}.`, known, [])
            continue
        }
        if (p.type === 'string' && typeof value !== 'string') {
            return reply(`Parameter ${p.name} must be a string.`, known, [])
        }
        if (p.maxLength && value.length > p.maxLength) {
            return reply(`Parameter ${p.name} must be at most ${p.maxLength} characters.`, known, [])
        }
    }

    const supplied = Object.entries(BINDING).filter(([param]) => known[param] !== undefined && known[param] !== null)
    let records = DATA.filter((r) => supplied.every(([param, field]) => valueMatches(r[field], known[param])))
    let relaxed = false
    if (records.length === 0 && supplied.length >= 2) {
        records = DATA.filter((r) => {
            let matched = false
            for (const [param, field] of supplied) {
                if (valueMatches(r[field], known[param])) matched = true
                else if (!isEmpty(r[field])) return false
            }
            return matched
        })
        relaxed = records.length > 0
    }

    let text
    if (records.length === 0) text = 'No SecurBank credit card matches those card ids; choose two cards to compare.'
    else if (relaxed) text = 'No card matches every filter; showing cards that match some of them.'
    else if (records.length < 2) text = 'Found 1 SecurBank credit card; choose two cards to compare.'
    else text = `Comparing ${records.length} SecurBank credit cards side by side.`
    return reply(text, known, records)
}
