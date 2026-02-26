// controllers/settingsController.js
const User = require('../models/User');

exports.getSettings = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select('settings');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ settings: user.settings || {} });
  } catch (err) {
    console.error('Get settings error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const userId = req.user.id;
    const { notifications, currency, theme } = req.body;

    const updateData = {};
    if (notifications !== undefined) updateData['settings.notifications'] = notifications;
    if (currency) updateData['settings.currency'] = currency;
    if (theme) updateData['settings.theme'] = theme;

    const user = await User.findByIdAndUpdate(
      userId, 
      { $set: updateData }, 
      { new: true, select: 'settings' }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ 
      message: 'Settings updated successfully', 
      settings: user.settings 
    });
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};