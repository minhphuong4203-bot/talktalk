import  nodemailer  from 'nodemailer';
import dotenv from 'dotenv'

dotenv.config()

const transporter = nodemailer.createTransport({
  service: 'Gmail', // hoặc SMTP server bạn xài
  auth: {
    user: process.env.EMAIL_USER,    // Email gửi đi
    pass: process.env.EMAIL_PASS,    // Mật khẩu App Password
  },
});

export const sendEmail = async ({ to, subject, html }: { to: string; subject: string; html: string; }) => {
  await transporter.sendMail({
    from: `"Talktalk Support" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  });
};
