// Request handlers for signup, login, and current-user endpoints.
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env.js'
import { User } from '../../models/User.js'
import { ApiError } from '../../utils/ApiError.js'

const BCRYPT_ROUNDS = 10

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    businessName: user.businessName ?? null,
    lastSeenListingsAt: user.lastSeenListingsAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

export async function signup(req, res) {
  const { name, email, password, role, businessName } = req.body

  const existing = await User.findOne({ email }).select('_id').lean()
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists', {
      email: 'An account with this email already exists',
    })
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)

  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    ...(role === 'DEALER' ? { businessName } : {}),
  })

  res.status(201).json({
    data: {
      user: serializeUser(user),
    },
  })
}

export async function login(req, res) {
  const { email, password } = req.body

  const user = await User.findOne({ email }).select('+passwordHash')
  if (!user) {
    throw new ApiError(401, 'Invalid email or password')
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) {
    throw new ApiError(401, 'Invalid email or password')
  }

  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.JWT_SECRET,
    { expiresIn: '1d' },
  )

  res.status(200).json({
    data: {
      token,
      user: serializeUser(user),
    },
  })
}

export async function me(req, res) {
  const user = await User.findById(req.user.id)
  if (!user) {
    throw new ApiError(401, 'Authentication required')
  }

  res.status(200).json({
    data: {
      user: serializeUser(user),
    },
  })
}
