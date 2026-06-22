function setupHeaderMenu() {
    const menuButton = document.getElementById('menuButton');
    const closeMenuButton = document.getElementById('closeMenuButton');
    const sideMenu = document.getElementById('sideMenu');
    const overlay = document.getElementById('overlay');
    const whatsappButton = document.getElementById('whatsapp-btn'); // WhatsApp button

    // Apply transition style to WhatsApp button
    if (whatsappButton) {
        whatsappButton.style.transition = 'transform 0.3s ease-in-out';
    }

    // Open menu function
    function openMenu() {
        if (!sideMenu) return;
        sideMenu.classList.add('open');
        if (overlay) overlay.classList.add('active');
        document.body.style.overflow = 'hidden'; // Prevent scrolling of main content
        if (whatsappButton) whatsappButton.style.transform = 'translateX(320px)'; // Slide WhatsApp icon
        // accessibility
        if (menuButton) menuButton.setAttribute('aria-expanded', 'true');
        sideMenu.setAttribute('aria-hidden', 'false');
    }

    // Close menu function
    function closeMenu() {
        if (!sideMenu) return;
        sideMenu.classList.remove('open');
        if (overlay) overlay.classList.remove('active');
        document.body.style.overflow = ''; // Restore scrolling
        if (whatsappButton) whatsappButton.style.transform = 'translateX(0)'; // Reset WhatsApp icon position
        // accessibility
        if (menuButton) menuButton.setAttribute('aria-expanded', 'false');
        sideMenu.setAttribute('aria-hidden', 'true');
    }

    // Make the menu button toggle the side menu for better mobile UX
    if (menuButton) menuButton.addEventListener('click', function () {
        if (sideMenu.classList.contains('open')) closeMenu();
        else openMenu();
    });
    if (closeMenuButton) closeMenuButton.addEventListener('click', closeMenu);
    if (overlay) overlay.addEventListener('click', closeMenu);

    // Close menu on window resize if it's open (optional)
    window.addEventListener('resize', function () {
        if (window.innerWidth > 1024 && sideMenu.classList.contains('open')) {
            closeMenu();
        }
    });

    // Close menu when clicking menu items (optional - for better mobile experience)
    const menuLinks = document.querySelectorAll('.side-menu-nav a');
    menuLinks.forEach(link => {
        link.addEventListener('click', closeMenu);
    });

    // Glass overlay effect on scroll
    const header = document.querySelector('header');
    function handleScroll() {
        if (window.scrollY > 10) {
            header.classList.add('glass-effect');
        } else {
            header.classList.remove('glass-effect');
        }
    }
    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Initial check
}

// No code runs here directly; call setupHeaderMenu after header is loaded.
setupHeaderMenu();

// Close menu with ESC key when open for accessibility
document.addEventListener('keydown', function (e) {
    const sideMenu = document.getElementById('sideMenu');
    const menuButton = document.getElementById('menuButton');
    if (!sideMenu) return;
    if (e.key === 'Escape' && sideMenu.classList.contains('open')) {
        sideMenu.classList.remove('open');
        const overlay = document.getElementById('overlay');
        if (overlay) overlay.classList.remove('active');
        if (menuButton) menuButton.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
    }
});