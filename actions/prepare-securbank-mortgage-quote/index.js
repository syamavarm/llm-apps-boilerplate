const DATA = Array.from(require('./data.json'))

const PARAMS = [
    { name: 'purchase_price', type: 'number', required: false },
    { name: 'down_payment', type: 'number', required: false },
    { name: 'desired_term_years', type: 'integer', required: false },
    { name: 'additional_context', type: 'string', required: false, maxLength: 500 },
]

function typeError(param, value) {
    if (param.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) return `${param.name} must be a number.`
    } else if (param.type === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value)) return `${param.name} must be an integer.`
    } else if (param.type === 'string') {
        if (typeof value !== 'string') return `${param.name} must be a string.`
        if (param.maxLength && value.length > param.maxLength) {
            return `${param.name} must be at most ${param.maxLength} characters.`
        }
    }
    return null
}

function formatAmount(n) {
    return Math.round(n).toLocaleString('en-US')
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
        const has = Object.prototype.hasOwnProperty.call(known, p.name) && known[p.name] !== null
        if (p.required && !has) {
            return {
                content: [{ type: 'text', text: `Missing required parameter: ${p.name}.` }],
                structuredContent: { arguments: known, records: [] },
            }
        }
        if (has) {
            const err = typeError(p, known[p.name])
            if (err) {
                return {
                    content: [{ type: 'text', text: `Invalid parameter: ${err}` }],
                    structuredContent: { arguments: known, records: [] },
                }
            }
        }
    }

    // params_binding is empty: every param is context only, so every record is returned.
    const records = DATA.slice()

    const price = known.purchase_price
    const down = known.down_payment
    let text
    if (records.length === 0) {
        text = 'No SecurBank mortgage quote option is available.'
    } else if (typeof price === 'number' && typeof down === 'number' && price > 0 && down >= 0 && down < price) {
        text = `Estimated loan amount of ${formatAmount(price - down)} from your figures, ready for SecurBank's mortgage quote; this is not a rate or approval estimate.`
    } else if (typeof price === 'number' && typeof down === 'number' && price > 0 && down >= price) {
        text = "Your down payment covers the purchase price, so there is no loan amount to estimate; SecurBank's mortgage quote is ready."
    } else {
        text = "Prepared SecurBank's tailor-made mortgage quote; share a purchase price and down payment to estimate the loan amount."
    }

    return {
        content: [{ type: 'text', text }],
        structuredContent: { arguments: known, records },
    }
}
