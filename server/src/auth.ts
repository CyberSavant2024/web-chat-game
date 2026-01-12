import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'
import fs from 'fs'
import path from 'path'
import { DEFAULT_AVATAR_ID } from './avatars.js'

const JWT_SECRET = process.env.JWT_SECRET || 'metaverse-secret-key-change-in-production'
const DATA_DIR = path.join(process.cwd(), 'data')
const USERS_FILE = path.join(DATA_DIR, 'users.json')

export interface User {
  id: string
  username: string
  email: string
  passwordHash: string
  avatarId: string
  level: number
  xp: number
  createdAt: number
  lastLogin: number
  settings: {
    musicVolume: number
    sfxVolume: number
  }
}

export interface PublicUser {
  id: string
  username: string
  avatarId: string
  level: number
}

export interface AuthResult {
  success: boolean
  error?: string
  token?: string
  user?: PublicUser
}

// Ensure data directory exists
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify({ users: [] }, null, 2))
  }
}

// Load users from file
function loadUsers(): User[] {
  ensureDataDir()
  try {
    const data = fs.readFileSync(USERS_FILE, 'utf-8')
    return JSON.parse(data).users || []
  } catch {
    return []
  }
}

// Save users to file
function saveUsers(users: User[]): void {
  ensureDataDir()
  fs.writeFileSync(USERS_FILE, JSON.stringify({ users }, null, 2))
}

// Find user by email
export function findUserByEmail(email: string): User | undefined {
  const users = loadUsers()
  return users.find(u => u.email.toLowerCase() === email.toLowerCase())
}

// Find user by ID
export function findUserById(id: string): User | undefined {
  const users = loadUsers()
  return users.find(u => u.id === id)
}

// Find user by username
export function findUserByUsername(username: string): User | undefined {
  const users = loadUsers()
  return users.find(u => u.username.toLowerCase() === username.toLowerCase())
}

// Register new user
export async function registerUser(
  username: string,
  email: string,
  password: string,
  avatarId?: string
): Promise<AuthResult> {
  // Validate input
  if (!username || username.length < 3 || username.length > 20) {
    return { success: false, error: 'Username must be 3-20 characters' }
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return { success: false, error: 'Username can only contain letters, numbers, and underscores' }
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: 'Invalid email address' }
  }
  if (!password || password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters' }
  }

  // Check if user exists
  if (findUserByEmail(email)) {
    return { success: false, error: 'Email already registered' }
  }
  if (findUserByUsername(username)) {
    return { success: false, error: 'Username already taken' }
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10)

  // Create user
  const user: User = {
    id: uuidv4(),
    username,
    email: email.toLowerCase(),
    passwordHash,
    avatarId: avatarId || DEFAULT_AVATAR_ID,
    level: 1,
    xp: 0,
    createdAt: Date.now(),
    lastLogin: Date.now(),
    settings: {
      musicVolume: 0.5,
      sfxVolume: 0.7,
    },
  }

  // Save user
  const users = loadUsers()
  users.push(user)
  saveUsers(users)

  // Generate token
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' })

  return {
    success: true,
    token,
    user: {
      id: user.id,
      username: user.username,
      avatarId: user.avatarId,
      level: user.level,
    },
  }
}

// Login user
export async function loginUser(email: string, password: string): Promise<AuthResult> {
  const user = findUserByEmail(email)
  if (!user) {
    return { success: false, error: 'Invalid email or password' }
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash)
  if (!validPassword) {
    return { success: false, error: 'Invalid email or password' }
  }

  // Update last login
  user.lastLogin = Date.now()
  const users = loadUsers()
  const index = users.findIndex(u => u.id === user.id)
  if (index !== -1) {
    users[index] = user
    saveUsers(users)
  }

  // Generate token
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' })

  return {
    success: true,
    token,
    user: {
      id: user.id,
      username: user.username,
      avatarId: user.avatarId,
      level: user.level,
    },
  }
}

// Verify token
export function verifyToken(token: string): { userId: string } | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string }
    return decoded
  } catch {
    return null
  }
}

// Update user avatar
export function updateUserAvatar(userId: string, avatarId: string): boolean {
  const users = loadUsers()
  const index = users.findIndex(u => u.id === userId)
  if (index === -1) return false

  users[index].avatarId = avatarId
  saveUsers(users)
  return true
}

// Add XP to user
export function addUserXP(userId: string, xp: number): { level: number; xp: number; leveledUp: boolean } | null {
  const users = loadUsers()
  const index = users.findIndex(u => u.id === userId)
  if (index === -1) return null

  const user = users[index]
  const oldLevel = user.level
  user.xp += xp

  // Level up formula: XP needed = level * 100
  while (user.xp >= user.level * 100) {
    user.xp -= user.level * 100
    user.level++
  }

  saveUsers(users)
  return { level: user.level, xp: user.xp, leveledUp: user.level > oldLevel }
}

// Get public user info
export function getPublicUser(userId: string): PublicUser | null {
  const user = findUserById(userId)
  if (!user) return null

  return {
    id: user.id,
    username: user.username,
    avatarId: user.avatarId,
    level: user.level,
  }
}

// Alias for findUserById
export const getUserById = findUserById
