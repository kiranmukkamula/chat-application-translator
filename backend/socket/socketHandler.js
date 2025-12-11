import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Message from '../models/Message.js';
import { detectLanguage, translateText } from '../utils/translation.js';

// Store active users
const activeUsers = new Map();

export function setupSocketIO(io) {
  // Authentication middleware for Socket.io
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error'));
      }
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
      const user = await User.findById(decoded.userId);
      
      if (!user) {
        return next(new Error('User not found'));
      }
      
      socket.userId = user._id.toString();
      socket.username = user.username;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', async (socket) => {
    console.log(`✅ User connected: ${socket.username} (${socket.userId})`);
    
    // Add user to active users
    activeUsers.set(socket.userId, {
      socketId: socket.id,
      username: socket.username,
      userId: socket.userId
    });
    
    // Update user online status
    await User.findByIdAndUpdate(socket.userId, {
      isOnline: true,
      lastSeen: new Date()
    });
    
    // Notify other users
    socket.broadcast.emit('user-online', {
      userId: socket.userId,
      username: socket.username
    });
    
    // Send list of online users
    socket.emit('online-users', Array.from(activeUsers.values()));
    
    // Join user's personal room
    socket.join(socket.userId);
    
    // Handle send message
    socket.on('send-message', async (data) => {
      try {
        const { receiverId, text, messageType = 'text' } = data;
        
        if (!receiverId || !text || !text.trim()) {
          socket.emit('error', { message: 'Invalid message data' });
          return;
        }
        
        // Detect language
        const detectedLang = await detectLanguage(text);
        console.log(`🌍 Detected language: ${detectedLang} for text: ${text.substring(0, 50)}...`);
        
        // Get receiver's preferred language
        const receiver = await User.findById(receiverId);
        if (!receiver) {
          socket.emit('error', { message: 'Receiver not found' });
          return;
        }
        
        const targetLang = receiver.preferredLanguage;
        
        // Translate text
        let translatedText = text;
        if (detectedLang !== targetLang) {
          translatedText = await translateText(text, detectedLang, targetLang);
          console.log(`🔄 Translated from ${detectedLang} to ${targetLang}`);
        }
        
        // Create message in database
        const message = await Message.create({
          senderId: socket.userId,
          receiverId,
          originalText: text,
          originalLang: detectedLang,
          translatedText,
          translatedLang: targetLang,
          messageType
        });
        
        // Populate message with user data
        await message.populate('senderId', 'username');
        await message.populate('receiverId', 'username');
        
        // Emit to receiver
        io.to(receiverId).emit('receive-message', {
          _id: message._id,
          senderId: message.senderId,
          receiverId: message.receiverId,
          originalText: message.originalText,
          originalLang: message.originalLang,
          translatedText: message.translatedText,
          translatedLang: message.translatedLang,
          timestamp: message.timestamp,
          messageType: message.messageType
        });
        
        // Emit confirmation to sender
        socket.emit('message-sent', {
          _id: message._id,
          senderId: message.senderId,
          receiverId: message.receiverId,
          originalText: message.originalText,
          originalLang: message.originalLang,
          translatedText: message.translatedText,
          translatedLang: message.translatedLang,
          timestamp: message.timestamp,
          messageType: message.messageType
        });
        
        console.log(`📨 Message sent from ${socket.username} to ${receiver.username}`);
      } catch (error) {
        console.error('Send message error:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });
    
    // Handle typing indicator
    socket.on('typing', (data) => {
      const { receiverId, isTyping } = data;
      socket.to(receiverId).emit('user-typing', {
        userId: socket.userId,
        username: socket.username,
        isTyping
      });
    });
    
    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log(`❌ User disconnected: ${socket.username} (${socket.userId})`);
      
      // Remove from active users
      activeUsers.delete(socket.userId);
      
      // Update user offline status
      await User.findByIdAndUpdate(socket.userId, {
        isOnline: false,
        lastSeen: new Date()
      });
      
      // Notify other users
      socket.broadcast.emit('user-offline', {
        userId: socket.userId,
        username: socket.username
      });
    });
  });
}


