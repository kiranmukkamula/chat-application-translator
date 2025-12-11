import express from 'express';
import { authenticate } from '../middleware/auth.js';
import Message from '../models/Message.js';

const router = express.Router();

// Get messages between two users
router.get('/:receiverId', authenticate, async (req, res) => {
  try {
    const { receiverId } = req.params;
    const { limit = 50, skip = 0 } = req.query;
    
    const messages = await Message.find({
      $or: [
        { senderId: req.user._id, receiverId },
        { senderId: receiverId, receiverId: req.user._id }
      ]
    })
    .populate('senderId', 'username')
    .populate('receiverId', 'username')
    .sort({ timestamp: -1 })
    .limit(parseInt(limit))
    .skip(parseInt(skip));
    
    res.json({ messages: messages.reverse() });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Mark messages as read
router.patch('/read/:senderId', authenticate, async (req, res) => {
  try {
    const { senderId } = req.params;
    
    await Message.updateMany(
      {
        senderId,
        receiverId: req.user._id,
        isRead: false
      },
      {
        isRead: true
      }
    );
    
    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;


