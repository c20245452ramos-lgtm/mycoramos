import { CONTACT_TO_EMAIL, RESEND_API_KEY, RESEND_FROM_EMAIL } from "astro:env/server";
import { Resend } from "resend";

export const prerender = false;

function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

function contactResponse(request, status, body, destination) {
    if (request.headers.get("accept")?.includes("text/html")) {
        return Response.redirect(new URL(destination, request.url), 303);
    }

    return jsonResponse(status, body);
}

function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST({ request }) {
    const contentType = request.headers.get("content-type") ?? "";
    let payload;

    if (contentType.includes("application/json")) {
        try {
            payload = await request.json();
        } catch {
            return contactResponse(request, 400, { success: false, message: "Please submit valid contact details." }, "/error");
        }
    } else if (
        contentType.includes("application/x-www-form-urlencoded")
        || contentType.includes("multipart/form-data")
    ) {
        try {
            const formData = await request.formData();
            payload = {
                name: formData.get("name"),
                email: formData.get("email"),
                message: formData.get("message"),
            };
        } catch {
            return contactResponse(request, 400, { success: false, message: "Please submit valid contact details." }, "/error");
        }
    } else {
        return contactResponse(request, 415, { success: false, message: "This form format is not supported." }, "/error");
    }

    if (!isRecord(payload)) {
        return contactResponse(request, 400, { success: false, message: "Please submit valid contact details." }, "/error");
    }

    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    const email = typeof payload.email === "string" ? payload.email.trim() : "";
    const message = typeof payload.message === "string" ? payload.message.trim() : "";

    if (
        !name
        || name.length > 120
        || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || email.length > 254
        || !message
        || message.length > 5000
    ) {
        return contactResponse(request, 400, { success: false, message: "Please enter a valid name, email, and message." }, "/error");
    }

    if (!RESEND_API_KEY || !CONTACT_TO_EMAIL) {
        console.error("Contact form is missing RESEND_API_KEY or CONTACT_TO_EMAIL.");
        return contactResponse(request, 503, { success: false, message: "The contact form is not configured yet." }, "/error");
    }

    const resend = new Resend(RESEND_API_KEY);

    try {
        const { error } = await resend.emails.send({
            from: RESEND_FROM_EMAIL || "Website Contact <onboarding@resend.dev>",
            to: CONTACT_TO_EMAIL,
            replyTo: email,
            subject: `New website contact message from ${name}`,
            text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
        });

        if (error) {
            console.error("Resend rejected a contact form submission:", error);
            return contactResponse(request, 502, {
                success: false,
                message: "Resend rejected the email. Check that your sender address or domain is verified in Resend.",
            }, "/error");
        }
    } catch (error) {
        console.error("Resend failed to send a contact form submission:", error);
        return contactResponse(request, 502, {
            success: false,
            message: "Could not connect to Resend. Check your API key and server connection.",
        }, "/error");
    }

    return contactResponse(request, 200, {
        success: true,
        message: "Thanks! Your message was sent successfully.",
    }, "/thanks");
}
