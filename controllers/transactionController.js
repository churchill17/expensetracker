//  controllers/transaactionController.js
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');

exports.getTransactions = async (req, res) => {
    try {
        const userId = req.user?.id || req.user?._id;
        if (!userId) return res.status(401).json({message: 'Unauthorized'});

        // Accept optional filters via query: type, from, to, categoryId
        const q = { userId };
        if (req.query.type) q.type = req.query.type; // income| expense
        if (req.query.categoryId) q.categoryId = req.query.categoryId;
        if (req.query.from || req.query.to) {
            q.date = {};
            if (req.query.from) q.date.$gte = new Date(req.query.from);
            if (req.query.to) q.date.$lte = new Date(req.query.to);
        }

        const docs = await Transaction.find(q).populate('categoryId', 'name icon color').sort( { date: -1});
        
        res.json(docs);
    } catch(err) {
        console.error(err);
        res.status(500).json({ message: 'Server error'});
    }
};

exports.createTransaction = async (req, res) => {
    try {
        const userId = req.user?.id || req.user?._id;
        if (!userId) return res.status(401).json({ message: 'Unauthorized'});

        const { categoryId, type, amount, note, date } = req.body;
        if(!categoryId || !type || amount == null) {
            return res.status(400).json({ message: 'categoryId, type and amount are required' });
        } 
        if(!['income', 'expense'].includes(type)) {
            return res.status(400).json({ message: 'type must be income or expense' });
        } 

        // verify category belongs to user
        const cat = await Category.findOne({_id: categoryId, userId });
        if(!cat) return res.status(404).json({ message: 'Category not found' });

        const transaction = new Transaction({
            userId, 
            categoryId,
            type, 
            amount,
            note,
            date: date ? new Date(date) : undefined,
        });

        await transaction.save();
        await transaction.populate('categoryId', 'name icon color');

        res.status(201).json(transaction);
    } catch(err) {
        console.error(err);
        res.status(500).json({ message: 'Server error'});
    }
};

exports.updateTransaction = async (req, res) => {
    try {
        const userId = req.user?.id || req.user?._id;
        const { id } = req.params;
        if (!userId) return res.status(401).json({ message: 'Unauthorized'});

        const { categoryId , type, amount, note , date } = req.body;
        const update = {};
        if(categoryId) update.categoryId = categoryId;
        if (type) update.type = type;
        if (amount != null) update.amount = amount;
        if (note != null) update.note = note;
        if (date) update.date = new Date(date);

        // ensure the category belongs to user if categoryId changed
        if(update.categoryId) {
            const cat = await Category.findOne({ _id: update.categoryId, userId });
            if(!cat) return res.status(404).json({ message: 'Category not found'});  
        } 

        const updated = await Transaction.findOneAndUpdate(
            { _id: id, userId },
            { $set: update },
            { new: true } 
        ).populate('categoryId', 'name icon color');

        if (!updated) return res.status(404).json({ message: 'Transaction not found'});

        res.json(updated);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error'});
    }
}; 

exports.deleteTransaction = async (req, res) => {
    try {
        const userId = req.user?.id || req.user?._id;
        const { id } = req.params;
        if (!userId) return res.status(401).json({ message: 'Unauthorized'});

        const removed = await Transaction.findOneAndDelete({ _id: id, userId});
        if (!removed) return res.status(404).json({ message: 'Transaction not found'});

        res.json({ message: 'Transaction deleted '});
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error'});
    }
}; 