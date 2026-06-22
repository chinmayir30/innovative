/**
 * Routes Integration Tests
 * Tests for PATCH endpoints and PUT backward compatibility
 * These tests verify that routes accept PATCH and PUT methods
 */

const express = require('express');

// Simple route verification tests that don't need MongoDB
describe('Route Method Verification', () => {

    describe('Blog Routes - Method Registration', () => {
        // Import the actual routes to verify they're registered correctly
        let blogRoutes;

        beforeAll(() => {
            // Mock mongoose model to prevent DB connection
            jest.mock('../models/Blog', () => ({
                findById: jest.fn().mockResolvedValue(null),
                findByIdAndUpdate: jest.fn().mockResolvedValue(null)
            }));

            blogRoutes = require('../routes/blogRoutes');
        });

        it('should have PATCH route registered for /:id', () => {
            const routes = blogRoutes.stack.filter(r => r.route);
            const patchRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.patch
            );
            expect(patchRoute).toBeDefined();
            expect(patchRoute.route.methods.patch).toBe(true);
        });

        it('should have PUT route registered for /:id (backward compatibility)', () => {
            const routes = blogRoutes.stack.filter(r => r.route);
            const putRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.put
            );
            expect(putRoute).toBeDefined();
            expect(putRoute.route.methods.put).toBe(true);
        });
    });

    describe('Event Routes - Method Registration', () => {
        let eventRoutes;

        beforeAll(() => {
            jest.mock('../models/Event', () => ({
                findById: jest.fn().mockResolvedValue(null)
            }));

            eventRoutes = require('../routes/eventRoutes');
        });

        it('should have PATCH route registered for /:id', () => {
            const routes = eventRoutes.stack.filter(r => r.route);
            const patchRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.patch
            );
            expect(patchRoute).toBeDefined();
        });

        it('should have PUT route registered for /:id (backward compatibility)', () => {
            const routes = eventRoutes.stack.filter(r => r.route);
            const putRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.put
            );
            expect(putRoute).toBeDefined();
        });
    });

    describe('Newsletter Routes - Method Registration', () => {
        let newsletterRoutes;

        beforeAll(() => {
            jest.mock('../models/Newsletter', () => ({
                findById: jest.fn().mockResolvedValue(null)
            }));

            newsletterRoutes = require('../routes/newsletterRoutes');
        });

        it('should have PATCH route registered for /:id', () => {
            const routes = newsletterRoutes.stack.filter(r => r.route);
            const patchRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.patch
            );
            expect(patchRoute).toBeDefined();
        });

        it('should have PUT route registered for /:id (backward compatibility)', () => {
            const routes = newsletterRoutes.stack.filter(r => r.route);
            const putRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.put
            );
            expect(putRoute).toBeDefined();
        });
    });

    describe('Testimonial Routes - Method Registration', () => {
        let testimonialRoutes;

        beforeAll(() => {
            jest.mock('../models/Testimonial', () => ({
                findByIdAndUpdate: jest.fn().mockResolvedValue(null)
            }));

            testimonialRoutes = require('../routes/testimonialRoutes');
        });

        it('should have PATCH route registered for /:id', () => {
            const routes = testimonialRoutes.stack.filter(r => r.route);
            const patchRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.patch
            );
            expect(patchRoute).toBeDefined();
        });

        it('should have PUT route registered for /:id (backward compatibility)', () => {
            const routes = testimonialRoutes.stack.filter(r => r.route);
            const putRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.put
            );
            expect(putRoute).toBeDefined();
        });
    });

    describe('Unified Products Routes - Method Registration', () => {
        let productRoutes;

        beforeAll(() => {
            jest.mock('../models/UnifiedProduct', () => ({
                findOne: jest.fn().mockResolvedValue(null),
                find: jest.fn().mockResolvedValue([])
            }));

            productRoutes = require('../routes/unifiedProductRoutes');
        });

        it('should have PATCH route registered for /:id', () => {
            const routes = productRoutes.stack.filter(r => r.route);
            const patchRoute = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.patch
            );
            expect(patchRoute).toBeDefined();
        });

        it('should have PATCH route registered for / (update by name)', () => {
            const routes = productRoutes.stack.filter(r => r.route);
            const patchRoute = routes.find(r =>
                r.route.path === '/' && r.route.methods.patch
            );
            expect(patchRoute).toBeDefined();
        });

        it('should have PUT routes registered for backward compatibility', () => {
            const routes = productRoutes.stack.filter(r => r.route);
            const putRouteId = routes.find(r =>
                r.route.path === '/:id' && r.route.methods.put
            );
            const putRouteRoot = routes.find(r =>
                r.route.path === '/' && r.route.methods.put
            );
            expect(putRouteId).toBeDefined();
            expect(putRouteRoot).toBeDefined();
        });
    });
});
