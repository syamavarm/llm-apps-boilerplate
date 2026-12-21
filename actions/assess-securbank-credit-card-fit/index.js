const DATA = Array.from(require('./data.json'))

// action.params from the fixture. params_binding is empty, so every param is
// context only: none filters the cards, and every call returns all published
// SecurBank cards in source order for the widget to explain fit and tradeoffs.
const PARAMS = [
    { name: 'primary_goal', type: 'string', required: false, maxLength: 120 },
    { name: 'profession', type: 'string', required: false, maxLength: 80 },
    { name: 'payoff_habit', type: 'string', required: false, maxLength: 180 },
    { name: 'annual_card_spend', type: 'number', required: false },
]

function validate(args) {
    for (const p of PARAMS) {
        const has = Object.prototype.hasOwnProperty.call(args, p.name) && args[p.name] !== undefined
        if (!has) {
            if (p.required) return `Missing required parameter ${p.name}.`
            continue
        }
        const v = args[p.name]
        if (p.type === 'string') {
            if (typeof v !== 'string') return `Parameter ${p.name} must be a string.`
            if (p.maxLength && Array.from(v).length > p.maxLength) {
                return `Parameter ${p.name} must be at most ${p.maxLength} characters.`
            }
        } else if (p.type === 'number') {
            if (typeof v !== 'number' || !Number.isFinite(v)) return `Parameter ${p.name} must be a number.`
        }
    }
    return null
}

module.exports = async (args = {}) => {
    const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const known = {}
    for (const p of PARAMS) {
        if (Object.prototype.hasOwnProperty.call(input, p.name) && input[p.name] !== undefined) {
            known[p.name] = input[p.name]
        }
    }

    const error = validate(known)
    if (error) {
        return {
            content: [{ type: 'text', text: error }],
            structuredContent: { arguments: known, records: [] },
        }
    }

    const records = DATA.slice()
    const text = records.length
        ? `Found ${records.length} SecurBank credit cards to weigh against your stated priorities; this is not an eligibility or approval check.`
        : 'No SecurBank credit cards are available to assess.'
    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
