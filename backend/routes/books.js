import express from 'express'
import {
  getAllBooks,
  getBook,
  createBook,
  updateBook,
  deleteBook,
  searchGoogleBooks,
} from '../controllers/booksController.js'
import { authenticateToken } from '../middleware/auth.js'

const router = express.Router()

// All routes require authentication
router.use(authenticateToken)

// Book routes
router.get('/', getAllBooks)
router.get('/search', searchGoogleBooks)
router.get('/:id', getBook)
router.post('/', createBook)
router.put('/:id', updateBook)
router.delete('/:id', deleteBook)

export default router
