const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

async function test1() {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' });
    const result = await model.embedContent({
      content: { parts: [{ text: 'Hello World!' }] },
      outputDimensionality: 768
    });
    console.log('Test 1 (top level outputDimensionality) Success:', result.embedding.values.length);
  } catch (error) {
    console.error('Test 1 Error:', error.message);
  }
}

async function test2() {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' });
    const result = await model.embedContent({
      content: { parts: [{ text: 'Hello World!' }] },
      config: {
        outputDimensionality: 768
      }
    });
    console.log('Test 2 (config.outputDimensionality) Success:', result.embedding.values.length);
  } catch (error) {
    console.error('Test 2 Error:', error.message);
  }
}

async function test3() {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-2' });
    // In some older SDK versions, the argument is a string as the first parameter and we pass config as second parameter? 
    // Or does embedContent take an EmbedContentRequest object: { content: Content, taskType?: TaskType, title?: string, model?: string }
    const result = await model.embedContent({
      content: 'Hello World!',
      outputDimensionality: 768
    });
    console.log('Test 3 (string content, top level dim) Success:', result.embedding.values.length);
  } catch (error) {
    console.error('Test 3 Error:', error.message);
  }
}

async function run() {
  await test1();
  await test2();
  await test3();
}

run();
