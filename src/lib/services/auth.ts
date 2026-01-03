import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { connectToMongoDB, User, Organization } from '@/lib/db/mongodb';
import { config } from '@/lib/config';
import type { UserRole } from '@/types';

const secret = new TextEncoder().encode(config.auth.jwtSecret);

export interface TokenPayload {
  userId: string;
  email: string;
  orgId: string;
  role: UserRole;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function generateToken(payload: TokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(config.auth.jwtExpiresIn)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}

export async function registerUser(
  email: string,
  password: string,
  name: string,
  orgName?: string
): Promise<{ user: { id: string; email: string; name: string }; token: string }> {
  await connectToMongoDB();

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new Error('User already exists');
  }

  let org;
  if (orgName) {
    const slug = orgName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    org = await Organization.create({
      name: orgName,
      slug,
      settings: {
        allowedSources: ['pdf', 'markdown', 'txt', 'slack_thread', 'github_pr'],
        embeddingModel: 'text-embedding-3-small',
        llmModel: 'gpt-4-turbo-preview',
        maxDocuments: 10000,
        retentionDays: 365,
      },
    });
  } else {
    org = await Organization.findOne();
    if (!org) {
      org = await Organization.create({
        name: 'Default Organization',
        slug: 'default',
        settings: {
          allowedSources: ['pdf', 'markdown', 'txt', 'slack_thread', 'github_pr'],
          embeddingModel: 'text-embedding-3-small',
          llmModel: 'gpt-4-turbo-preview',
          maxDocuments: 10000,
          retentionDays: 365,
        },
      });
    }
  }

  const passwordHash = await hashPassword(password);
  const user = await User.create({
    email,
    name,
    passwordHash,
    orgId: org._id,
    role: orgName ? 'owner' : 'member',
  });

  const token = await generateToken({
    userId: user._id.toString(),
    email: user.email,
    orgId: org._id.toString(),
    role: user.role,
  });

  return {
    user: {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
    },
    token,
  };
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ user: { id: string; email: string; name: string; orgId: string; role: UserRole }; token: string }> {
  await connectToMongoDB();

  const user = await User.findOne({ email });
  if (!user) {
    throw new Error('Invalid credentials');
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    throw new Error('Invalid credentials');
  }

  const token = await generateToken({
    userId: user._id.toString(),
    email: user.email,
    orgId: user.orgId.toString(),
    role: user.role,
  });

  return {
    user: {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      orgId: user.orgId.toString(),
      role: user.role,
    },
    token,
  };
}

export async function getUserFromToken(token: string): Promise<{
  id: string;
  email: string;
  name: string;
  orgId: string;
  role: UserRole;
} | null> {
  const payload = await verifyToken(token);
  if (!payload) return null;

  await connectToMongoDB();
  const user = await User.findById(payload.userId);
  if (!user) return null;

  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    orgId: user.orgId.toString(),
    role: user.role,
  };
}

export function canAccessDocument(userRole: UserRole): boolean {
  return ['owner', 'admin', 'member', 'viewer'].includes(userRole);
}

export function canUploadDocument(userRole: UserRole): boolean {
  return ['owner', 'admin', 'member'].includes(userRole);
}

export function canDeleteDocument(userRole: UserRole): boolean {
  return ['owner', 'admin'].includes(userRole);
}

export function canManageUsers(userRole: UserRole): boolean {
  return ['owner', 'admin'].includes(userRole);
}

export function canManageOrg(userRole: UserRole): boolean {
  return userRole === 'owner';
}
