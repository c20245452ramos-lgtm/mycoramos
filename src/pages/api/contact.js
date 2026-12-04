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

function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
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
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message).replace(/\r\n|\r|\n/g, "<br>");

    try {
        const { error } = await resend.emails.send({
            from: RESEND_FROM_EMAIL || "Website Contact <onboarding@resend.dev>",
            to: CONTACT_TO_EMAIL,
            replyTo: email,
            subject: `New website contact message from ${name}`,
            text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
            html: `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#1c1917;color:#fff7ed;font-family:Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#1c1917;">
        <tr>
            <td align="center">
                <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border:1px solid #55433a;border-radius:20px;background-color:#29231f;">
                    <tr>
                        <td style="height:5px;border-radius:20px 20px 0 0;background-color:#fdba74;font-size:0;line-height:5px;">&nbsp;</td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <p style="margin:0 0 10px;color:#fdba74;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;">Myco Ramos / Website Contact</p>
                            <h1 style="margin:0 0 24px;color:#fff7ed;font-size:26px;line-height:1.25;">New contact message</h1>
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:20px;">
                                <tr>
                                    <td style="padding:8px 0;color:#fed7aa;font-size:14px;">Name</td>
                                    <td align="right" style="padding:8px 0;color:#fff7ed;font-size:14px;font-weight:bold;">${safeName}</td>
                                </tr>
                                <tr>
                                    <td style="padding:8px 0;color:#fed7aa;font-size:14px;">Email</td>
                                    <td align="right" style="padding:8px 0;font-size:14px;"><a href="mailto:${safeEmail}" style="color:#fdba74;text-decoration:underline;">${safeEmail}</a></td>
                                </tr>
                            </table>
                            <p style="margin:0 0 10px;color:#fed7aa;font-size:14px;font-weight:bold;">Message</p>
                            <div style="padding:18px;border:1px solid #55433a;border-radius:12px;background-color:#1c1917;color:#fff7ed;font-size:15px;line-height:1.6;word-break:break-word;">${safeMessage}</div>
                            <p style="margin:24px 0 0;font-size:14px;"><a href="mailto:${safeEmail}" style="color:#fdba74;font-weight:bold;text-decoration:none;">Reply to ${safeName}</a></p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`,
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
