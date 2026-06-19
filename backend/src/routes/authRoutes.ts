import { Router } from 'express';
import { AuthController } from '../controllers/authController';

const router = Router();

// Endpoint to fetch the URL to redirect user to Google consent screen
router.get('/google/url', AuthController.getGoogleAuthUrl);

// Endpoint Google redirects to after user approves permissions
router.get('/google/callback', AuthController.handleGoogleCallback);

export default router;
