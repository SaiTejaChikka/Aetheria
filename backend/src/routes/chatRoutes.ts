import { Router } from 'express';
import { ChatController } from '../controllers/chatController';
import { authMiddleware } from '../middlewares/authMiddleware';

const router = Router();

// Apply auth middleware globally to secure chat history and search
router.use(authMiddleware);

// Create session
router.post('/sessions', ChatController.createSession);

// List sessions
router.get('/sessions', ChatController.getSessions);

// List messages in session
router.get('/sessions/:id/messages', ChatController.getMessages);

// Run RAG query
router.post('/query', ChatController.query);

export default router;
