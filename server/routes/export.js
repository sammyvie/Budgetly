import express from 'express';
import ExcelJS from 'exceljs';
import { Transaction } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/export
 * Exports the logged-in user's transactions as an .xlsx spreadsheet.
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.userId })
      .populate('categoryId', 'name')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Budgetly';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Transactions');
    sheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Type', key: 'type', width: 12 },
      { header: 'Category', key: 'category', width: 18 },
      { header: 'Note', key: 'note', width: 32 },
      { header: 'Amount', key: 'amount', width: 14 },
      { header: 'Currency', key: 'currency', width: 10 },
    ];

    sheet.getRow(1).font = { bold: true };

    for (const tx of transactions) {
      const isoDate = tx.date ? new Date(tx.date).toISOString().slice(0, 10) : '';
      sheet.addRow({
        date: isoDate,
        type: tx.type === 'income' ? 'Income' : 'Expense',
        category: tx.categoryId?.name || 'Other',
        note: tx.note || '',
        amount: tx.amount,
        currency: tx.currency,
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="budgetly-transactions.xlsx"'
    );
    return res.send(Buffer.from(buffer));
  } catch (err) {
    console.error('GET /api/export error:', err.message);
    return res.status(500).json({ error: 'Could not export transactions.' });
  }
});

export default router;
