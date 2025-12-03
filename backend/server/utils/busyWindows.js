export const BUSY_STATUSES = ['confirmed', 'working'];
export const DEFAULT_BUSY_MINUTES = 90;
const MINUTE_IN_MS = 60_000;

export const buildBusyWindow = (booking, now = Date.now()) => {
  if (!booking) return null;

  const duration = booking.durationMinutes && booking.durationMinutes > 0
    ? booking.durationMinutes
    : DEFAULT_BUSY_MINUTES;

  if (!duration) return null;

  const scheduledMs = booking.scheduledTime ? new Date(booking.scheduledTime).getTime() : null;
  const confirmedMs = booking.confirmedAt ? new Date(booking.confirmedAt).getTime() : null;

  let startMs = null;
  if (scheduledMs && confirmedMs) {
    startMs = Math.max(scheduledMs, confirmedMs);
  } else {
    startMs = scheduledMs ?? confirmedMs ?? null;
  }

  if (!startMs || Number.isNaN(startMs)) {
    return null;
  }

  const endMs = startMs + duration * MINUTE_IN_MS;

  if (endMs <= now) {
    return null;
  }

  return {
    start: startMs,
    end: endMs,
    bookingId: booking._id,
    status: booking.status,
  };
};
