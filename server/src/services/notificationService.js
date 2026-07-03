// Notification service (FR-19). Email/SMS delivery is stubbed: in a production
// deployment these would call an SMTP relay and an SMS gateway. Here we log the
// message and (optionally) persist an in-app notification so the UI can surface
// it. Kept side-effect-light so it never blocks the approval transaction.

const sent = [];

export function notify({ to, channel = 'EMAIL', subject, message }) {
  const entry = { to, channel, subject, message, at: new Date() };
  sent.push(entry);
  // eslint-disable-next-line no-console
  console.log(`[notify:${channel}] -> ${to}: ${subject} | ${message}`);
  return entry;
}

export function getSentNotifications() {
  return sent;
}

export default { notify, getSentNotifications };
