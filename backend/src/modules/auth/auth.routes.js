import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { validate } from '../../middlewares/validateMiddleware.js';
import { authController } from './auth.controller.js';
import { googleLoginSchema, loginSchema, registerSchema } from './auth.validation.js';

const router = Router();

router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);
router.post('/google', validate(googleLoginSchema), authController.loginGoogle);
router.get('/me', requireAuth, authController.me);
router.post('/guest-sessions', authController.createGuest);

export default router;
