import type { Request } from 'express';
import { AuditLog } from '../models/index.js';

export async function recordAuditLog(params: {
  req?: Request;
  actorId?: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary: string;
  beforeSnapshot?: unknown;
  afterSnapshot?: unknown;
}): Promise<void> {
  await AuditLog.create({
    actorId: params.actorId ?? params.req?.user?.userId,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    summary: params.summary,
    beforeSnapshot: params.beforeSnapshot,
    afterSnapshot: params.afterSnapshot,
    ipAddress: params.req?.ip,
    userAgent: params.req?.headers['user-agent'],
  });
}
