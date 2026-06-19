import { generateEmbedding, generateText } from '../ai/geminiClient';
import { EmailEmbeddingRepository } from '../repositories/emailEmbeddingRepository';
import { ChatMessageRepository } from '../repositories/chatMessageRepository';
import { ChatMessage, ChatCitationSource } from '../types';

export class RagChatService {
  /**
   * Processes a RAG chat query: creates query embedding, queries pgvector, reranks contexts,
   * generates cited answer, and saves user/assistant messages in database.
   */
  static async queryAgent(
    userId: string,
    sessionId: string,
    query: string
  ): Promise<ChatMessage> {
    // 1. Generate query embedding
    const queryVector = await generateEmbedding(query);

    // 2. Perform vector search in pgvector database (fetch top 10 candidate matches)
    let matches = await EmailEmbeddingRepository.matchEmails(userId, queryVector, 0.2, 10);

    // Save user query first
    await ChatMessageRepository.addMessage(sessionId, 'user', query);

    // Keyword search fallback if vector match returns 0 rows
    if (!matches || matches.length === 0) {
      console.log(`Vector similarity search found 0 results for query: "${query}". Running keyword search fallback...`);
      matches = await EmailEmbeddingRepository.searchEmailsByKeyword(userId, query, 10);
    }

    const fallbackResponse = 'I could not find this information in your email history.';

    if (!matches || matches.length === 0) {
      const assistantMessage = await ChatMessageRepository.addMessage(
        sessionId,
        'assistant',
        fallbackResponse,
        []
      );
      return assistantMessage;
    }

    // 3. Rerank candidate emails using Gemini
    const formatCandidates = matches.map((email, idx) => `
Candidate #${idx}
Email ID: ${email.email_id}
From: ${email.sender}
Subject: ${email.subject}
Date: ${email.received_at}
Content snippet: ${email.body ? email.body.substring(0, 400) : ''}
`);

    const rerankPrompt = `
You are a search reranker. Analyze the following user question and a list of retrieved email candidates. Select only the candidates that contain direct information related to answering the question.

User Question: "${query}"

Email Candidates:
${formatCandidates.join('\n')}

Respond ONLY with a comma-separated list of Candidate numbers (e.g., "0, 2, 3") that are relevant, or respond "NONE" if no candidate is relevant to answering the question. Do not include markdown codeblocks or explanations.
`;

    let relevantMatches: any[] = [];
    try {
      const rerankResult = await generateText(rerankPrompt, 'You identify relevant search results. Respond only with Candidate indexes or NONE.');

      if (rerankResult.trim().toUpperCase() !== 'NONE') {
        const indexes = rerankResult
          .split(',')
          .map(idx => parseInt(idx.trim()))
          .filter(idx => !isNaN(idx) && idx >= 0 && idx < matches.length);

        relevantMatches = indexes.map(idx => matches[idx]);
      }
    } catch (err) {
      console.error('Reranking failed, falling back to top 3 matches:', err);
      // Fallback: take top 3 matches directly
      relevantMatches = matches.slice(0, 3);
    }

    if (relevantMatches.length === 0) {
      if (matches.length > 0) {
        console.warn('Rerank matched 0 entries but candidates exist. Falling back to top 3 candidates.');
        relevantMatches = matches.slice(0, 3);
      } else {
        const assistantMessage = await ChatMessageRepository.addMessage(
          sessionId,
          'assistant',
          fallbackResponse,
          []
        );
        return assistantMessage;
      }
    }

    // 4. Generate RAG answer using relevant email contexts
    const contextText = relevantMatches.map((email, idx) => `
Email #${idx + 1}
From: ${email.sender}
Subject: ${email.subject}
Date: ${email.received_at}
Content: ${email.body || ''}
`).join('\n\n');

    const answeringPrompt = `
You are Aetheria, an AI Gmail intelligence assistant. Answer the user's question using ONLY the provided email contexts. If the emails do not contain the answer, reply exactly: "${fallbackResponse}". Do not use any outside knowledge or search tools, and do not hallucinate.

Question: "${query}"

Email Contexts:
${contextText}

Answer:
`;

    let answer = await generateText(answeringPrompt, 'Answer user queries strictly based on provided email contexts. Never hallucinate.');

    // If Gemini still says it couldn't find it or is blank, send fallback
    if (!answer || answer.toLowerCase().includes('could not find this information') || answer.trim() === '') {
      const assistantMessage = await ChatMessageRepository.addMessage(
        sessionId,
        'assistant',
        fallbackResponse,
        []
      );
      return assistantMessage;
    }

    // 5. Structure Citations
    const citations: ChatCitationSource[] = relevantMatches.map(email => ({
      email_id: email.email_id,
      subject: email.subject || '(No Subject)',
      sender: email.sender,
      date: new Date(email.received_at).toLocaleDateString()
    }));

    // Append standard citation text block to response
    let citationText = '\n\n**Sources:**';
    citations.forEach((citation, idx) => {
      citationText += `\n\nSource: [Email Link](${citation.email_id})\nSender: ${citation.sender}\nSubject: ${citation.subject}\nDate: ${citation.date}`;
    });

    const finalAnswer = `${answer}${citationText}`;

    // 6. Persist assistant response
    const assistantMessage = await ChatMessageRepository.addMessage(
      sessionId,
      'assistant',
      finalAnswer,
      citations
    );

    return assistantMessage;
  }
}
