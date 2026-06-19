const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const apiKey = process.env.GEMINI_API_KEY;
console.log('API Key:', apiKey);

const genAI = new GoogleGenerativeAI(apiKey);

async function test() {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent('Hello! Tell me in 5 words that you are online.');
    console.log('Gemini Response:', result.response.text());
  } catch (error) {
    console.error('Gemini Error:', error);
  }
}

test();
