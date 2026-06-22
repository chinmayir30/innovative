const express = require('express');
const {
    getTestimonials,
    getTestimonial,
    createTestimonial,
    updateTestimonial,
    deleteTestimonial
} = require('../controllers/testimonialController');

const { auth } = require('../middleware/auth');

const router = express.Router();

router.route('/')
    .get(getTestimonials)
    .post(auth, createTestimonial);

// PATCH for partial updates (primary route)
router.route('/:id')
    .get(getTestimonial)
    .patch(auth, updateTestimonial)
    .delete(auth, deleteTestimonial);

// Backward compatibility: PUT forwards to PATCH handler
// @deprecated Use PATCH instead
router.put('/:id', auth, updateTestimonial);

module.exports = router;