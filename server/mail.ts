import nodemailer from 'nodemailer';

// Email goes out through the SMTP server named in SMTP_URL, for example smtps://user:password@smtp.example.com
// With no SMTP_URL nothing is sent: the message is printed in the server's own log, which is enough on your own computer.
const SMTP_URL = process.env.SMTP_URL;
const FROM = process.env.MAIL_FROM || 'CollabMusic <no-reply@localhost>';
const transport = SMTP_URL ? nodemailer.createTransport(SMTP_URL) : null;

export const mailIsSetUp = () => transport !== null;

export const sendMail = async (to: string, subject: string, text: string) => {
  if (!transport) {
    console.log(`\n[mail not set up, so this was not sent]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  await transport.sendMail({ from: FROM, to, subject, text });
};
