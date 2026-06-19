import dotenv from 'dotenv';

dotenv.config();

const nvidiaApiKey = process.env.NVIDIA_NIM_API_KEY;
const NIM_MODEL = 'meta/llama-3.1-8b-instruct';
const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

/**
 * Generates text response using NVIDIA NIM API, with a local fallback sandbox mode if API fails or is unconfigured.
 */
export async function generateTextNvidia(prompt: string, systemInstruction?: string): Promise<string> {
  try {
    if (!nvidiaApiKey) {
      throw new Error('NVIDIA_NIM_API_KEY is not configured.');
    }

    console.log(`Calling NVIDIA NIM API (${NIM_MODEL})...`);
    
    const messages = [];
    if (systemInstruction) {
      messages.push({ role: 'system', content: systemInstruction });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await fetch(NVIDIA_BASE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${nvidiaApiKey}`
      },
      body: JSON.stringify({
        model: NIM_MODEL,
        messages: messages,
        temperature: 0.2,
        max_tokens: 1024
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`NVIDIA NIM API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('NVIDIA NIM API returned an empty response.');
    }

    return content.trim();
  } catch (error: any) {
    console.warn("NVIDIA NIM generation failed. Activating local AI sandbox fallback. Error detail:", error.message);
    return getLocalNvidiaMockResponse(prompt);
  }
}

/**
 * Local fallback response for NVIDIA NIM tasks (like classification)
 */
function getLocalNvidiaMockResponse(prompt: string): string {
  const cleanPrompt = prompt.toLowerCase();

  // Handle classification mock responses
  if (cleanPrompt.includes('classify') || cleanPrompt.includes('category')) {
    let category = 'Work';
    let reason = 'Classified via offline backup system.';

    if (cleanPrompt.includes('apply') || cleanPrompt.includes('job') || cleanPrompt.includes('resume') || cleanPrompt.includes('interview') || cleanPrompt.includes('recru')) {
      category = 'Job';
      reason = 'Found job application/recruitment details.';
    } else if (cleanPrompt.includes('invoice') || cleanPrompt.includes('bank') || cleanPrompt.includes('charge') || cleanPrompt.includes('payment') || cleanPrompt.includes('receipt') || cleanPrompt.includes('billing') || cleanPrompt.includes('statement')) {
      category = 'Finance';
      reason = 'Detected billing details.';
    } else if (cleanPrompt.includes('newsletter') || cleanPrompt.includes('digest') || cleanPrompt.includes('weekly') || cleanPrompt.includes('subscribe') || cleanPrompt.includes('read list')) {
      category = 'Newsletter';
      reason = 'Matches typical subscription updates.';
    } else if (cleanPrompt.includes('alert') || cleanPrompt.includes('security') || cleanPrompt.includes('verify') || cleanPrompt.includes('notification') || cleanPrompt.includes('password') || cleanPrompt.includes('code')) {
      category = 'Notification';
      reason = 'System message or security code.';
    } else if (cleanPrompt.includes('family') || cleanPrompt.includes('dinner') || cleanPrompt.includes('friend') || cleanPrompt.includes('weekend') || cleanPrompt.includes('hi') || cleanPrompt.includes('hey')) {
      category = 'Personal';
      reason = 'Personal greeting or conversation.';
    }

    return JSON.stringify({
      category: category,
      confidence: 0.9,
      reason: reason
    });
  }

  return "This is a local fallback mock response from the NVIDIA client sandbox.";
}
