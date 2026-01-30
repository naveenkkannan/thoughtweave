import pool from '../config/database.js'
import axios from 'axios'

export const getAllBooks = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM get_user_books_with_count($1)', [req.user.userId])
    res.json({ books: result.rows })
  } catch (error) {
    console.error('Get books error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const getBook = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM books WHERE id = $1 AND user_id = $2', [req.params.id, req.user.userId])
    if (result.rows.length === 0) return res.status(404).json({ message: 'Book not found' })
    res.json({ book: result.rows[0] })
  } catch (error) {
    console.error('Get book error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const createBook = async (req, res) => {
  const { title, author, cover_url, google_books_id, status } = req.body
  try {
    if (!title) return res.status(400).json({ message: 'Title required' })
    const result = await pool.query(
      'INSERT INTO books (user_id, title, author, cover_url, google_books_id, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [req.user.userId, title, author || null, cover_url || null, google_books_id || null, status || 'reading']
    )
    res.status(201).json({ book: result.rows[0] })
  } catch (error) {
    console.error('Create book error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const updateBook = async (req, res) => {
  const { title, author, cover_url, status } = req.body
  try {
    const result = await pool.query(
      'UPDATE books SET title = COALESCE($1, title), author = COALESCE($2, author), cover_url = COALESCE($3, cover_url), status = COALESCE($4, status) WHERE id = $5 AND user_id = $6 RETURNING *',
      [title, author, cover_url, status, req.params.id, req.user.userId]
    )
    if (result.rows.length === 0) return res.status(404).json({ message: 'Book not found' })
    res.json({ book: result.rows[0] })
  } catch (error) {
    console.error('Update book error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const deleteBook = async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM books WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.user.userId])
    if (result.rows.length === 0) return res.status(404).json({ message: 'Book not found' })
    res.json({ message: 'Book deleted' })
  } catch (error) {
    console.error('Delete book error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

export const searchGoogleBooks = async (req, res) => {
  const { q } = req.query
  if (!q) return res.status(400).json({ message: 'Query required' })
  
  try {
    const response = await axios.get('https://www.googleapis.com/books/v1/volumes', {
      params: { q, maxResults: 20, key: process.env.GOOGLE_BOOKS_API_KEY || undefined }
    })
    
    const books = response.data.items?.map((item) => ({
      id: item.id,
      title: item.volumeInfo.title,
      author: item.volumeInfo.authors?.join(', ') || 'Unknown Author',
      description: item.volumeInfo.description || '',
      coverUrl: item.volumeInfo.imageLinks?.thumbnail || null,
    })) || []
    
    res.json({ books })
  } catch (error) {
    console.error('Google Books error:', error)
    res.status(500).json({ message: 'Search failed' })
  }
}