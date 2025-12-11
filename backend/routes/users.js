import express from 'express';
import { authenticate } from '../middleware/auth.js';
import User from '../models/User.js';

const router = express.Router();

// Get all users (for chat list)
router.get('/', authenticate, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select('username email preferredLanguage isOnline lastSeen')
      .sort({ isOnline: -1, username: 1 });
    
    res.json({ users });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('username email preferredLanguage isOnline lastSeen');
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update preferred language
router.patch('/language', authenticate, async (req, res) => {
  try {
    const { preferredLanguage } = req.body;
    
    const validLanguages = ['english', 'telugu', 'hindi', 'french', 'spanish', 'german', 'japanese', 'chinese', 'arabic', 'russian', 'portuguese', 'italian', 'korean', 'tamil', 'bengali', 'urdu'];
    
    if (!validLanguages.includes(preferredLanguage)) {
      return res.status(400).json({ error: 'Invalid language' });
    }
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { preferredLanguage },
      { new: true }
    ).select('-password');
    
    res.json({ user, message: 'Language updated successfully' });
  } catch (error) {
    console.error('Update language error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update online status
router.patch('/online', authenticate, async (req, res) => {
  try {
    const { isOnline } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { isOnline, lastSeen: new Date() },
      { new: true }
    ).select('-password');
    
    res.json({ user });
  } catch (error) {
    console.error('Update online status error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;


