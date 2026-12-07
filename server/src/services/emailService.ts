import { Resend } from 'resend';
import { env } from '../config/env.js';
import { Notification } from '../models/index.js';
import { logger } from '../utils/logger.js';

export interface SendNotificationEmailInput {
  userId?: string;
  to: string;
  eventType: string;
  subject: string;
  html: string;
  textPreview: string;
  metadata?: Record<string, unknown>;
}

const resendClient =
  env.EMAIL_PROVIDER === 'resend' && env.EMAIL_PROVIDER_API_KEY
    ? new Resend(env.EMAIL_PROVIDER_API_KEY)
    : null;

export async function sendTransactionalEmail(input: SendNotificationEmailInput): Promise<{
  status: 'sent' | 'logged_dev' | 'failed';
  messageId?: string;
}> {
  let deliveryStatus: 'sent' | 'logged_dev' | 'failed' = 'logged_dev';
  let providerMessageId: string | undefined;

  if (resendClient) {
    try {
      const response = await resendClient.emails.send({
        from: env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
      });
      if (response.data?.id) {
        deliveryStatus = 'sent';
        providerMessageId = response.data.id;
      } else {
        deliveryStatus = 'failed';
      }
    } catch (err) {
      deliveryStatus = 'failed';
      logger.error('Failed to dispatch email via Resend', {
        eventType: input.eventType,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  } else {
    logger.info('[DEV EMAIL LOGGER — NOT DELIVERED EXTERNALLY]', {
      to: input.to,
      eventType: input.eventType,
      subject: input.subject,
      preview: input.textPreview,
    });
  }

  await Notification.create({
    userId: input.userId,
    recipientEmail: input.to,
    channel: 'email',
    eventType: input.eventType,
    subject: input.subject,
    bodyPreview: input.textPreview,
    deliveryStatus,
    providerMessageId,
    metadata: input.metadata,
  });

  return { status: deliveryStatus, messageId: providerMessageId };
}
