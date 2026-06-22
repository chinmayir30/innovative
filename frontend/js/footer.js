// Footer functionality
(function() {
    // Wait for DOM to be ready
    // If served on port 5000, add a body class so CSS theme can be applied
    try {
        if (window && window.location && window.location.port === '5000') {
            document.documentElement.classList.add('port-5000');
        }
    } catch (e) {
        // ignore in non-browser contexts
    }

    function init() {
        const newsletterForm = document.querySelector('.footer-col .newsletter-form');
        const customAlert = document.getElementById('custom-alert');

        function showAlert(message, isSuccess) {
            if (!customAlert) return;
            customAlert.textContent = message;
            customAlert.classList.add(isSuccess ? 'success' : 'error');
            customAlert.style.display = 'block';

            setTimeout(() => {
                customAlert.style.display = 'none';
                customAlert.classList.remove('success', 'error');
            }, 5000); // Hide after 5 seconds
        }

        if (!newsletterForm) return;
    newsletterForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const emailInput = e.target.querySelector('input[type="email"]');
        const submitButton = e.target.querySelector('button[type="submit"]');
        
        if (!emailInput || !emailInput.value) {
            showAlert('Please enter your email address', false);
            return;
        }

        // Disable form while submitting
        emailInput.disabled = true;
        submitButton.disabled = true;
        const originalButtonText = submitButton.textContent;
        submitButton.textContent = 'Subscribing...';

        // Use getApiUrl helper function for API calls
        try {
            const apiUrl = typeof getApiUrl === 'function' 
                ? getApiUrl('api/newsletter/subscribe')
                : '/api/newsletter/subscribe';
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: emailInput.value,
                    preferences: {
                        categories: ['electronics', 'tech-news'], // Default categories
                        frequency: 'monthly' // Default frequency
                    }
                })
            });

            const result = await response.json();

            if (result.success) {
                showAlert('Successfully subscribed to our newsletter!', true);
                emailInput.value = ''; // Clear the input
            } else {
                showAlert(result.message || 'Subscription failed. Please try again.', false);
            }
        } catch (error) {
            console.error('Subscription error:', error);
            showAlert('An error occurred. Please try again.', false);
        } finally {
            // Re-enable form
            emailInput.disabled = false;
            submitButton.disabled = false;
            submitButton.textContent = originalButtonText;
        }
    });
    }

    // Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
})();
