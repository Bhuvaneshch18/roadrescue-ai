import type { Request, Response, NextFunction } from 'express';
import { supabaseAdmin, supabasePublic } from '../config/supabase.js';

export interface AuthUser {
  id: string;
  email: string;
  role: 'driver' | 'provider' | 'parts_business' | 'admin';
  accessToken: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      requestId?: string;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const client = supabaseAdmin ?? supabasePublic;
    if (!client) {
      res.status(503).json({ error: 'Supabase authentication is not configured', code: 'AUTH_UNAVAILABLE' });
      return;
    }
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired session token', code: 'INVALID_TOKEN' });
      return;
    }
    let role: AuthUser['role'] = 'driver';
    if (supabaseAdmin) {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();
      const candidate = profile?.role;
      if (candidate === 'admin' || candidate === 'provider' || candidate === 'parts_business' || candidate === 'driver') {
        role = candidate;
      }
    }
    req.user = {
      id: data.user.id,
      email: data.user.email ?? '',
      role,
      accessToken: token,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: AuthUser['role'][]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this resource', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}
