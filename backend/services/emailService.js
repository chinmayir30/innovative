const nodemailer = require('nodemailer');
require('dotenv').config();

// Create reusable transporter object using the default SMTP transport
const createTransporter = () => {
    const isSecure = process.env.SMTP_SECURE === 'true';
    const port = parseInt(process.env.SMTP_PORT || '465', 10);

    const config = {
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: port,
        secure: isSecure, // true for 465, false for other ports
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
        tls: {
            // do not fail on invalid certs
            rejectUnauthorized: false,
        },
        // Connection timeouts to catch issues faster
        connectionTimeout: 10000,
        greetingTimeout: 5000,
        socketTimeout: 10000
    };

    return nodemailer.createTransport(config);
};

const emailService = {
    /**
     * Check if the service is fully configured
     */
    getStatus: () => ({
        configured: !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
        service: 'Gmail SMTP',
        settings: {
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT,
            user: process.env.SMTP_USER ? '***' : 'missing'
        }
    }),

    /**
     * Verify SMTP connection
     */
    verifyConnection: async () => {
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            return { status: 'unconfigured', message: 'SMTP credentials are missing.' };
        }

        try {
            const transporter = createTransporter();
            await transporter.verify();
            return { status: 'connected', message: 'Ready to send emails via Gmail SMTP.' };
        } catch (error) {
            console.error('SMTP Verify Error:', error);
            return { status: 'error', message: error.message };
        }
    },

    /**
     * Send a single email
     */
    sendEmail: async (to, subject, htmlBody, { imageData, unsubscribeToken, attachments = [] } = {}) => {
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            console.error('❌ SMTP credentials missing. Cannot send email.');
            return { success: false, message: 'Email service not configured.' };
        }

        let finalHtml = htmlBody || '';
        const mailAttachments = [...(attachments || [])];

        // Handle embedded image for logo/banner
        if (imageData && imageData.content) {
            mailAttachments.push({
                filename: imageData.filename || 'image.png',
                content: Buffer.from(imageData.content, 'base64'),
                cid: imageData.cid || 'embedded-logo'
            });
        }

        // Append Unsubscribe Link
        if (unsubscribeToken) {
            const baseUrl = process.env.BASE_URL || 'http://localhost:5000';
            const unsubscribeUrl = `${baseUrl}/api/newsletter/unsubscribe/${unsubscribeToken}`;
            finalHtml += `
        <br><hr>
        <p style="font-size: 12px; color: #888;">
          To unsubscribe from future emails, <a href="${unsubscribeUrl}">click here</a>.
        </p>`;
        }

        try {
            const transporter = createTransporter();

            const mailOptions = {
                from: process.env.SMTP_FROM || `"Innovate Electronics" <${process.env.SMTP_USER}>`,
                to: to,
                subject: subject,
                html: finalHtml,
                attachments: mailAttachments
            };

            const info = await transporter.sendMail(mailOptions);
            console.log(`✅ Email sent to ${to}: ${info.messageId}`);

            return {
                success: true,
                messageId: info.messageId,
                email: to,
                timestamp: new Date().toISOString(),
            };
        } catch (error) {
            console.error(`❌ Error sending email to ${to}:`, error.message);
            // Return specific error structure
            return {
                success: false,
                email: to,
                error: error.message,
            };
        }
    },

    /**
     * Send emails in batches (Bulk)
     */
    sendBulkEmails: async (recipients, subject, htmlBody, { imageData, attachments = [], batchSize = 5 } = {}) => {
        const results = [];

        // Process in batches
        for (let i = 0; i < recipients.length; i += batchSize) {
            const batch = recipients.slice(i, i + batchSize);
            console.log(`Sending batch ${Math.floor(i / batchSize) + 1} of ${Math.ceil(recipients.length / batchSize)}...`);

            const batchPromises = batch.map(recipient =>
                emailService.sendEmail(recipient.email, subject, htmlBody, {
                    imageData,
                    unsubscribeToken: recipient.unsubscribeToken,
                    attachments
                })
            );

            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults);

            // Wait 1 second between batches to avoid spam limits
            if (i + batchSize < recipients.length) {
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        return results;
    }
};

module.exports = emailService;
