import ejs from "ejs";
import nodemailer from "nodemailer";
import path from "path";

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      to,
      firstname,
      lastname,
      plotArea,
      amount,
      initialDeposit,
      plotDetails,
      plotSize,
      type = "buy",
    } = body;

    if (!to || !firstname || !lastname || !plotArea || !plotDetails || !amount) {
      return Response.json({ error: "Missing required purchase details" }, { status: 400 });
    }

    const templateName = type === "reserve"
      ? "plot-reserving-details.ejs"
      : "plot-buying-details.ejs";
    const templatePath = path.resolve(process.cwd(), "emails", templateName);
    const html = await ejs.renderFile(templatePath, {
      firstname,
      lastname,
      plotArea,
      amount,
      initialDeposit: initialDeposit || amount,
      plotDetails,
      plotSize: plotSize || "N/A",
    });

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 465),
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Get One Plot" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to,
      subject: type === "reserve" ? "Plot Reservation Details" : "Plot Purchase Details",
      html,
    });

    return Response.json({ success: true });
  } catch (error) {
    console.error("Error sending mobile plot notification:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to send plot details" },
      { status: 500 },
    );
  }
}
