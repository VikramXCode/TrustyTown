import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['booking', 'payment', 'referral', 'system', 'review'],
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  read: {
    type: Boolean,
    default: false,
  },
  relatedBooking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
  },
  actionUrl: {
    type: String,
  },
}, {
  timestamps: true,
});

// Index for faster queries
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

// Ensure each user only keeps the latest 20 notifications
notificationSchema.post('save', async function enforceNotificationLimit(doc) {
  try {
    const NotificationModel = doc.constructor;
    const extras = await NotificationModel.find({ user: doc.user })
      .sort({ createdAt: -1 })
      .skip(20)
      .select('_id');

    if (extras.length) {
      await NotificationModel.deleteMany({ _id: { $in: extras.map((n) => n._id) } });
    }
  } catch (err) {
    // Silently ignore cleanup errors to avoid blocking notification delivery
    console.error('Failed to enforce notification limit', err);
  }
});

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
