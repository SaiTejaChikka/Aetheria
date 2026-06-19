const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

async function test(modelName) {
  try {
    const model = genAI.getGenerativeModel({ model: modelName });
    const result = await model.embedContent('Hello World!');
    console.log(`Success with ${modelName}:`, result.embedding.values.length);
  } catch (error) {
    console.error(`Error with ${modelName}:`, error.message);
  }
}

async function run() {
  await test('text-embedding-004');
  await test('gemini-embedding-2');
  await test('gemini-embedding-001');
}

run();
