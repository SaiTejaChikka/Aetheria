const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

async function test() {
  try {
    // We fetch the URL directly as listModels is sometimes not exposed directly in simple SDK wrappers depending on version, 
    // or we can use the model client
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const data = await response.json();
    console.log('Available Models:', data.models.map(m => m.name));
  } catch (error) {
    console.error('Error listing models:', error);
  }
}

test();
