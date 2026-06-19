import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { ChatSessionRepository } from '../repositories/chatSessionRepository';
import { ChatMessageRepository } from '../repositories/chatMessageRepository';
import { RagChatService } from '../services/ragChatService';

export class ChatController {
  /**
   * Creates a new chat session.
   */
  static async createSession(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { title } = req.body;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      const session = await ChatSessionRepository.createSession(userId, title || 'New Chat');
      res.json(session);
    } catch (error: any) {
      console.error('Create Chat Session Error:', error);
      res.status(500).json({ error: error.message || 'Failed to create chat session.' });
    }
  }

  /**
   * Retrieves all chat sessions for the authenticated user.
   */
  static async getSessions(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      const sessions = await ChatSessionRepository.listSessions(userId);
      res.json(sessions);
    } catch (error: any) {
      console.error('List Chat Sessions Error:', error);
      res.status(500).json({ error: error.message || 'Failed to list chat sessions.' });
    }
  }

  /**
   * Retrieves message logs within a specific chat session.
   */
  static async getMessages(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const sessionId = req.params.id as string;
      if (!sessionId) {
        res.status(400).json({ error: 'Missing session ID parameter.' });
        return;
      }

      const messages = await ChatMessageRepository.listMessages(sessionId);
      res.json(messages);
    } catch (error: any) {
      console.error('List Chat Messages Error:', error);
      res.status(500).json({ error: error.message || 'Failed to list chat messages.' });
    }
  }

  /**
   * Submits a prompt to the RAG Agent.
   * Automatically initializes a new chat session if no sessionId is provided.
   */
  static async query(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      let { sessionId, query } = req.body;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized user context.' });
        return;
      }

      if (!query || typeof query !== 'string') {
        res.status(400).json({ error: 'Missing query text parameter.' });
        return;
      }

      // Initialize session if not provided
      if (!sessionId) {
        const title = query.length > 25 ? `${query.substring(0, 25)}...` : query;
        const newSession = await ChatSessionRepository.createSession(userId, title);
        sessionId = newSession.id;
      }

      const result = await RagChatService.queryAgent(userId, sessionId, query);
      res.json({ sessionId, message: result });
    } catch (error: any) {
      console.error('RAG Agent Query Error:', error);
      res.status(500).json({ error: error.message || 'Failed to query RAG agent.' });
    }
  }
}
