
// prompt-chain.js

function interpretIntent(query) {
  // Step 1: Interpret customer's intent
  const summary = query.split(' ').slice(0, 15).join(' ');
  const intentTokens = [];

  // Basic keyword detection
  const keywordMap = {
    'open': 'account-opening',
    'create': 'account-opening',
    'charged': 'billing-issue',
    'debit': 'billing-issue',
    'login': 'account-access',
    'password': 'account-access',
    'transaction': 'transaction-inquiry',
    'transfer': 'transaction-inquiry',
    'card': 'card-services',
    'statement': 'account-statement',
    'loan': 'loan-inquiry',
    'info': 'general-information',
    'information': 'general-information',
  };

  for (const [word, token] of Object.entries(keywordMap)) {
    if (query.toLowerCase().includes(word)) intentTokens.push(token);
  }

  return { intent_summary: summary, intent_tokens: [...new Set(intentTokens)] };
}

function mapToCategories(summary, tokens) {
  // Step 2: Map to possible categories
  const categories = [
    'Account Opening',
    'Billing Issue',
    'Account Access',
    'Transaction Inquiry',
    'Card Services',
    'Account Statement',
    'Loan Inquiry',
    'General Information'
  ];

  const candidateCategories = categories.map(cat => {
    let confidence = 0;

    if (tokens.length) {
      tokens.forEach(token => {
        if (cat.toLowerCase().includes(token.split('-')[0])) confidence += 60;
      });
    }

    if (summary.toLowerCase().includes(cat.toLowerCase().split(' ')[0])) confidence += 30;

    return { category: cat, confidence: Math.min(confidence, 100) };
  });

  return { candidate_categories: candidateCategories.sort((a, b) => b.confidence - a.confidence).slice(0, 3) };
}

function chooseCategory(candidateCategories) {
  // Step 3: Choose the most appropriate category
  const top = candidateCategories[0];
  const certaintyFlag = top.confidence >= 60 ? 'certain' : 'uncertain';

  return {
    chosen_category: top.category,
    confidence: top.confidence,
    certainty_flag: certaintyFlag,
    reason: `Selected '${top.category}' based on highest confidence score (${top.confidence}%).`
  };
}

function extractFields(category) {
  // Step 4: Extract required details
  const templates = {
    'Billing Issue': {
      required: [
        { field_name: 'transaction_date', display_label: 'Transaction Date', example_format: 'YYYY-MM-DD' },
        { field_name: 'amount', display_label: 'Transaction Amount', example_format: 'NGN 0.00' }
      ],
      optional: [{ field_name: 'merchant_name', display_label: 'Merchant Name', example_format: 'Shoprite' }],
      notes: 'Helps identify duplicate or failed transactions.'
    },
    'Account Opening': {
      required: [
        { field_name: 'full_name', display_label: 'Full Name', example_format: 'John Doe' },
        { field_name: 'id_type', display_label: 'ID Type', example_format: 'National ID / Passport' }
      ],
      optional: [],
      notes: 'Needed to verify identity for new account creation.'
    },
    'Account Access': {
      required: [{ field_name: 'username_or_email', display_label: 'Username or Email', example_format: 'john@example.com' }],
      optional: [{ field_name: 'device_type', display_label: 'Device Type', example_format: 'Android / iPhone' }],
      notes: 'Required to troubleshoot login issues.'
    },
    'Transaction Inquiry': {
      required: [
        { field_name: 'transaction_date', display_label: 'Transaction Date', example_format: 'YYYY-MM-DD' },
        { field_name: 'amount', display_label: 'Amount', example_format: 'NGN 0.00' }
      ],
      optional: [],
      notes: 'Used to trace specific transactions.'
    },
    'Card Services': {
      required: [
        { field_name: 'card_last4', display_label: 'Last 4 digits of Card', example_format: '1234' },
        { field_name: 'issue', display_label: 'Issue', example_format: 'Lost / Damaged / Blocked' }
      ],
      optional: [],
      notes: 'Required for card replacement or activation.'
    },
    'Account Statement': {
      required: [
        { field_name: 'period', display_label: 'Statement Period', example_format: 'MM/YYYY to MM/YYYY' }
      ],
      optional: [],
      notes: 'Used to prepare account statements.'
    },
    'Loan Inquiry': {
      required: [
        { field_name: 'loan_type', display_label: 'Loan Type', example_format: 'Personal / Business' }
      ],
      optional: [],
      notes: 'Helps direct the inquiry to the loan department.'
    },
    'General Information': {
      required: [],
      optional: [],
      notes: 'No specific details required.'
    }
  };

  return templates[category] || { required: [], optional: [], notes: 'No details required.' };
}

function generateResponse(category, summary, fields) {
  // Step 5: Generate short response
  let response = `Thank you for your message. We've identified your issue as '${category}'.`;

  if (fields.required.length > 0) {
    const fieldLabels = fields.required.map(f => f.display_label).join(', ');
    response += ` Please provide the following details: ${fieldLabels}.`;
  } else {
    response += ' We are reviewing your request and will get back to you shortly.';
  }

  return { customer_response: response };
}

function runPromptChain(query) {
  const step1 = interpretIntent(query);
  const step2 = mapToCategories(step1.intent_summary, step1.intent_tokens);
  const step3 = chooseCategory(step2.candidate_categories);
  const step4 = extractFields(step3.chosen_category);
  const step5 = generateResponse(step3.chosen_category, step1.intent_summary, step4);

  return [step1, step2, step3, step4, step5];
}

// Example test run
if (require.main === module) {
  const result = runPromptChain("I was charged twice for NGN 5,000 from Shoprite yesterday");
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { runPromptChain };

const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question("Enter your customer query: ", (query) => {
  const result = runPromptChain(query);
  console.log(JSON.stringify(result, null, 2));
  rl.close();
});

