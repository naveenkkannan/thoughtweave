import pool from '../config/database.js'

// Get all notes for a book
export const getNotesByBook = async (req, res) => {
  const { bookId } = req.params

  try {
    // Verify book belongs to user
    const bookCheck = await pool.query(
      'SELECT id FROM books WHERE id = $1 AND user_id = $2',
      [bookId, req.user.userId]
    )

    if (bookCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Book not found' })
    }

    // Get notes with tags using PostgreSQL function
    const result = await pool.query(
      'SELECT * FROM get_notes_with_tags($1, $2)',
      [bookId, req.user.userId]
    )

    res.json({ notes: result.rows })
  } catch (error) {
    console.error('Get notes error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

// Create note
export const createNote = async (req, res) => {
  const { bookId } = req.params
  const { content, emotion, page_number, tags } = req.body

  const client = await pool.connect()

  try {
    if (!content) {
      return res.status(400).json({ message: 'Content is required' })
    }

    // Verify book belongs to user
    const bookCheck = await client.query(
      'SELECT id FROM books WHERE id = $1 AND user_id = $2',
      [bookId, req.user.userId]
    )

    if (bookCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Book not found' })
    }

    await client.query('BEGIN')

    // Create note
    const noteResult = await client.query(
      `INSERT INTO notes (user_id, book_id, content, emotion, page_number) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING *`,
      [req.user.userId, bookId, content, emotion || null, page_number || null]
    )

    const note = noteResult.rows[0]

    // Handle tags
    if (tags && Array.isArray(tags) && tags.length > 0) {
      for (const tagName of tags) {
        if (!tagName.trim()) continue

        // Get or create tag
        let tagResult = await client.query(
          'SELECT id FROM tags WHERE user_id = $1 AND name = $2',
          [req.user.userId, tagName.trim().toLowerCase()]
        )

        let tagId
        if (tagResult.rows.length === 0) {
          const newTag = await client.query(
            'INSERT INTO tags (user_id, name) VALUES ($1, $2) RETURNING id',
            [req.user.userId, tagName.trim().toLowerCase()]
          )
          tagId = newTag.rows[0].id
        } else {
          tagId = tagResult.rows[0].id
        }

        // Create note-tag relationship
        await client.query(
          'INSERT INTO note_tags (note_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [note.id, tagId]
        )
      }
    }

    await client.query('COMMIT')

    // Fetch the complete note with tags
    const completeNote = await pool.query(
      'SELECT * FROM get_notes_with_tags($1, $2) WHERE id = $3',
      [bookId, req.user.userId, note.id]
    )

    res.status(201).json({ note: completeNote.rows[0] })
  } catch (error) {
    await client.query('ROLLBACK')
    console.error('Create note error:', error)
    res.status(500).json({ message: 'Server error' })
  } finally {
    client.release()
  }
}

// Update note
export const updateNote = async (req, res) => {
  const { id } = req.params
  const { content, emotion, page_number, tags } = req.body

  const client = await pool.connect()

  try {
    await client.query('BEGIN')

    // Update note
    const result = await client.query(
      `UPDATE notes 
       SET content = COALESCE($1, content),
           emotion = COALESCE($2, emotion),
           page_number = COALESCE($3, page_number)
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [content, emotion, page_number, id, req.user.userId]
    )

    if (result.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Note not found' })
    }

    const note = result.rows[0]

    // Update tags if provided
    if (tags && Array.isArray(tags)) {
      // Remove existing tags
      await client.query('DELETE FROM note_tags WHERE note_id = $1', [id])

      // Add new tags
      for (const tagName of tags) {
        if (!tagName.trim()) continue

        let tagResult = await client.query(
          'SELECT id FROM tags WHERE user_id = $1 AND name = $2',
          [req.user.userId, tagName.trim().toLowerCase()]
        )

        let tagId
        if (tagResult.rows.length === 0) {
          const newTag = await client.query(
            'INSERT INTO tags (user_id, name) VALUES ($1, $2) RETURNING id',
            [req.user.userId, tagName.trim().toLowerCase()]
          )
          tagId = newTag.rows[0].id
        } else {
          tagId = tagResult.rows[0].id
        }

        await client.query(
          'INSERT INTO note_tags (note_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [id, tagId]
        )
      }
    }

    await client.query('COMMIT')

    // Fetch the complete note with tags
    const completeNote = await pool.query(
      'SELECT * FROM get_notes_with_tags($1, $2) WHERE id = $3',
      [note.book_id, req.user.userId, note.id]
    )

    res.json({ note: completeNote.rows[0] })
  } catch (error) {
    await client.query('ROLLBACK')
    console.error('Update note error:', error)
    res.status(500).json({ message: 'Server error' })
  } finally {
    client.release()
  }
}

// Delete note
export const deleteNote = async (req, res) => {
  const { id } = req.params

  try {
    const result = await pool.query(
      'DELETE FROM notes WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.userId]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Note not found' })
    }

    res.json({ message: 'Note deleted successfully' })
  } catch (error) {
    console.error('Delete note error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

// Get all user's tags
export const getAllTags = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM tags WHERE user_id = $1 ORDER BY name',
      [req.user.userId]
    )

    res.json({ tags: result.rows })
  } catch (error) {
    console.error('Get tags error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}
