import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(Flip, ScrollTrigger);

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const scrollProgress = document.querySelector("[data-scroll-progress]");

if (scrollProgress instanceof HTMLElement) {
    let updateScheduled = false;

    function updateScrollProgress() {
        const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = scrollableHeight > 0
            ? Math.min(Math.max(window.scrollY / scrollableHeight, 0), 1)
            : 0;

        scrollProgress.style.transform = `scaleX(${progress})`;
        scrollProgress.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
        updateScheduled = false;
    }

    function scheduleProgressUpdate() {
        if (updateScheduled) return;
        updateScheduled = true;
        window.requestAnimationFrame(updateScrollProgress);
    }

    window.addEventListener("scroll", scheduleProgressUpdate, { passive: true });
    window.addEventListener("resize", scheduleProgressUpdate, { passive: true });
    window.addEventListener("load", scheduleProgressUpdate, { once: true });
    updateScrollProgress();
}

const themeToggle = document.querySelector("[data-theme-toggle]");

if (themeToggle instanceof HTMLButtonElement) {
    const savedTheme = localStorage.getItem("theme");
    const initialTheme = savedTheme === "light" ? "light" : "dark";

    function updateTheme(theme) {
        document.documentElement.dataset.theme = theme;
        themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
        themeToggle.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    }

    updateTheme(initialTheme);

    themeToggle.addEventListener("click", () => {
        const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        localStorage.setItem("theme", nextTheme);
        updateTheme(nextTheme);

        if (!prefersReducedMotion.matches) {
            gsap.to(themeToggle, {
                rotation: "+=360",
                duration: 0.6,
                ease: "power2.inOut",
            });
        }
    });
}

const pageElements = gsap.utils.toArray(
    ".site-header .logo, .site-header nav a, .site-header .header-actions button, .hero > *",
);

if (!prefersReducedMotion.matches && pageElements.length > 0) {
    gsap.from(pageElements, {
        y: 30,
        autoAlpha: 0,
        duration: 0.4,
        stagger: { amount: 1.2, from: "start" },
        ease: "power2.out",
        clearProps: "all",
    });
}

function animateOnScroll(targets, trigger, options = {}) {
    if (prefersReducedMotion.matches || document.querySelectorAll(targets).length === 0) {
        return;
    }

    gsap.from(targets, {
        y: 30,
        autoAlpha: 0,
        duration: 0.55,
        stagger: 0.15,
        ease: "power2.out",
        clearProps: "all",
        scrollTrigger: {
            trigger,
            start: "top 82%",
            toggleActions: "play none none reverse",
        },
        ...options,
    });
}

animateOnScroll("#services > h2", "#services", { stagger: 0 });
animateOnScroll(".service", ".services");
animateOnScroll("#process > h2, .process-step", "#process");
animateOnScroll("#faq > h2, .faq-item", "#faq");
animateOnScroll("#contact > *", "#contact");

document.querySelector("[data-refresh-page]")?.addEventListener("click", () => {
    window.location.reload();
});

const letsTalk = document.querySelector(".hero-cta, #letsTalk");

if (letsTalk instanceof HTMLElement) {
    letsTalk.addEventListener("click", () => {
        if (!prefersReducedMotion.matches) {
            gsap.to(letsTalk, {
                rotation: "+=360",
                duration: 0.8,
                ease: "power2.inOut",
            });
        }
    });
}

const contactMessage = document.getElementById("contactMessage");

if (contactMessage) {
    contactMessage.addEventListener("click", (event) => {
        if (event.target instanceof Element && event.target.closest("a")) {
            return;
        }

        if (prefersReducedMotion.matches) {
            contactMessage.classList.toggle("contact-highlight");
            return;
        }

        const state = Flip.getState(contactMessage);
        contactMessage.classList.toggle("contact-highlight");
        Flip.from(state, {
            duration: 0.6,
            ease: "power2.inOut",
            absolute: true,
        });
    });
}

const contactForm = document.querySelector("[data-contact-form]");

if (contactForm instanceof HTMLFormElement) {
    const submitButton = contactForm.querySelector("[data-contact-submit]");
    const status = contactForm.querySelector("[data-contact-status]");

    contactForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!(submitButton instanceof HTMLButtonElement) || !(status instanceof HTMLElement)) {
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Sending...";
        status.textContent = "";
        status.removeAttribute("data-state");

        try {
            const formData = new FormData(contactForm);
            const response = await fetch(contactForm.action, {
                method: "POST",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name: formData.get("name"),
                    email: formData.get("email"),
                    message: formData.get("message"),
                }),
            });

            const result = await response.json().catch(() => null);

            if (!response.ok || !result?.success) {
                throw new Error(result?.message || "The form could not be sent. Please try again later.");
            }

            window.location.assign("/thanks");
        } catch (error) {
            status.textContent = error instanceof Error
                ? error.message
                : "The form could not be sent. Please try again later.";
            status.dataset.state = "error";
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Submit";
        }
    });
}

const faqSection = document.getElementById("faq");

if (faqSection) {
    const faqItems = Array.from(faqSection.querySelectorAll("details"));
    const faqToggle = faqSection.querySelector("[data-faq-toggle]");

    if (faqToggle instanceof HTMLButtonElement) {
        const updateToggle = () => {
            const allOpen = faqItems.length > 0 && faqItems.every((item) => item.open);

            faqToggle.textContent = allOpen ? "Collapse all" : "Expand all";
            faqToggle.setAttribute("aria-label", allOpen ? "Collapse all questions" : "Expand all questions");
            faqToggle.setAttribute("aria-pressed", String(allOpen));
        };

        faqToggle.addEventListener("click", () => {
            const shouldOpen = !faqItems.every((item) => item.open);

            faqItems.forEach((item) => {
                item.open = shouldOpen;
            });

            updateToggle();
        });

        faqItems.forEach((item) => item.addEventListener("toggle", updateToggle));
        updateToggle();
    }
}

