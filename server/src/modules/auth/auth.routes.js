// Express routes for authentication endpoints.
import { Router } from 'express'
import { auth } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { login, me, signup } from './auth.controller.js'
import { loginSchema, signupSchema } from './auth.validation.js'

const router = Router()

router.post('/signup', validate(signupSchema), asyncHandler(signup))
router.post('/login', validate(loginSchema), asyncHandler(login))
router.get('/me', auth, asyncHandler(me))

export default router
