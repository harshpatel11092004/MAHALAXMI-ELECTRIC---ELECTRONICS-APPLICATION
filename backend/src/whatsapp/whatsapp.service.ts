import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappStatus } from '@prisma/client';

export interface WhatsAppSendResult {
  success: boolean;
  message: string;
  whatsappStatus: WhatsappStatus;
}

interface TemplateParams {
  cleanDigits: string;
  phoneWithCountry: string;
  customerName: string;
  invoiceNo: string;
  total: string;
  date: string;
  pdfUrl: string;
}

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Check whether WhatsApp integration is enabled via environment.
   */
  isEnabled(): boolean {
    const val = this.configService.get<string>('WHATSAPP_ENABLED');
    return val === 'true' || val === '1';
  }

  /**
   * End-to-end delivery of invoice via WhatsApp Business API provider.
   * Fire-and-forget safe — never throws unhandled errors.
   */
  async sendInvoiceMessage(
    invoiceId: string,
    options?: { force?: boolean },
  ): Promise<WhatsAppSendResult> {
    try {
      // 1. Fetch invoice and customer opt-in status
      const invoice = await this.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              whatsappOptIn: true,
            },
          },
        },
      });

      if (!invoice) {
        this.logger.warn(`[WhatsApp] Invoice ${invoiceId} not found`);
        return {
          success: false,
          message: `Invoice ${invoiceId} not found`,
          whatsappStatus: WhatsappStatus.NOT_SENT,
        };
      }

      // Guard: already sent unless forced
      if (invoice.whatsappStatus === WhatsappStatus.SENT && !options?.force) {
        return {
          success: true,
          message: `Invoice ${invoice.invoiceNo} has already been sent to WhatsApp`,
          whatsappStatus: WhatsappStatus.SENT,
        };
      }

      // 2. Guard: Missing phone number → mark FAILED
      const rawPhone = invoice.customerPhone || invoice.customer?.phone;
      if (!rawPhone || !rawPhone.trim()) {
        await this.prisma.invoice.update({
          where: { id: invoiceId },
          data: { whatsappStatus: WhatsappStatus.FAILED },
        });
        this.logger.warn(
          `[WhatsApp] Invoice ${invoice.invoiceNo} marked FAILED: missing phone number`,
        );
        return {
          success: false,
          message: 'Invoice does not have a customer phone number',
          whatsappStatus: WhatsappStatus.FAILED,
        };
      }

      // 3. Guard: Customer registered & opted out → skip (respect opt-out unless forced)
      if (
        invoice.customer &&
        invoice.customer.whatsappOptIn === false &&
        !options?.force
      ) {
        this.logger.log(
          `[WhatsApp] Skipped: customer ${invoice.customer.name} (${invoice.customer.phone}) has opted out.`,
        );
        return {
          success: false,
          message: 'Customer has opted out of WhatsApp notifications',
          whatsappStatus: invoice.whatsappStatus,
        };
      }

      // 4. Guard: Feature flag disabled → dry-run mode (status remains untouched e.g. NOT_SENT)
      if (!this.isEnabled()) {
        this.logger.log(
          `[WhatsApp Dry-Run] WHATSAPP_ENABLED=false. Skipping provider HTTP call for ${invoice.invoiceNo} → ${rawPhone}`,
        );
        return {
          success: true,
          message: `WhatsApp dry-run mode (disabled): simulated send for ${invoice.invoiceNo}`,
          whatsappStatus: invoice.whatsappStatus,
        };
      }

      // 5. Transition to PENDING before sending HTTP request
      await this.prisma.invoice.update({
        where: { id: invoiceId },
        data: { whatsappStatus: WhatsappStatus.PENDING },
      });

      // 6. Format params & PDF link
      const cleanDigits = rawPhone.replace(/\D/g, '');
      const phoneWithCountry =
        cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
      const customerName =
        invoice.customerName || invoice.customer?.name || 'Valued Customer';
      const formattedTotal = Number(invoice.total).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      const invoiceDateStr = new Date(invoice.date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      const serverPort = this.configService.get<string>('PORT') || '3001';
      const appBaseUrl =
        this.configService.get<string>('API_BASE_URL') ||
        this.configService.get<string>('FRONTEND_URL') ||
        `http://localhost:${serverPort}`;
      const pdfUrl = `${appBaseUrl}/billing/${invoice.id}/pdf`;

      const params: TemplateParams = {
        cleanDigits,
        phoneWithCountry,
        customerName,
        invoiceNo: invoice.invoiceNo,
        total: formattedTotal,
        date: invoiceDateStr,
        pdfUrl,
      };

      // 7. Make HTTP call to configured WhatsApp provider
      const provider = (
        this.configService.get<string>('WHATSAPP_PROVIDER') || 'interakt'
      ).toLowerCase();

      await this.dispatchProviderMessage(provider, params);

      // 8. Success: Update status to SENT
      await this.prisma.invoice.update({
        where: { id: invoiceId },
        data: { whatsappStatus: WhatsappStatus.SENT },
      });

      this.logger.log(
        `[WhatsApp] Invoice ${invoice.invoiceNo} successfully sent via ${provider} to ${phoneWithCountry}`,
      );

      return {
        success: true,
        message: `WhatsApp invoice sent successfully to ${phoneWithCountry}`,
        whatsappStatus: WhatsappStatus.SENT,
      };
    } catch (error: any) {
      // 9. Failure: Update status to FAILED and log error (never throws)
      this.logger.error(
        `[WhatsApp] Delivery failed for invoice ${invoiceId}: ${error?.message || error}`,
        error?.stack,
      );

      try {
        await this.prisma.invoice.update({
          where: { id: invoiceId },
          data: { whatsappStatus: WhatsappStatus.FAILED },
        });
      } catch (dbErr: any) {
        this.logger.error(
          `[WhatsApp] Failed to mark invoice ${invoiceId} as FAILED: ${dbErr?.message}`,
        );
      }

      return {
        success: false,
        message: `WhatsApp delivery failed: ${error?.message || 'Provider API error'}`,
        whatsappStatus: WhatsappStatus.FAILED,
      };
    }
  }

  /**
   * Provider HTTP dispatch logic based on WHATSAPP_PROVIDER env var.
   */
  private async dispatchProviderMessage(
    provider: string,
    params: TemplateParams,
  ): Promise<void> {
    const apiKey = this.configService.get<string>('WHATSAPP_API_KEY') || '';
    const templateName =
      this.configService.get<string>('WHATSAPP_TEMPLATE_NAME') ||
      'invoice_delivery';

    switch (provider) {
      case 'wati':
        await this.sendViaWati(apiKey, templateName, params);
        break;
      case 'twilio':
        await this.sendViaTwilio(apiKey, templateName, params);
        break;
      case 'meta':
        await this.sendViaMeta(apiKey, templateName, params);
        break;
      case 'interakt':
      default:
        await this.sendViaInterakt(apiKey, templateName, params);
        break;
    }
  }

  /**
   * Interakt WhatsApp API
   */
  private async sendViaInterakt(
    apiKey: string,
    templateName: string,
    p: TemplateParams,
  ): Promise<void> {
    const baseUrl =
      this.configService.get<string>('WHATSAPP_BASE_URL') ||
      'https://api.interakt.ai/v1/public';
    const url = `${baseUrl.replace(/\/+$/, '')}/message/`;

    const raw10 =
      p.cleanDigits.length === 10
        ? p.cleanDigits
        : p.cleanDigits.slice(-10);

    const payload = {
      countryCode: '+91',
      phoneNumber: raw10,
      fullPhoneNumber: p.phoneWithCountry,
      type: 'Template',
      template: {
        name: templateName,
        languageCode: 'en',
        headerValues: [p.pdfUrl],
        bodyValues: [
          'Mahalaxmi Electric & Electronics',
          p.customerName,
          p.invoiceNo,
          p.total,
          p.date,
        ],
      },
    };

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: apiKey.startsWith('Basic ') ? apiKey : `Basic ${apiKey}`,
      'x-api-key': apiKey,
    };

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Interakt API error (${res.status}): ${errBody}`);
    }
  }

  /**
   * WATI WhatsApp API
   */
  private async sendViaWati(
    apiKey: string,
    templateName: string,
    p: TemplateParams,
  ): Promise<void> {
    const baseUrl =
      this.configService.get<string>('WHATSAPP_BASE_URL') ||
      'https://live-mt-server.wati.io';
    const url = `${baseUrl.replace(/\/+$/, '')}/api/v1/sendTemplateMessage?whatsappNumber=${p.phoneWithCountry}`;

    const payload = {
      template_name: templateName,
      broadcast_name: `invoice_${p.invoiceNo.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
      parameters: [
        { name: 'shopName', value: 'Mahalaxmi Electric & Electronics' },
        { name: 'name', value: p.customerName },
        { name: 'invoiceNo', value: p.invoiceNo },
        { name: 'total', value: p.total },
        { name: 'date', value: p.date },
        { name: 'pdfUrl', value: p.pdfUrl },
      ],
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: apiKey.startsWith('Bearer ')
          ? apiKey
          : `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`WATI API error (${res.status}): ${errBody}`);
    }
  }

  /**
   * Twilio Programmable Messaging API
   */
  private async sendViaTwilio(
    apiKey: string,
    templateName: string,
    p: TemplateParams,
  ): Promise<void> {
    const from = this.configService.get<string>('WHATSAPP_FROM');
    if (!from) {
      throw new Error('WHATSAPP_FROM is required for Twilio');
    }

    // apiKey can be "ACCOUNT_SID:AUTH_TOKEN"
    const [accountSid, authToken] = apiKey.includes(':')
      ? apiKey.split(':')
      : [this.configService.get<string>('TWILIO_ACCOUNT_SID') || '', apiKey];

    if (!accountSid || !authToken) {
      throw new Error(
        'Twilio Account SID and Auth Token required in WHATSAPP_API_KEY (SID:TOKEN)',
      );
    }

    const baseUrl =
      this.configService.get<string>('WHATSAPP_BASE_URL') ||
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

    const authHeader = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`;

    const bodyParams = new URLSearchParams();
    const formattedFrom = from.startsWith('whatsapp:')
      ? from
      : `whatsapp:${from}`;
    const formattedTo = p.phoneWithCountry.startsWith('+')
      ? `whatsapp:${p.phoneWithCountry}`
      : `whatsapp:+${p.phoneWithCountry}`;

    bodyParams.append('From', formattedFrom);
    bodyParams.append('To', formattedTo);
    bodyParams.append(
      'Body',
      `Dear ${p.customerName}, your invoice ${p.invoiceNo} from Mahalaxmi Electric & Electronics for ₹${p.total} is attached: ${p.pdfUrl}`,
    );
    bodyParams.append('MediaUrl', p.pdfUrl);

    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: authHeader,
      },
      body: bodyParams.toString(),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Twilio API error (${res.status}): ${errBody}`);
    }
  }

  /**
   * Meta WhatsApp Business Cloud API
   */
  private async sendViaMeta(
    apiKey: string,
    templateName: string,
    p: TemplateParams,
  ): Promise<void> {
    const phoneNumberId = this.configService.get<string>(
      'WHATSAPP_PHONE_NUMBER_ID',
    );
    if (!phoneNumberId) {
      throw new Error(
        'WHATSAPP_PHONE_NUMBER_ID is required for Meta Cloud API',
      );
    }

    const baseUrl =
      this.configService.get<string>('WHATSAPP_BASE_URL') ||
      'https://graph.facebook.com/v19.0';
    const url = `${baseUrl.replace(/\/+$/, '')}/${phoneNumberId}/messages`;

    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: p.phoneWithCountry,
      type: 'template',
      template: {
        name: templateName,
        language: { code: 'en' },
        components: [
          {
            type: 'header',
            parameters: [
              {
                type: 'document',
                document: {
                  link: p.pdfUrl,
                  filename: `Invoice_${p.invoiceNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
                },
              },
            ],
          },
          {
            type: 'body',
            parameters: [
              { type: 'text', text: p.customerName },
              { type: 'text', text: p.invoiceNo },
              { type: 'text', text: p.total },
              { type: 'text', text: p.date },
            ],
          },
        ],
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: apiKey.startsWith('Bearer ')
          ? apiKey
          : `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Meta Cloud API error (${res.status}): ${errBody}`);
    }
  }
}

