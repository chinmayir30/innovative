const express = require('express');
const router = express.Router();
const Newsletter = require('../models/Newsletter');
const upload = require('../middleware/uploadMiddleware');

// Helper function to replace relative image paths with absolute paths
const makeImagePathsAbsolute = (htmlContent) => {
	// In a real-world scenario, this should come from a config file or environment variable
	const baseUrl = process.env.APP_URL || 'http://localhost:5000';
	// This regex finds src attributes in img tags that start with a "/"
	return htmlContent.replace(/<img src="\/([^"]+)"/g, `<img src="${baseUrl}/$1"`);
};

const { auth } = require('../middleware/auth');

// List newsletters
router.get('/', async (req, res) => {
	try {
		const newsletters = await Newsletter.find()
			.sort({ createdAt: -1 })
			.populate('sentBy', 'name email');
		res.json({ success: true, data: newsletters });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
});

// Get a single newsletter
router.get('/:id', async (req, res) => {
	try {
		const newsletter = await Newsletter.findById(req.params.id)
			.populate('sentBy', 'name email');
		if (!newsletter) {
			return res.status(404).json({ success: false, message: 'Newsletter not found' });
		}
		res.status(200).json({ success: true, data: newsletter });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
});

// Create newsletter (force all-subscribers audience)
router.post('/', auth, upload.single('featuredImage'), async (req, res) => {
	try {
		// Construct the image URL from the uploaded file
		let imageUrl = '';
		if (req.file) {
			imageUrl = `/public/uploads/images/${req.file.filename}`;
		}

		const payload = {
			subject: req.body.subject,
			htmlBody: req.body.htmlBody,
			status: req.body.status || 'draft',
			audience: 'all-subscribers',
			recipients: [],
			sentBy: (req.user && req.user.id) ? req.user.id : null,
			featuredImage: imageUrl
		};
		const newsletter = new Newsletter(payload);
		await newsletter.save();

		// If published, send to all active subscribers
		if (newsletter.status === 'published') {
			const Subscriber = require('../models/Subscriber');
			const emailService = require('../services/emailService');
			const subscribers = await Subscriber.find({ isActive: true });
			const recipients = subscribers.map(sub => ({ email: sub.email, unsubscribeToken: sub.unsubscribeToken }));
			const absoluteHtmlBody = makeImagePathsAbsolute(newsletter.htmlBody);
			await emailService.sendBulkEmails(recipients, newsletter.subject, absoluteHtmlBody);
		}

		res.status(201).json({ success: true, data: newsletter });
	} catch (error) {
		res.status(400).json({ success: false, message: error.message });
	}
});

// Update newsletter (partial update, ignore audience/recipients)
// @route PATCH /api/newsletters/:id
router.patch('/:id', auth, upload.single('featuredImage'), async (req, res) => {
	try {
		const newsletter = await Newsletter.findById(req.params.id);
		if (!newsletter) {
			return res.status(404).json({ success: false, message: 'Newsletter not found' });
		}

		newsletter.subject = req.body.subject ?? newsletter.subject;
		newsletter.htmlBody = req.body.htmlBody ?? newsletter.htmlBody;
		newsletter.status = req.body.status ?? newsletter.status;
		newsletter.audience = 'all-subscribers';
		newsletter.recipients = [];

		// Update image URL if a new file was uploaded
		if (req.file) {
			newsletter.featuredImage = `/public/uploads/images/${req.file.filename}`;
		}

		await newsletter.save();

		// If status was changed to 'published', send to all active subscribers
		if (req.body.status === 'published') {
			const Subscriber = require('../models/Subscriber');
			const emailService = require('../services/emailService');
			const subscribers = await Subscriber.find({ isActive: true });
			if (subscribers.length > 0) {
				const recipients = subscribers.map(sub => ({ email: sub.email, unsubscribeToken: sub.unsubscribeToken }));
				const absoluteHtmlBody = makeImagePathsAbsolute(newsletter.htmlBody);
				await emailService.sendBulkEmails(recipients, newsletter.subject, absoluteHtmlBody);
			}
		}

		res.json({ success: true, data: newsletter });
	} catch (error) {
		res.status(400).json({ success: false, message: error.message });
	}
});

// Backward compatibility: PUT forwards to PATCH handler
// @deprecated Use PATCH instead
router.put('/:id', auth, upload.single('featuredImage'), async (req, res) => {
	try {
		const newsletter = await Newsletter.findById(req.params.id);
		if (!newsletter) {
			return res.status(404).json({ success: false, message: 'Newsletter not found' });
		}

		newsletter.subject = req.body.subject ?? newsletter.subject;
		newsletter.htmlBody = req.body.htmlBody ?? newsletter.htmlBody;
		newsletter.status = req.body.status ?? newsletter.status;
		newsletter.audience = 'all-subscribers';
		newsletter.recipients = [];

		if (req.file) {
			newsletter.featuredImage = `/public/uploads/images/${req.file.filename}`;
		}

		await newsletter.save();

		if (req.body.status === 'published') {
			const Subscriber = require('../models/Subscriber');
			const emailService = require('../services/emailService');
			const subscribers = await Subscriber.find({ isActive: true });
			if (subscribers.length > 0) {
				const recipients = subscribers.map(sub => ({ email: sub.email, unsubscribeToken: sub.unsubscribeToken }));
				const absoluteHtmlBody = makeImagePathsAbsolute(newsletter.htmlBody);
				await emailService.sendBulkEmails(recipients, newsletter.subject, absoluteHtmlBody);
			}
		}

		res.json({ success: true, data: newsletter });
	} catch (error) {
		res.status(400).json({ success: false, message: error.message });
	}
});

// Delete newsletter
router.delete('/:id', auth, async (req, res) => {
	try {
		const newsletter = await Newsletter.findById(req.params.id);
		if (!newsletter) {
			return res.status(404).json({ success: false, message: 'Newsletter not found' });
		}
		await newsletter.deleteOne();
		res.json({ success: true, message: 'Newsletter deleted successfully' });
	} catch (error) {
		res.status(500).json({ success: false, message: error.message });
	}
});

// Send newsletter to all active subscribers
router.post('/:id/send', auth, async (req, res) => {
	try {
		const newsletter = await Newsletter.findById(req.params.id);
		if (!newsletter) {
			return res.status(404).json({ success: false, message: 'Newsletter not found' });
		}

		const Subscriber = require('../models/Subscriber');
		const emailService = require('../services/emailService');

		const recipients = await Subscriber.find({ isActive: true }).select('email unsubscribeToken');
		if (recipients.length === 0) {
			return res.status(400).json({ success: false, message: 'No active subscribers to send to' });
		}
		const absoluteHtmlBody = makeImagePathsAbsolute(newsletter.htmlBody);
		const results = await emailService.sendBulkEmails(recipients, newsletter.subject, absoluteHtmlBody);
		const sent = results.filter(r => r.success).length;
		const failed = results.length - sent;

		newsletter.status = 'published';
		await newsletter.save();

		return res.json({ success: true, message: `Sent to all subscribers. ${sent} succeeded, ${failed} failed.`, data: { sent, failed, total: results.length } });
	} catch (error) {
		console.error('Newsletter send error:', error);
		return res.status(500).json({ success: false, message: 'Failed to send newsletter' });
	}
});

module.exports = router;
