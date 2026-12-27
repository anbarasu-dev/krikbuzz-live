
const nodemailer = require("nodemailer");

const emailUser = process.env.EMAIL_USER;
const emailPass = process.env.EMAIL_PASS;

const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || "gmail",

  auth: {
    user: emailUser,
    pass: emailPass
  },

  pool: true,
  maxConnections: 2,
  maxMessages: 20
});

// Send password reset OTP
const sendOTPEmail = async (email, otp) => {
  try {
    if (!emailUser || !emailPass) {
      throw new Error("Email configuration is missing");
    }

    if (
      typeof email !== "string" ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      throw new Error("Invalid email or OTP");
    }

    const mailOptions = {
      from: `"Krikbuzz Live" <${emailUser}>`,
      to: email,

      subject: "Krikbuzz Live - Password Reset OTP",

      text: `
Krikbuzz Live - Password Reset

Your password reset OTP is: ${otp}

This OTP is valid for 5 minutes.

If you did not request this, please ignore this email.

Krikbuzz Live Security Team
      `,

      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Password Reset</title>
        </head>

        <body style="
          margin: 0;
          padding: 30px 15px;
          background-color: #080f1c;
          font-family: Arial, sans-serif;
        ">

          <div style="
            max-width: 480px;
            margin: auto;
            padding: 30px;
            background-color: #111d30;
            border-radius: 15px;
            color: #ffffff;
          ">

            <h2 style="
              color: #10b981;
              text-align: center;
            ">
              🏏 KRIKBUZZ LIVE
            </h2>

            <h3>Password Reset Request</h3>

            <p style="color: #cbd5e1;">
              We received a request to reset your password.
            </p>

            <p style="color: #cbd5e1;">
              Your verification OTP is:
            </p>

            <div style="
              padding: 20px;
              margin: 20px 0;
              text-align: center;
              background-color: #080f1c;
              border-radius: 10px;
            ">

              <h1 style="
                color: #10b981;
                letter-spacing: 8px;
                margin: 0;
              ">
                ${otp}
              </h1>

            </div>

            <p style="color: #fbbf24;">
              This OTP is valid for 5 minutes.
            </p>

            <p style="color: #94a3b8; font-size: 13px;">
              Never share this OTP with anyone.
            </p>

            <p style="color: #94a3b8; font-size: 13px;">
              If you did not request this password reset,
              please ignore this email.
            </p>

            <hr style="border-color: #334155;" />

            <p style="
              text-align: center;
              color: #64748b;
              font-size: 12px;
            ">
              Krikbuzz Live Security Team
            </p>

          </div>

        </body>
        </html>
      `
    };

    const info = await transporter.sendMail(mailOptions);

    if (!info.accepted || info.accepted.length === 0) {
      throw new Error("Email was not accepted by the mail server");
    }

    return true;

  } catch (error) {
    console.error("Email sending failed:", error.message);

    throw new Error("Unable to send OTP email");
  }
};

module.exports = {
  sendOTPEmail
};
