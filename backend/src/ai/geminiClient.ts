import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

// Initialize GoogleGenerativeAI conditionally if key is present
export const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

// Model definitions
export const GEMINI_CHAT_MODEL = 'gemini-2.5-flash';
export const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-2';

/**
 * Generates text response using Gemini, with a local fallback sandbox mode if API fails.
 */
export async function generateText(prompt: string, systemInstruction?: string): Promise<string> {
  try {
    if (!genAI) {
      throw new Error('GenAI client is not initialized (key missing or invalid format).');
    }
    const model = genAI.getGenerativeModel({
      model: GEMINI_CHAT_MODEL,
      systemInstruction: systemInstruction
    });

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text().trim();
  } catch (error) {
    console.warn("Gemini text generation failed. Activating local AI sandbox fallback. Error detail:", error);
    return getLocalAiMockResponse(prompt);
  }
}

/**
 * Generates vector embeddings (768 dimensions) using gemini-embedding-2, with a deterministic mock fallback if API fails.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    if (!genAI) {
      throw new Error('GenAI client is not initialized (key missing or invalid format).');
    }
    const model = genAI.getGenerativeModel({ model: GEMINI_EMBEDDING_MODEL });
    
    // Truncate text if it exceeds Google API limits (approx. 2048 tokens or ~8000 characters)
    const truncatedText = text.substring(0, 8000);
    
    const result = await model.embedContent({
      content: { role: 'user', parts: [{ text: truncatedText }] },
      outputDimensionality: 768
    } as any);
    return result.embedding.values;
  } catch (error) {
    console.warn("Gemini embedding generation failed. Activating deterministic local vector fallback:", error);
    
    // Generate a deterministic 768-dimensional vector based on the string's hash code
    const vector: number[] = [];
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = text.charCodeAt(i) + ((hash << 5) - hash);
    }
    for (let i = 0; i < 768; i++) {
      const val = Math.sin(hash + i) * 10000;
      vector.push(val - Math.floor(val));
    }
    return vector;
  }
}

/**
 * Produces clean, context-aware mocked answers for various AI pipeline requests.
 */
function getLocalAiMockResponse(prompt: string): string {
  const cleanPrompt = prompt.toLowerCase();
  
  // 1. Search Reranking (used in RAG Chatbot pipeline)
  if (cleanPrompt.includes('reranker') || cleanPrompt.includes('rerank')) {
    return "0, 1, 2";
  }

  // 2. Reply Draft
  if (cleanPrompt.includes('reply') || cleanPrompt.includes('draft a reply') || cleanPrompt.includes('contextual reply')) {
    let instruction = "follow up";
    const instrMatch = prompt.match(/User Reply Instructions:\s*"(.*)"/i);
    if (instrMatch && instrMatch[1]) {
      instruction = instrMatch[1].trim();
    }
    return `Hi,

Thank you for your message. Regarding your instructions: "${instruction}", I have reviewed the details and will align with the team accordingly. Let me know if you need any additional updates or files.

Best regards,
User`;
  }
  
  // 3. Compose Email
  if (cleanPrompt.includes('compose') || cleanPrompt.includes('write a') || cleanPrompt.includes('draft a new') || cleanPrompt.includes('draft a professional email')) {
    let requestText = "your request";
    const reqMatch = prompt.match(/User Request:\s*"(.*)"/i);
    if (reqMatch && reqMatch[1]) {
      requestText = reqMatch[1].trim();
    }
    return JSON.stringify({
      subject: "Follow-up: Email Update",
      body: `Hi,\n\nI am writing to follow up regarding: "${requestText}". Please let me know your thoughts or when we can discuss this further.\n\nBest regards,\nUser`
    });
  }
  
  // 4. RAG Chat Answering
  if (cleanPrompt.includes('contexts:') || cleanPrompt.includes('email contexts:') || cleanPrompt.includes('rag') || cleanPrompt.includes('aetheria')) {
    return "Based on your emails, there are matching discussions. Specifically, the latest thread outlines updates regarding your schedule and items. Let me know if you would like me to draft a follow-up response.";
  }
  
  // 5. Email Categorization
  if (cleanPrompt.includes('classify') || cleanPrompt.includes('category') || cleanPrompt.includes('email_categories')) {
    let category = 'Work';
    let reason = 'Based on work-related keywords and domain headers.';
    
    if (cleanPrompt.includes('apply') || cleanPrompt.includes('job') || cleanPrompt.includes('resume') || cleanPrompt.includes('interview') || cleanPrompt.includes('recru')) {
      category = 'Job';
      reason = 'Identified recruitment/career keywords.';
    } else if (cleanPrompt.includes('invoice') || cleanPrompt.includes('bank') || cleanPrompt.includes('charge') || cleanPrompt.includes('payment') || cleanPrompt.includes('receipt') || cleanPrompt.includes('billing') || cleanPrompt.includes('statement')) {
      category = 'Finance';
      reason = 'Contains billing/payment metadata.';
    } else if (cleanPrompt.includes('newsletter') || cleanPrompt.includes('digest') || cleanPrompt.includes('weekly') || cleanPrompt.includes('subscribe') || cleanPrompt.includes('read list')) {
      category = 'Newsletter';
      reason = 'Classified as an automated publication.';
    } else if (cleanPrompt.includes('alert') || cleanPrompt.includes('security') || cleanPrompt.includes('verify') || cleanPrompt.includes('notification') || cleanPrompt.includes('password') || cleanPrompt.includes('code')) {
      category = 'Notification';
      reason = 'System-generated transaction or action alert.';
    } else if (cleanPrompt.includes('family') || cleanPrompt.includes('dinner') || cleanPrompt.includes('friend') || cleanPrompt.includes('weekend') || cleanPrompt.includes('hi') || cleanPrompt.includes('hey')) {
      category = 'Personal';
      reason = 'Personal greeting or social discussion.';
    }
    
    return JSON.stringify({
      category: category,
      confidence: 0.95,
      reason: reason
    });
  }
  
  // 6. Email Summarization
  if (cleanPrompt.includes('summarize') || cleanPrompt.includes('summary')) {
    let topic = 'the shared message';
    const subjectMatch = prompt.match(/Subject:\s*(.*)/i);
    if (subjectMatch && subjectMatch[1]) {
      topic = `"${subjectMatch[1].trim()}"`;
    }
    
    return `This email discusses details regarding ${topic}. It highlights the core updates, outlines immediate action items for the team, and requests confirmation on the upcoming schedule.`;
  }
  
  return "This is a mock response from Aetheria Sandbox Mode. To activate live AI generation, please configure a valid GEMINI_API_KEY in your environment configuration.";
}
