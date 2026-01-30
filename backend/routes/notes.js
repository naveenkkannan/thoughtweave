import express from 'express'
import {
  getNotesByBook,
  createNote,
  updateNote,
  deleteNote,
  getAllTags,
} from '../controllers/notesController.js'
import { authenticateToken } from '../middleware/auth.js'

const router = express.Router()

// All routes require authentication
router.use(authenticateToken)

// Note routes
router.get('/books/:bookId/notes', getNotesByBook)
router.post('/books/:bookId/notes', createNote)
router.put('/notes/:id', updateNote)
router.delete('/notes/:id', deleteNote)

// Tag routes
router.get('/tags', getAllTags)

export default router
