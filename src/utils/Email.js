import emailjs from '@emailjs/browser';
import { validateEmail } from './validation';
import withTimeLimit from './withTimeLimit';

// EmailJS service ID, template ID and public key (public by design).
const SERVICE_ID = 'service_qp2wa0u';
const TEMPLATE_ID = 'template_kefqj3s';
const PUBLIC_KEY = 'QAFA81H1YJE06zj4p';

// EmailJS has no time limit of its own, so a silent connection would leave the form on "Sending…" for good.
const SEND_LIMIT_MS = 20_000;

const sendEmail = async ({ name, email, subject, message }) => {
  if (!validateEmail(email)) {
    return { success: false, error: 'Please provide a valid email address.' };
  }

  try {
    const result = await withTimeLimit(
      emailjs.send(SERVICE_ID, TEMPLATE_ID, { name, email, subject, message }, PUBLIC_KEY),
      SEND_LIMIT_MS
    );
    return { success: true, result };
  } catch (error) {
    console.error('Error sending email:', error);
    return {
      success: false,
      error: 'Something went wrong with the email service. Please try again.',
    };
  }
};

export default sendEmail;
