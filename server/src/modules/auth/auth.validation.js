// Zod validation schemas for authentication requests.
import { z } from 'zod'

export const signupSchema = z
  .object({
    name: z
      .string({ error: 'Name is required' })
      .trim()
      .min(2, 'Name must be between 2 and 60 characters')
      .max(60, 'Name must be between 2 and 60 characters'),
    email: z
      .string({ error: 'Email is required' })
      .trim()
      .toLowerCase()
      .pipe(z.email('Enter a valid email address')),
    password: z
      .string({ error: 'Password is required' })
      .min(8, 'Password must be between 8 and 64 characters')
      .max(64, 'Password must be between 8 and 64 characters')
      .refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), {
        message: 'Password must contain at least one letter and one number',
      }),
    role: z.enum(['BUYER', 'DEALER'], { error: 'Please select a role' }),
    businessName: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'DEALER' && !data.businessName) {
      ctx.addIssue({
        code: 'custom',
        path: ['businessName'],
        message: 'Business name is required for dealers',
      })
    }
  })

export const loginSchema = z.object({
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email address')),
  password: z
    .string({ error: 'Password is required' })
    .min(1, 'Password is required'),
})
